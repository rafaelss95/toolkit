import { reportProblems } from '#source/checks/report';
import { lintStyleFiles, styleFolderProblems, styleReportExitCode } from '#source/stylelint/lint';

const root = process.cwd();
const folderExitCode = reportProblems(styleFolderProblems(root));

process.exitCode =
  folderExitCode === 0 ? styleReportExitCode(await lintStyleFiles(root)) : folderExitCode;
