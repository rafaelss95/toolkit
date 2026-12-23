import { readFileSync } from 'node:fs';
import { commitMessageProblems } from '#source/checks/commit-message';
import { reportProblems } from '#source/checks/report';

const FIRST_COMMAND_ARGUMENT_INDEX = 2;
const [messagePath] = process.argv.slice(FIRST_COMMAND_ARGUMENT_INDEX);
const message =
  messagePath == null ? (process.env.COMMIT_TITLE ?? '') : readFileSync(messagePath, 'utf8');
process.exitCode = reportProblems(commitMessageProblems(message));
