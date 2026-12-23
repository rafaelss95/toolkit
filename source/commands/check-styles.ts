import { reportProblems } from '#source/checks/report';
import { lintStyleFiles, styleFolderProblems, styleReportExitCode } from '#source/stylelint/lint';

const ROOT = process.cwd();
const FOLDER_EXIT_CODE = reportProblems(styleFolderProblems(ROOT));

process.exitCode =
  FOLDER_EXIT_CODE === 0 ? styleReportExitCode(await lintStyleFiles(ROOT)) : FOLDER_EXIT_CODE;
