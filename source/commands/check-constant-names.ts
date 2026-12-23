import { constantCaseProblems } from '#source/checks/constant-case-rules';
import { reportProblems } from '#source/checks/report';

process.exitCode = reportProblems(constantCaseProblems(process.cwd()));
