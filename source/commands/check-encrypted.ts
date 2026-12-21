import { reportProblems } from '#source/checks/report';
import { plainCommittedPaths } from '#source/encrypted-files';

process.exitCode = reportProblems(
  plainCommittedPaths(process.cwd()).map(
    (path) => `${path} is committed without encryption: run git-crypt unlock and add it again`,
  ),
);
