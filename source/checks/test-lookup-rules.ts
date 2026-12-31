import { parse } from 'postcss';
import typescript from 'typescript';
import type { SourceText } from '#source/checks/files';
import { isTestFile } from '#source/checks/file-kinds';
import { styleSources } from '#source/checks/style-sources';
import { descendants, parsedSource, placeOf, scriptTexts } from '#source/checks/syntax-tree';

const CLASS_ATTRIBUTE_PATTERN = /(?<![\w-])(?:class(?:Name)?=|id=\\?["'])/u;
const CLASS_NAME_PATTERN = /\.(?<name>[A-Za-z_][\w-]*)/gu;
const CLASS_OR_ID_PATTERN = /(?:^|[\s(+,>\]~])[\w-]*[#.][A-Za-z_]/u;
const CLASS_OR_ID_ATTRIBUTE_PATTERN = /\[\s*(?:class|id)\s*(?:[$*^|~]?=|\])/u;
const CSS_ENGINE_PATTERN = /(?:^|>>)\s*css\s*=/gu;
const documentLookupNames = new Set<string>([
  'closest',
  'getElementsByClassName',
  'getElementsByName',
  'getElementsByTagName',
  'querySelector',
  'querySelectorAll',
]);
const NAME_MARK = 'x';
const QUOTED_VALUE_PATTERN = /"[^"]*"|'[^']*'/gu;
const RULE_BODY_MARK = '{';
const SELECTOR_CLASS_PATTERN = /(?:^|[\s(+,>~])\.(?<name>[A-Za-z_][\w-]*)/gu;
const selectorLookupNames = new Set<string>([
  '$',
  '$$',
  'frameLocator',
  'locator',
  'matches',
  'waitForSelector',
]);
const PERSON_LOOKUP_PATTERN = /^(?:find|get|query)(?:All)?By[A-Z]/u;
const textSearchNames = new Set<string>([
  'includes',
  'indexOf',
  'match',
  'matchAll',
  'search',
  'split',
  'toContain',
  'toMatch',
]);

export function testLookupProblems(sourceTexts: ReadonlyArray<SourceText>): ReadonlyArray<string> {
  const classNames = styledClassNames(sourceTexts);
  return sourceTexts.flatMap(({ filePath, text }) =>
    isTestFile(filePath)
      ? scriptTexts(filePath, text).flatMap((script) =>
          descendants(parsedSource(filePath, script.text, script.kind)).flatMap((node) =>
            typescript.isCallExpression(node) ? callProblems(node, classNames) : [],
          ),
        )
      : [],
  );
}

function callProblems(
  call: typescript.CallExpression,
  classNames: ReadonlySet<string>,
): ReadonlyArray<string> {
  const name = calledName(call);
  if (documentLookupNames.has(name)) {
    return [
      `${placeOf(call)} looks through the document with ${name}, find it by its role, text, or data-part`,
    ];
  }
  if (PERSON_LOOKUP_PATTERN.test(name)) {
    return [];
  }
  const texts = call.arguments.map((argument) => writtenText(argument));
  if (
    texts.some((text) => isStyleSelector(name, text, classNames)) ||
    (textSearchNames.has(name) && texts.some((text) => CLASS_ATTRIBUTE_PATTERN.test(text)))
  ) {
    return [
      `${placeOf(call)} looks for an element by its class or id, find it by its role, text, or data-part`,
    ];
  }
  return [];
}

function calledName({ expression }: typescript.CallExpression): string {
  if (typescript.isPropertyAccessExpression(expression)) {
    return expression.name.text;
  }
  return typescript.isIdentifier(expression) ? expression.text : '';
}

function isStyleSelector(name: string, text: string, classNames: ReadonlySet<string>): boolean {
  const selector = text.replaceAll(CSS_ENGINE_PATTERN, ' ').replaceAll(QUOTED_VALUE_PATTERN, '');
  if (CLASS_OR_ID_ATTRIBUTE_PATTERN.test(selector) && !selector.includes(RULE_BODY_MARK)) {
    return true;
  }
  return selectorLookupNames.has(name)
    ? CLASS_OR_ID_PATTERN.test(selector)
    : !selector.includes(RULE_BODY_MARK) &&
        namesIn(selector, SELECTOR_CLASS_PATTERN).some((className) => classNames.has(className));
}

function namesIn(text: string, pattern: RegExp): ReadonlyArray<string> {
  return [...text.matchAll(pattern)].map(({ groups }) => groups?.name ?? '');
}

function styledClassNames(sourceTexts: ReadonlyArray<SourceText>): ReadonlySet<string> {
  const names = new Set<string>();
  for (const { text } of styleSources(sourceTexts)) {
    parse(text).walkRules(({ selector }) => {
      for (const name of namesIn(selector, CLASS_NAME_PATTERN)) {
        names.add(name);
      }
    });
  }
  return names;
}

function writtenText(argument: typescript.Expression): string {
  if (typescript.isStringLiteralLike(argument)) {
    return argument.text;
  }
  if (typescript.isTemplateExpression(argument)) {
    return [argument.head.text, argument.templateSpans.map(({ literal }) => literal.text)]
      .flat()
      .join(NAME_MARK);
  }
  return typescript.isRegularExpressionLiteral(argument) ? argument.text : '';
}
