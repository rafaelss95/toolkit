import { reportProblems } from '#source/checks/report';
import { typedProblems } from '#source/checks/typed-rules';

process.exitCode = reportProblems(typedProblems(process.cwd()));
