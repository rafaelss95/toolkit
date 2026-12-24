import { commitMessageProblems } from '#source/checks/commit-message';
import { reportProblems } from '#source/checks/report';

process.exitCode = reportProblems(commitMessageProblems(process.env.COMMIT_TITLE ?? ''));
