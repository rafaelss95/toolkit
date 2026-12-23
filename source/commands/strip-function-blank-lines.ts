import { writeFileSync } from 'node:fs';
import { stripBlankLinesInsideFunctions } from '#source/checks/blank-line-rules';
import { readSourceTexts } from '#source/checks/files';
import { reportProblems } from '#source/checks/report';

const ROOT = process.cwd();
const IS_CHECK_MODE = process.argv.includes('--check');
const problems: string[] = [];
for (const { filePath, text } of readSourceTexts(ROOT)) {
  const stripped = stripBlankLinesInsideFunctions(filePath, text);
  if (stripped === text) {
    continue;
  }
  if (IS_CHECK_MODE) {
    problems.push(`${filePath} has a blank line inside a function`);
    continue;
  }
  writeFileSync(filePath, stripped);
}
process.exitCode = reportProblems(problems);
