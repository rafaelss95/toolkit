import { isMarkupFile, isTsxFile } from '#source/checks/file-kinds';
import { attributeValuePattern, markupTags } from '#source/checks/markup-tags';

const alwaysEnabledPattern =
  /\s(?:aria-disabled=(?:"false"|'false')|(?:aria-)?disabled=\{\s*false\s*\})/gu;
const disabledPattern = /\s(?:aria-)?disabled(?=[\s=/>])/u;
const submitPattern = /\btype=(?:"submit"|'submit'|\{\s*["']submit["']\s*\})/u;
const tagNamePattern = /^(?:button|[A-Z].*)$/u;

export function submitButtonProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath) && !isTsxFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  for (const { name, start, text: tag } of markupTags(text)) {
    if (!tagNamePattern.test(name) || !submitPattern.test(tag) || !isDisabled(tag)) {
      continue;
    }
    const lineNumber = text.slice(0, start).split('\n').length;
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
