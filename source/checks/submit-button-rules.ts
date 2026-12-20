import { isMarkupFile, isTsxFile } from '#source/checks/file-kinds';

const expressionText = String.raw`\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}`;
const valueText = `"[^"]*"|'[^']*'|${expressionText}`;
const attributeValuePattern = new RegExp(valueText, 'gu');
const alwaysEnabledPattern =
  /\s(?:aria-disabled=(?:"false"|'false')|(?:aria-)?disabled=\{\s*false\s*\})/gu;
const disabledPattern = /\s(?:aria-)?disabled(?=[\s=/>])/u;
const submitPattern = /\btype=(?:"submit"|'submit'|\{\s*["']submit["']\s*\})/u;
const tagPattern = new RegExp(`<(?:button|[A-Z]\\w*)\\b(?:${valueText}|[^"'{}>])*>`, 'gu');

export function submitButtonProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath) && !isTsxFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  for (const { 0: tag, index } of text.matchAll(tagPattern)) {
    if (!submitPattern.test(tag) || !isDisabled(tag)) {
      continue;
    }
    const lineNumber = text.slice(0, index).split('\n').length;
    problems.push(
      `${filePath}:${String(lineNumber)} disables the button that sends the form, let it be pressed and show the errors`,
    );
  }
  return problems;
}

function isDisabled(tag: string): boolean {
  const names = tag.replaceAll(alwaysEnabledPattern, '').replaceAll(attributeValuePattern, '""');
  return disabledPattern.test(names);
}
