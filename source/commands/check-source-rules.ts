import { reportProblems } from '#source/checks/report';
import { checkSourceRules } from '#source/checks/source-rules';

process.exitCode = reportProblems(checkSourceRules(process.cwd()));
