import { listAt, textAt } from '#source/json-values';

const CREATION_DELAY_IN_MILLISECONDS = 10_000;
const LIMIT_IN_MINUTES = 5;
const LISTED_JOB_COUNT = 3;
const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const WARNING_IN_MINUTES = 4;

export enum TimeVerdict {
  NEAR_LIMIT = 'near-limit',
  OVER_LIMIT = 'over-limit',
  WITHIN_LIMIT = 'within-limit',
}

export function slowestJobLines(jobs: ReadonlyArray<TimedJob>): ReadonlyArray<string> {
  return jobs
    .toSorted((one, other) => secondsOf(other) - secondsOf(one))
    .slice(0, LISTED_JOB_COUNT)
    .map((job) => {
      const line = `${job.name} took ${durationText(secondsOf(job))}`;
      const step = slowestStep(job.steps);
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
    if (span == null || steps.length === 0 || textAt(item, ['runner_name']) === ownRunnerName) {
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

export function workingSeconds(jobs: ReadonlyArray<TimedJob>): number {
  const chains: Chain[] = [];
  let longestSeconds = 0;
  for (const job of jobs.toSorted((one, other) => one.createdAt - other.createdAt)) {
    const seconds = secondsBefore(job, chains) + secondsOf(job);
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
  const time = Date.parse(textAt(value, [key]) ?? '');
  return Number.isNaN(time) ? null : time;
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

type Chain = { endedAt: number; seconds: number };

type JobDetails = { createdAt: number; steps: ReadonlyArray<TimeSpan> };

type JobReading = { ownRunnerName: string; readAt: number };

type TimeReport = { summary: string; verdict: TimeVerdict };

type TimeSpan = { endedAt: number; name: string; startedAt: number };

export type TimedJob = JobDetails & TimeSpan;
