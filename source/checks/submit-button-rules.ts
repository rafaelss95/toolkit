import { isMarkupFile, isTsxFile } from '#source/checks/file-kinds';

const attributeValuePattern = /"[^"]*"|'[^']*'|\{[^{}]*\}/gu;
const disabledPattern = /\s(?:aria-)?disabled(?=[\s=/>])/u;
const submitPattern = /\btype=(?:"submit"|'submit'|\{\s*["']submit["']\s*\})/u;
const tagPattern = /<(?:button|[A-Z]\w*)\b(?:"[^"]*"|'[^']*'|\{[^{}]*\}|[^"'{}>])*>/gu;

export function submitButtonProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath) && !isTsxFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  for (const { 0: tag, index } of text.matchAll(tagPattern)) {
    if (
      !submitPattern.test(tag) ||
      !disabledPattern.test(tag.replaceAll(attributeValuePattern, '""'))
    ) {
      continue;
    }
    const lineNumber = text.slice(0, index).split('\n').length;
    problems.push(
      `${filePath}:${String(lineNumber)} disables the button that sends the form, let it be pressed and show the errors`,
    );
  }
  return problems;
}
