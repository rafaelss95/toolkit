import { isMarkupFile, isTsxFile } from '#source/checks/file-kinds';
import { ATTRIBUTE_VALUE_PATTERN, markupTags } from '#source/checks/markup-tags';

const ALWAYS_ENABLED_PATTERN =
  /\s(?:aria-disabled=(?:"false"|'false')|(?:aria-)?disabled=\{\s*false\s*\})/gu;
const DISABLED_PATTERN = /\s(?:aria-)?disabled(?=[\s=/>])/u;
const SUBMIT_PATTERN = /\btype=(?:"submit"|'submit'|\{\s*["']submit["']\s*\})/u;
const TAG_NAME_PATTERN = /^(?:button|[A-Z].*)$/u;

export function submitButtonProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath) && !isTsxFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  for (const { name, start, text: tag } of markupTags(text)) {
    if (!TAG_NAME_PATTERN.test(name) || !SUBMIT_PATTERN.test(tag) || !isDisabled(tag)) {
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
  const names = tag
    .replaceAll(ALWAYS_ENABLED_PATTERN, '')
    .replaceAll(ATTRIBUTE_VALUE_PATTERN, '""');
  return DISABLED_PATTERN.test(names);
}
