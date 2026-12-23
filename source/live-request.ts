import type { LiveSiteSettings } from '#source/configuration';
import type { LiveAnswer, LiveProblem } from '#source/live-site';
import { LiveProblemKind, liveProblems } from '#source/live-site';
import { scriptProblems } from '#source/package-scripts';
import { runCommand } from '#source/shell';

const maximumAttemptCount = 3;
const defaultPauseInSeconds = 20;
const timeoutInMilliseconds = 30_000;

export async function lastingProblems(
  root: string,
  settings: LiveSiteSettings,
  { pauseInSeconds = defaultPauseInSeconds, pastAttemptCount = 0 }: Patience = {},
): Promise<ReadonlyArray<LiveProblem>> {
  const problems = await problemsNow(root, settings);
  const attemptCount = pastAttemptCount + 1;
  if (problems.length === 0 || attemptCount === maximumAttemptCount) {
    return problems;
  }
  runCommand({ parameters: [String(pauseInSeconds)], program: 'sleep', root });
  return lastingProblems(root, settings, { pastAttemptCount: attemptCount, pauseInSeconds });
}

export async function problemsNow(
  root: string,
  settings: LiveSiteSettings,
): Promise<ReadonlyArray<LiveProblem>> {
  const siteProblems = await liveProblems(settings, answerOf);
  const ownTexts = settings.script == null ? [] : scriptProblems(root, settings.script);
  const ownProblems = ownTexts.map((text) => ({ kind: LiveProblemKind.PROJECT, text }));
  return [siteProblems, ownProblems].flat();
}

async function answerOf(address: string): Promise<LiveAnswer> {
  try {
    const response = await fetch(address, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutInMilliseconds),
    });
    return { status: response.status, text: await response.text() };
  } catch {
    return { status: 0, text: '' };
  }
}

type Patience = { pastAttemptCount?: number; pauseInSeconds?: number };
