import { reportProblems } from '#source/checks/report';
import { installHooks } from '#source/git-hooks';

if ((process.env.CI ?? '').length === 0) {
  reportProblems(installHooks(process.cwd()));
}
