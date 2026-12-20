import { reportProblems } from '#source/checks/report';
import { checkSorted } from '#source/checks/sorted';

process.exitCode = reportProblems(checkSorted(process.cwd()));
