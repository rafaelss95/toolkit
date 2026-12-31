import type { Declaration, Rule } from 'postcss';
import type { Node as SelectorNode } from 'postcss-selector-parser';
import { parse } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import type { SourceText } from '#source/checks/files';
import type { CenteredIcons } from '#source/configuration';
import { closestRule, selectorCompounds, startLineNumber } from '#source/checks/css-tree';
import { isMarkupFile, isTestFile, isTypeScriptSourceFile } from '#source/checks/file-kinds';
import { styleSources } from '#source/checks/style-sources';

const CLASS_PATTERN = /\bclass(?:Name)?=["'](?<names>[\w -]+)/u;
const HOST_PATTERN =
  /<(?<tag>a|button|label|summary)\b(?<attributes>[^>]*)>(?<inside>.*?)<\/\k<tag>>/gsu;
const ICON_PATTERN = /<svg\b|<\w*Icon\b|_ICON\}/u;
const LINE_DISPLAY_PATTERN = /^(?:block|inline|inline-block)$/u;
const MOVE_PROPERTY_PATTERN = /^(?:margin-block|margin-bottom|margin-top|top|translate)$/u;
const MOVE_VALUE_PATTERN = /[1-9]/u;

export function centeredIconProblems(
  sourceTexts: ReadonlyArray<SourceText>,
  settings: CenteredIcons | null,
): ReadonlyArray<string> {
  if (settings == null) {
    return [];
  }
  const { classes, marks } = settings;
  const hostNames = new Set(
    sourceTexts.flatMap(({ filePath, text }) =>
      (isMarkupFile(filePath) || isTypeScriptSourceFile(filePath)) && !isTestFile(filePath)
        ? iconHostNames(text, marks)
        : [],
    ),
  );
  const problems: string[] = [];
  for (const { filePath, text } of styleSources(sourceTexts)) {
    parse(text).walkRules((rule) => {
      const parts = lastCompounds(rule);
      const declarations = ownDeclarations(rule);
      const place = `${filePath}:${String(startLineNumber(rule))}`;
      if (parts.some((part) => isIcon(part, classes)) && isMoved(declarations)) {
        problems.push(`${place} moves the icon of ${rule.selector}, let its row center it`);
      }
      if (parts.some((part) => isHost(part, hostNames)) && isOffCenter(declarations)) {
        problems.push(
          `${place} takes the icon of ${rule.selector} off the center of its text, use align-items: center`,
        );
      }
    });
  }
  return problems;
}

function iconHostNames(text: string, marks: ReadonlyArray<string>): ReadonlyArray<string> {
  return [...text.matchAll(HOST_PATTERN)].flatMap(({ groups }) => {
    const inside = groups?.inside ?? '';
    const hasIcon = ICON_PATTERN.test(inside) || marks.some((mark) => inside.includes(mark));
    const names = CLASS_PATTERN.exec(groups?.attributes ?? '')?.groups?.names ?? '';
    return hasIcon ? names.split(' ').filter((name) => name.length > 0) : [];
  });
}

function isHost(part: ReadonlyArray<SelectorNode>, hostNames: ReadonlySet<string>): boolean {
  return part.some((node) => node.type === 'class' && hostNames.has(node.value));
}

function isIcon(part: ReadonlyArray<SelectorNode>, classes: ReadonlyArray<string>): boolean {
  return part.some(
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
      const part = selectorCompounds(selector).at(-1) ?? [];
      const parent = closestRule(rule);
      return parent != null && part.some(({ type }) => type === 'nesting')
        ? lastCompounds(parent).map((parentPart) => [parentPart, part].flat())
        : [part];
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
