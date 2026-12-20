import { blankedStrings, withoutComments } from '#source/checks/css-text';

const DECLARATION_PATTERN = /(?:^|[;{\s])(margin(?:-[a-z]+)*)\s*:\s*([^;}]+)/gu;
const RESET_FILE_SUFFIX = '/reset.css';
const SCROLLBAR_TRACK_RULE_PATTERN = /[^{};]*::-webkit-scrollbar-track\s*\{[^{}]*\}/gu;

export function marginProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  const text = withoutComments(blankedStrings(style)).replaceAll(SCROLLBAR_TRACK_RULE_PATTERN, '');
  for (const [, name = '', value = ''] of text.matchAll(DECLARATION_PATTERN)) {
    if (isAllowedMargin(filePath, name, value.trim())) {
      continue;
    }
    problems.push(
      `${filePath} sets ${name}, space items with gap and center with margin-inline: auto`,
    );
  }
  return problems;
}

function isAllowedMargin(filePath: string, name: string, value: string): boolean {
  if (name === 'margin-inline' && value === 'auto') {
    return true;
  }
  return filePath.endsWith(RESET_FILE_SUFFIX) && name === 'margin' && value === '0';
}
