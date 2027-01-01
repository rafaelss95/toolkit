import type { Declaration, Rule } from 'postcss';
import type { Node as SelectorNode } from 'postcss-selector-parser';
import { parse } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import type { SourceText } from '#source/checks/files';
import type { CenteredIcons } from '#source/configuration';
import { closestRule, selectorCompounds, startLineNumber } from '#source/checks/css-tree';
import { isMarkupFile, isTestFile, isTypeScriptSourceFile } from '#source/checks/file-kinds';
import { styleSources } from '#source/checks/style-sources';

const CLASS_PATTERN =
  /(?<![\w:-])class(?:Name|:list)?=(?:["'](?<names>[\w -]+)|\{(?<expression>.*?)\}(?=[\s/>]|$))/gsu;
const HOST_PATTERN =
  /<(?<tag>a|button|label|summary)\b(?<attributes>[^>]*)>(?<inside>.*?)<\/\k<tag>>/gsu;
const ICON_PATTERN = /<svg\b|<\w*Icon\b|_ICON\}/u;
const KEY_PATTERN = /[,{]\s*([\w-]+)\s*:/gu;
const LINE_DISPLAY_PATTERN = /^(?:block|inline|inline-block)$/u;
const MOVE_PROPERTY_PATTERN = /^(?:margin-block|margin-bottom|margin-top|top|translate)$/u;
const MOVE_VALUE_PATTERN = /[1-9]/u;
const NAME_PATTERN = /[\w-]+/gu;
const TEXT_PATTERN = /["'`]([\w -]+)["'`]/gu;

export function centeredIconProblems(
  sourceTexts: ReadonlyArray<SourceText>,
  settings: CenteredIcons | null,
): ReadonlyArray<string> {
  if (settings == null) {
    return [];
  }
  const { classes, marks } = settings;
  const markupTexts = sourceTexts.flatMap(({ filePath, text }) =>
    (isMarkupFile(filePath) || isTypeScriptSourceFile(filePath)) && !isTestFile(filePath)
      ? [text]
      : [],
  );
  const hosts = markupTexts.flatMap((text) => iconHosts(text, marks));
  const knownNames = new Set(markupTexts.flatMap((text) => classNames(text)));
  const problems: string[] = [];
  for (const { filePath, text } of styleSources(sourceTexts)) {
    parse(text).walkRules((rule) => {
      const parts = lastCompounds(rule);
      const declarations = ownDeclarations(rule);
      const isHostRule = parts.some((nodes) =>
        hosts.some((host) => isHost(nodes, host, knownNames)),
      );
      const place = `${filePath}:${String(startLineNumber(rule))}`;
      if (parts.some((nodes) => isIcon(nodes, classes)) && isMoved(declarations)) {
        problems.push(`${place} moves the icon of ${rule.selector}, let its row center it`);
      }
      if (isHostRule && isOffCenter(declarations)) {
        problems.push(
          `${place} takes the icon of ${rule.selector} off the center of its text, use align-items: center`,
        );
      }
    });
  }
  return problems;
}

function classNames(markup: string): ReadonlyArray<string> {
  return [...markup.matchAll(CLASS_PATTERN)].flatMap(({ groups }) => {
    const expression = groups?.expression ?? '';
    const texts =
      groups?.names == null
        ? [TEXT_PATTERN, KEY_PATTERN].flatMap((pattern) =>
            Array.from(expression.matchAll(pattern), ([, text = '']) => text),
          )
        : [groups.names];
    return texts.flatMap((text) => [...text.matchAll(NAME_PATTERN)].map(([name]) => name));
  });
}

function iconHosts(text: string, marks: ReadonlyArray<string>): ReadonlyArray<IconHost> {
  return [...text.matchAll(HOST_PATTERN)].flatMap(({ groups }) => {
    const inside = groups?.inside ?? '';
    const hasIcon = ICON_PATTERN.test(inside) || marks.some((mark) => inside.includes(mark));
    return hasIcon
      ? [{ names: new Set(classNames(groups?.attributes ?? '')), tag: groups?.tag ?? '' }]
      : [];
  });
}

function isHost(
  nodes: ReadonlyArray<SelectorNode>,
  { names, tag }: IconHost,
  knownNames: ReadonlySet<string>,
): boolean {
  if (nodes.some((node) => selectorParser.isPseudoElement(node))) {
    return false;
  }
  const classes = nodes.flatMap((node) => (node.type === 'class' ? [node.value] : []));
  const isOtherTag = nodes.some((node) => node.type === 'tag' && node.value !== tag);
  const hasOtherClass = classes.some((name) => knownNames.has(name) && !names.has(name));
  return !isOtherTag && !hasOtherClass && classes.some((name) => names.has(name));
}

function isIcon(nodes: ReadonlyArray<SelectorNode>, classes: ReadonlyArray<string>): boolean {
  return nodes.some(
    (node) =>
      (node.type === 'tag' && node.value === 'svg') ||
      (node.type === 'class' && classes.includes(node.value)),
  );
}

function isMove({ prop, value }: Declaration): boolean {
  if (prop === 'vertical-align') {
    return true;
  }
  const canMove =
    MOVE_PROPERTY_PATTERN.test(prop) || (prop === 'transform' && value.includes('translate'));
  return canMove && MOVE_VALUE_PATTERN.test(value);
}

function isMoved(declarations: ReadonlyArray<Declaration>): boolean {
  const isPlaced = declarations.some(
    ({ prop, value }) => prop === 'position' && value === 'absolute',
  );
  return !isPlaced && declarations.some((declaration) => isMove(declaration));
}

function isOffCenter(declarations: ReadonlyArray<Declaration>): boolean {
  return declarations.some(
    ({ prop, value }) =>
      (prop === 'align-items' && value !== 'center') ||
      (prop === 'display' && LINE_DISPLAY_PATTERN.test(value)),
  );
}

function lastCompounds(rule: Rule): ReadonlyArray<ReadonlyArray<SelectorNode>> {
  return selectorParser()
    .astSync(rule.selector)
    .nodes.flatMap((selector) => {
      const nodes = selectorCompounds(selector).at(-1) ?? [];
      const parent = closestRule(rule);
      return parent != null && nodes.some(({ type }) => type === 'nesting')
        ? lastCompounds(parent).map((parentNodes) => [parentNodes, nodes].flat())
        : [nodes];
    });
}

function ownDeclarations(rule: Rule): ReadonlyArray<Declaration> {
  const declarations: Declaration[] = [];
  rule.walkDecls((declaration) => {
    if (closestRule(declaration) === rule) {
      declarations.push(declaration);
    }
  });
  return declarations;
}

type IconHost = { names: ReadonlySet<string>; tag: string };
