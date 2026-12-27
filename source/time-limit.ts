import { instantOrNull } from '#helpers/parsed-date.js';
import { listAt, textAt } from '#source/json-values';

const CREATION_DELAY_IN_MILLISECONDS = 10_000;
const LIMIT_IN_MINUTES = 5;
const LISTED_JOB_COUNT = 3;
const MEASURE_STEP_PATTERN = /toolkit(?:\.js)? time-limit/u;
const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const uncountedSteps = [
  { label: 'build with its pictures', pattern: /\.github\/actions\/build/u },
  { label: 'install of packages', pattern: /install-packages|playwright install/u },
] as const;
const WARNING_IN_MINUTES = 4;

export enum TimeVerdict {
  NEAR_LIMIT = 'near-limit',
  OVER_LIMIT = 'over-limit',
  WITHIN_LIMIT = 'within-limit',
}

export function slowestJobLines(jobs: ReadonlyArray<TimedJob>): ReadonlyArray<string> {
  return jobs
    .toSorted((one, other) => workingTime(other) - workingTime(one))
    .slice(0, LISTED_JOB_COUNT)
    .map((job) => {
      const line = `${job.name} took ${durationText(workingTime(job))}`;
      const step = slowestStep(job.steps.filter((candidate) => !isUncounted(candidate)));
      return step == null
        ? line
        : `${line}, with ${durationText(secondsOf(step))} in "${step.name}"`;
    });
}

export function timedJobs(
  value: unknown,
  { ownRunnerName, readAt }: JobReading,
): ReadonlyArray<TimedJob> {
  const jobs: TimedJob[] = [];
  for (const item of listAt(value, ['jobs'])) {
    const steps = listAt(item, ['steps']);
    const span = timeSpan(item, readAt);
    if (span == null || steps.length === 0 || isMeasure(item, ownRunnerName)) {
      continue;
    }
    jobs.push({
      ...span,
      createdAt: timeAt(item, 'created_at') ?? span.startedAt,
      steps: steps.flatMap((step) => timeSpan(step, readAt) ?? []),
    });
  }
  return jobs;
}

export function timeReport(seconds: number): TimeReport {
  const duration = durationText(seconds);
  if (seconds > LIMIT_IN_MINUTES * SECONDS_PER_MINUTE) {
    return {
      summary: `CI took ${duration}, over the limit of ${String(LIMIT_IN_MINUTES)} min`,
      verdict: TimeVerdict.OVER_LIMIT,
    };
  } else if (seconds > WARNING_IN_MINUTES * SECONDS_PER_MINUTE) {
    return {
      summary: `CI took ${duration}, close to the limit of ${String(LIMIT_IN_MINUTES)} min`,
      verdict: TimeVerdict.NEAR_LIMIT,
    };
  }
  return { summary: `CI took ${duration}`, verdict: TimeVerdict.WITHIN_LIMIT };
}

export function uncountedLines(jobs: ReadonlyArray<TimedJob>): ReadonlyArray<string> {
  const steps = jobs.flatMap((job) => job.steps);
  return uncountedSteps.flatMap(({ label, pattern }) => {
    const slowest = slowestStep(steps.filter(({ name }) => pattern.test(name)));
    return slowest == null || secondsOf(slowest) <= SECONDS_PER_MINUTE
      ? []
      : [`The slowest ${label} took ${durationText(secondsOf(slowest))} and does not count`];
  });
}

export function workingSeconds(jobs: ReadonlyArray<TimedJob>): number {
  const chains: Chain[] = [];
  let longestSeconds = 0;
  for (const job of jobs.toSorted((one, other) => one.createdAt - other.createdAt)) {
    const seconds = secondsBefore(job, chains) + workingTime(job);
    chains.push({ endedAt: job.endedAt, seconds });
    longestSeconds = Math.max(longestSeconds, seconds);
  }
  return longestSeconds;
}

function durationText(seconds: number): string {
  const wholeSeconds = Math.round(seconds);
  const minuteCount = Math.floor(wholeSeconds / SECONDS_PER_MINUTE);
  const remainingText = `${String(wholeSeconds % SECONDS_PER_MINUTE)} s`;
  return minuteCount === 0 ? remainingText : `${String(minuteCount)} min ${remainingText}`;
}

function isMeasure(job: unknown, ownRunnerName: string): boolean {
  return (
    textAt(job, ['runner_name']) === ownRunnerName ||
    listAt(job, ['steps']).some((step) => MEASURE_STEP_PATTERN.test(textAt(step, ['name']) ?? ''))
  );
}

function isUncounted({ name }: TimeSpan): boolean {
  return uncountedSteps.some(({ pattern }) => pattern.test(name));
}

function secondsBefore({ createdAt }: TimedJob, chains: ReadonlyArray<Chain>): number {
  const [last = null] = chains
    .filter(({ endedAt }) => endedAt <= createdAt)
    .toSorted((one, other) => other.endedAt - one.endedAt);
  return last == null || createdAt - last.endedAt > CREATION_DELAY_IN_MILLISECONDS
    ? 0
    : last.seconds;
}

function secondsOf({ endedAt, startedAt }: TimeSpan): number {
  return (endedAt - startedAt) / MILLISECONDS_PER_SECOND;
}

function slowestStep(steps: ReadonlyArray<TimeSpan>): TimeSpan | null {
  const [slowest = null] = steps.toSorted((one, other) => secondsOf(other) - secondsOf(one));
  return slowest;
}

function timeAt(value: unknown, key: string): number | null {
  return instantOrNull(textAt(value, [key]))?.getTime() ?? null;
}

function timeSpan(value: unknown, readAt: number): TimeSpan | null {
  const startedAt = timeAt(value, 'started_at');
  return startedAt == null
    ? null
    : {
        endedAt: timeAt(value, 'completed_at') ?? readAt,
        name: textAt(value, ['name']) ?? '',
        startedAt,
      };
}

function workingTime(job: TimedJob): number {
  let seconds = secondsOf(job);
  for (const step of job.steps) {
    seconds -= isUncounted(step) ? secondsOf(step) : 0;
  }
  return seconds;
}

type Chain = { endedAt: number; seconds: number };

type JobDetails = { createdAt: number; steps: ReadonlyArray<TimeSpan> };

type JobReading = { ownRunnerName: string; readAt: number };

type TimeReport = { summary: string; verdict: TimeVerdict };

type TimeSpan = { endedAt: number; name: string; startedAt: number };

export type TimedJob = JobDetails & TimeSpan;
