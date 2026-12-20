import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { lineEndingProblems } from '#source/checks/line-ending-rules';
import { reportProblems } from '#source/checks/report';

const trackedPaths = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0');
const problems = trackedPaths.flatMap((filePath) =>
  filePath.length > 0 && existsSync(filePath)
    ? lineEndingProblems(filePath, readFileSync(filePath, 'utf8'))
    : [],
);
process.exitCode = reportProblems(problems);
