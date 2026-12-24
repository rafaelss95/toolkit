import typescript from 'typescript';
import { isTestFile } from '#source/checks/file-kinds';
import { descendants, placeOf } from '#source/checks/syntax-tree';

const AGGREGATE_ERROR_NAME = 'AggregateError';
const BASE_ERROR_NAME = 'Error';
const ERROR_SUFFIX = 'Error';
const MESSAGE_END_TEXT = '.';
const MESSAGE_START_PATTERN = /^\p{Lu}/u;
const builtInErrorNames = new Set<string>([
  AGGREGATE_ERROR_NAME,
  'EvalError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'TypeError',
  'URIError',
]);
const THROW_MATCHER_NAME = 'toThrow';
const throwMatcherNames = new Set<string>([THROW_MATCHER_NAME, 'toThrowError']);

export function errorProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    const at = placeOf(node);
    if (typescript.isClassLike(node)) {
      problems.push(...classProblems(node));
    } else if (typescript.isNewExpression(node) || typescript.isCallExpression(node)) {
      problems.push(...createdErrorProblems(at, node));
    }
    if (isTestFile(source.fileName) && typescript.isCallExpression(node)) {
      problems.push(...matcherProblems(at, node));
    }
  }
  return problems;
}

function classProblems(node: typescript.ClassLikeDeclaration): ReadonlyArray<string> {
  const name = node.name?.text;
  if (name == null) {
    return [];
  }
  const parentName = parentClassName(node);
  const isErrorName = name.endsWith(ERROR_SUFFIX);
  if (isErrorName !== (parentName?.endsWith(ERROR_SUFFIX) ?? false)) {
    return [namingProblem(placeOf(node), name, parentName)];
  }
  return isErrorName ? superMessageProblems({ node, parentName }) : [];
}

function createdErrorProblems(
  at: string,
  node: typescript.CallExpression | typescript.NewExpression,
): ReadonlyArray<string> {
  if (!typescript.isIdentifier(node.expression)) {
    return [];
  }
  const { text } = node.expression;
  if (text === BASE_ERROR_NAME) {
    return [`${at} creates Error itself, throw a subclass of Error named for the failure`];
  }
  const message = messageArgument(text, node.arguments ?? []);
  return builtInErrorNames.has(text) && message != null ? messageProblems(at, message) : [];
}

function isNegated(matcher: typescript.PropertyAccessExpression): boolean {
  return (
    typescript.isPropertyAccessExpression(matcher.expression) &&
    matcher.expression.name.text === 'not'
  );
}

function matcherProblems(at: string, node: typescript.CallExpression): ReadonlyArray<string> {
  if (
    !typescript.isPropertyAccessExpression(node.expression) ||
    !throwMatcherNames.has(node.expression.name.text)
  ) {
    return [];
  }
  if (node.expression.name.text !== THROW_MATCHER_NAME) {
    return [`${at} uses toThrowError, use toThrow with the error class`];
  }
  const [expected] = node.arguments;
  if (expected == null && isNegated(node.expression)) {
    return [];
  }
  const isClass =
    expected != null &&
    (typescript.isIdentifier(expected) || typescript.isPropertyAccessExpression(expected));
  return isClass ? [] : [`${at} expects a thrown error by its message, pass its class to toThrow`];
}

function messageArgument(
  errorName: string,
  parameters: ReadonlyArray<typescript.Expression>,
): typescript.Expression | null {
  const [first = null, second = null] = parameters;
  return errorName === AGGREGATE_ERROR_NAME ? second : first;
}

function messageProblems(at: string, message: typescript.Expression): ReadonlyArray<string> {
  const texts = messageTexts(message);
  if (texts == null) {
    return [];
  }
  const { end, start } = texts;
  const problems: string[] = [];
  if (!MESSAGE_START_PATTERN.test(start)) {
    problems.push(`${at} starts an error message without a capital letter, start it with one`);
  }
  if (!end.endsWith(MESSAGE_END_TEXT)) {
    problems.push(`${at} ends an error message without a period, end it with one`);
  }
  return problems;
}

function messageTexts(message: typescript.Expression): MessageTexts | null {
  if (typescript.isStringLiteralLike(message)) {
    return { end: message.text, start: message.text };
  }
  if (!typescript.isTemplateExpression(message)) {
    return null;
  }
  const lastSpan = message.templateSpans.at(-1);
  return { end: lastSpan?.literal.text ?? '', start: message.head.text };
}

function namingProblem(at: string, name: string, parentName: string | null): string {
  if (name.endsWith(ERROR_SUFFIX)) {
    return `${at} names the class ${name} after an error, so it extends Error`;
  }
  return `${at} extends ${parentName ?? ''} with ${name}, end the name of the class with Error`;
}

function parentClassName(node: typescript.ClassLikeDeclaration): string | null {
  const heritage = node.heritageClauses?.find(
    (clause) => clause.token === typescript.SyntaxKind.ExtendsKeyword,
  );
  const [parent] = heritage?.types ?? [];
  return parent == null ? null : parent.expression.getText();
}

function superMessageProblems({ node, parentName }: ErrorClass): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const child of descendants(node)) {
    if (
      !typescript.isCallExpression(child) ||
      child.expression.kind !== typescript.SyntaxKind.SuperKeyword
    ) {
      continue;
    }
    const message = messageArgument(parentName ?? BASE_ERROR_NAME, child.arguments);
    problems.push(...(message == null ? [] : messageProblems(placeOf(child), message)));
  }
  return problems;
}

type ErrorClass = { node: typescript.ClassLikeDeclaration; parentName: string | null };

type MessageTexts = { end: string; start: string };
