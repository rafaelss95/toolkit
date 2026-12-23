import type { LiveSiteSettings } from '#source/configuration';
import { reportProblems } from '#source/checks/report';
import { configuration, lockedSecretProblems } from '#source/configuration';
import {
  closeLiveIssue,
  closeUndo,
  hasDeployEnded,
  hasLiveIssue,
  isDeployed,
  openLiveIssue,
  undoLastMerge,
} from '#source/live-report';
import { lastingProblems } from '#source/live-request';
import { hasSiteProblem, problemList, slowDeployProblem } from '#source/live-site';
import { redactedText } from '#source/masked-texts';

const IS_REPORTING = process.argv.includes('--report');
const ROOT = process.cwd();
const { liveSite, maskedTexts } = configuration();

async function reportLiveSite(settings: LiveSiteSettings): Promise<ReadonlyArray<string>> {
  const { deployCheck } = settings;
  const isAfterMerge = process.env.GITHUB_EVENT_NAME === 'push' && deployCheck != null;
  const isWorkingBeforeDeploy = isAfterMerge && (await wasWorking(settings, deployCheck));
  const hasSlowDeploy = isAfterMerge && !hasDeployEnded(ROOT, deployCheck);
  const problems = [
    hasSlowDeploy ? [slowDeployProblem] : [],
    await lastingProblems(ROOT, settings),
  ].flat();
  if (problems.length === 0) {
    closeLiveIssue(ROOT);
  } else {
    openLiveIssue(ROOT, redactedText(problemList(problems), maskedTexts));
  }
  if (!hasSiteProblem(problems)) {
    closeUndo(ROOT);
  } else if (isWorkingBeforeDeploy) {
    undoLastMerge(ROOT, redactedText(problemList(problems), maskedTexts));
  }
  return problems.map(({ text }) => text);
}

async function wasWorking(settings: LiveSiteSettings, deployCheck: string): Promise<boolean> {
  return isDeployed(ROOT, deployCheck)
    ? !hasLiveIssue(ROOT)
    : !hasSiteProblem(await lastingProblems(ROOT, settings, { pauseInSeconds: 5 }));
}

const lockedProblems = lockedSecretProblems(ROOT);
if (lockedProblems.length > 0) {
  process.exitCode = reportProblems(lockedProblems);
} else if (liveSite == null) {
  process.exitCode = reportProblems([
    'toolkit live-site needs liveSite with an address in toolkit.config.json',
  ]);
} else if (IS_REPORTING) {
  process.exitCode = reportProblems(await reportLiveSite(liveSite));
} else {
  const problems = await lastingProblems(ROOT, liveSite);
  process.exitCode = reportProblems(problems.map(({ text }) => text));
}
