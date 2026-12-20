import { writeFileSync } from 'node:fs';
import { stripBlankLinesInsideFunctions } from '#source/checks/blank-line-rules';
import { readSourceTexts } from '#source/checks/files';
import { reportProblems } from '#source/checks/report';

const root = process.cwd();
const isCheckMode = process.argv.includes('--check');
const problems: string[] = [];
for (const { filePath, text } of readSourceTexts(root)) {
  const stripped = stripBlankLinesInsideFunctions(filePath, text);
  if (stripped === text) {
    continue;
  }
  if (isCheckMode) {
    problems.push(`${filePath} has a blank line inside a function`);
    continue;
  }
  writeFileSync(filePath, stripped);
}
process.exitCode = reportProblems(problems);
