import { isCssFile, isMarkupFile, isScriptFile } from '#source/checks/file-kinds';

const CLASS_ATTRIBUTE_PATTERN = /class(?:Name)?="([^"]*)"/gu;
const SPACE_PATTERN = /\s+/u;
const builtClassPatterns = [
  /classList\.\w+\(\s*`[^`]*\$\{/u,
  /className\s*=\s*`[^`]*\$\{/u,
  /const \w*Class(?:es)?\s*=[^;]*`[^`]*\$\{/u,
];
const CLASS_EXPRESSION_PATTERN = /class(?:Name|:list)?=\{/gu;
const INTERPOLATION_PATTERN = /`[^`]*\$\{/u;
const STATE_CALL_PATTERN =
  /classList\.(?:add|contains|remove|toggle)\(\s*["'`](?:has|is)-[a-z0-9-]+/u;
const STATE_SELECTOR_PATTERN = /\.(?:has|is)-[a-z0-9-]+/u;
const STATE_TOKEN_PATTERN = /^(?:has|is)-[a-z0-9-]+$/u;

export function classProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  if (hasStateClass(filePath, text)) {
    problems.push(`${filePath} uses a state class`);
  }
  if (hasBuiltClassName(filePath, text)) {
    problems.push(
      `${filePath} builds a class name from a value, map each value to its own class instead`,
    );
  }
  return problems;
}

function classExpressions(text: string): ReadonlyArray<string> {
  const expressions: string[] = [];
  for (const match of text.matchAll(CLASS_EXPRESSION_PATTERN)) {
    const [opening] = match;
    const start = match.index + opening.length;
    expressions.push(text.slice(start, closingBraceIndex(text, start)));
  }
  return expressions;
}

function closingBraceIndex(text: string, start: number): number {
  let depth = 1;
  for (let index = start; index < text.length; index += 1) {
    const character = text.charAt(index);
    depth += Number(character === '{') - Number(character === '}');
    if (depth === 0) {
      return index;
    }
  }
  return text.length;
}

function hasBuiltClassName(filePath: string, text: string): boolean {
  if (!isMarkupFile(filePath) && !isScriptFile(filePath)) {
    return false;
  }
  return (
    builtClassPatterns.some((pattern) => pattern.test(text)) ||
    classExpressions(text).some((expression) => INTERPOLATION_PATTERN.test(expression))
  );
}

function hasClassAttributeState(text: string): boolean {
  for (const [, value = ''] of text.matchAll(CLASS_ATTRIBUTE_PATTERN)) {
    if (value.split(SPACE_PATTERN).some((token) => STATE_TOKEN_PATTERN.test(token))) {
      return true;
    }
  }
  return false;
}

function hasStateClass(filePath: string, text: string): boolean {
  if (isCssFile(filePath)) {
    return STATE_SELECTOR_PATTERN.test(text);
  }
  if (isScriptFile(filePath) && STATE_CALL_PATTERN.test(text)) {
    return true;
  }
  return (isMarkupFile(filePath) || isScriptFile(filePath)) && hasClassAttributeState(text);
}
