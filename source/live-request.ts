import type { LiveSiteSettings } from '#source/configuration';
import type { LiveAnswer, LiveProblem } from '#source/live-site';
import { LiveProblemKind, pageProblems } from '#source/live-site';
import { scriptProblems } from '#source/package-scripts';
import { runCommand } from '#source/shell';

const MAXIMUM_ATTEMPT_COUNT = 3;
const PAUSE_IN_SECONDS = 20;
const TIMEOUT_IN_MILLISECONDS = 30_000;

export async function lastingProblems(
  root: string,
  settings: LiveSiteSettings,
  { pauseInSeconds = PAUSE_IN_SECONDS, pastAttemptCount = 0 }: Patience = {},
): Promise<ReadonlyArray<LiveProblem>> {
  const problems = await problemsNow(root, settings);
  const attemptCount = pastAttemptCount + 1;
  if (problems.length === 0 || attemptCount === MAXIMUM_ATTEMPT_COUNT) {
    return problems;
  }
  runCommand(root, 'sleep', [String(pauseInSeconds)]);
  return lastingProblems(root, settings, { pastAttemptCount: attemptCount, pauseInSeconds });
}

export async function problemsNow(
  root: string,
  { address, pages, script }: LiveSiteSettings,
): Promise<ReadonlyArray<LiveProblem>> {
  const siteProblems = await Promise.all(
    pages.map(async (page) => pageProblems(page, await answerOf(new URL(page.path, address).href))),
  );
  const ownTexts = script == null ? [] : scriptProblems(root, script);
  const ownProblems = ownTexts.map((text) => ({ kind: LiveProblemKind.PROJECT, text }));
  return [siteProblems.flat(), ownProblems].flat();
}

async function answerOf(address: string): Promise<LiveAnswer> {
  try {
    const response = await fetch(address, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_IN_MILLISECONDS),
    });
    return { status: response.status, text: await response.text() };
  } catch {
    return { status: 0, text: '' };
  }
}

type Patience = { pastAttemptCount?: number; pauseInSeconds?: number };
