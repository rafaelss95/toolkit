import { expect, test } from 'vitest';
import {
  slowestJobLines,
  timedJobs,
  timeReport,
  TimeVerdict,
  uncountedLines,
  workingSeconds,
} from '#source/time-limit';

const LIMIT_IN_SECONDS = 300;
const OWN_RUNNER_NAME = 'runner of the time limit';
const WARNING_IN_SECONDS = 240;
const reading = { ownRunnerName: OWN_RUNNER_NAME, readAt: timeOf('10:30') } as const;

function jobAt(
  name: string,
  [createdAt, startedAt, completedAt]: JobTimes,
): Readonly<Record<string, unknown>> {
  const span = {
    completed_at: completedAt == null ? null : dateText(completedAt),
    started_at: dateText(startedAt),
  };
  return {
    ...span,
    created_at: dateText(createdAt),
    name,
    runner_name: `runner of ${name}`,
    steps: [{ ...span, name: `Run ${name}` }],
  };
}

function dateText(clock: string): string {
  return `2027-01-04T${clock}:00Z`;
}

function summaryOf(jobs: ReadonlyArray<Readonly<Record<string, unknown>>>): string {
  return timeReport(workingSeconds(timedJobs({ jobs }, reading))).summary;
}

function timeOf(clock: string): number {
  return Date.parse(dateText(clock));
}

test('jobs that run at the same time take the time of the slowest one', () => {
  expect(
    summaryOf([
      jobAt('check', ['10:00', '10:00', '10:02']),
      jobAt('site', ['10:00', '10:00', '10:04']),
    ]),
  ).toBe('CI took 4 min 0 s');
});

test('the wait for a free machine does not count', () => {
  expect(
    summaryOf([
      jobAt('check', ['10:00', '10:00', '10:04']),
      jobAt('site', ['10:00', '10:20', '10:24']),
    ]),
  ).toBe('CI took 4 min 0 s');
});

test('a job that needs another one adds its time, without the wait between them', () => {
  expect(
    summaryOf([
      jobAt('publish', ['10:06', '10:15', '10:21']),
      jobAt('build', ['10:00', '10:00', '10:06']),
    ]),
  ).toBe('CI took 12 min 0 s, over the limit of 5 min');
});

test('a job that ends while a needed one waits for a machine does not add its time', () => {
  expect(
    summaryOf([
      jobAt('unrelated', ['10:00', '10:00', '10:04']),
      jobAt('build', ['10:00', '10:05', '10:07']),
      jobAt('publish', ['10:07', '10:07', '10:08']),
    ]),
  ).toBe('CI took 4 min 0 s');
});

test('a job that runs again does not add the time of the attempt before', () => {
  expect(
    summaryOf([
      jobAt('site', ['10:00', '10:00', '10:08']),
      jobAt('check', ['10:15', '10:15', '10:20']),
    ]),
  ).toBe('CI took 8 min 0 s, over the limit of 5 min');
});

test('jobs that did not run again still add up', () => {
  expect(
    summaryOf([
      jobAt('build', ['10:00', '10:00', '10:04']),
      jobAt('publish', ['10:04', '10:04', '10:07']),
      jobAt('check', ['10:15', '10:15', '10:16']),
    ]),
  ).toBe('CI took 7 min 0 s, over the limit of 5 min');
});

test('a job that still runs counts until now', () => {
  expect(summaryOf([jobAt('site', ['10:00', '10:05', null])])).toBe(
    'CI took 25 min 0 s, over the limit of 5 min',
  );
});

test('a skipped job, a waiting job, and the job of the limit itself do not count', () => {
  expect(
    summaryOf([
      { ...jobAt('skipped', ['10:00', '10:00', '10:09']), steps: [] },
      { ...jobAt('waiting', ['10:00', '10:00', null]), started_at: null },
      { ...jobAt('time-limit', ['10:00', '10:00', '10:09']), runner_name: OWN_RUNNER_NAME },
    ]),
  ).toBe('CI took 0 s');
});

test('an earlier job that measured the time does not count', () => {
  expect(
    summaryOf([
      jobAt('build', ['10:00', '10:00', '10:03']),
      jobAt('node bin/toolkit.js time-limit', ['10:03', '10:03', '10:07']),
    ]),
  ).toBe('CI took 3 min 0 s');
});

test('the install of packages does not count, and a slow one is told', () => {
  const site = {
    ...jobAt('site', ['10:00', '10:00', '10:15']),
    steps: [
      {
        completed_at: dateText('10:12'),
        name: 'Run rafaelss95/toolkit/.github/actions/install-packages@main',
        started_at: dateText('10:00'),
      },
      { completed_at: dateText('10:15'), name: 'Run pages', started_at: dateText('10:12') },
    ],
  };
  const jobs = timedJobs({ jobs: [site] }, reading);
  expect(summaryOf([site])).toBe('CI took 3 min 0 s');
  expect(slowestJobLines(jobs)).toStrictEqual([
    'site took 3 min 0 s, with 3 min 0 s in "Run pages"',
  ]);
  expect(uncountedLines(jobs)).toStrictEqual([
    'The slowest install of packages took 12 min 0 s and does not count',
  ]);
  expect(uncountedLines([])).toStrictEqual([]);
});

test('the build and the save of its pictures do not count, and a slow build is told', () => {
  const phone = {
    ...jobAt('phone', ['10:00', '10:00', '10:09']),
    steps: [
      {
        completed_at: dateText('10:05'),
        name: 'Run rafaelss95/toolkit/.github/actions/build@main',
        started_at: dateText('10:00'),
      },
      {
        completed_at: dateText('10:08'),
        name: 'Run playwright test',
        started_at: dateText('10:05'),
      },
      {
        completed_at: dateText('10:09'),
        name: 'Post Run rafaelss95/toolkit/.github/actions/build@main',
        started_at: dateText('10:08'),
      },
    ],
  };
  const jobs = timedJobs({ jobs: [phone] }, reading);
  expect(summaryOf([phone])).toBe('CI took 3 min 0 s');
  expect(slowestJobLines(jobs)).toStrictEqual([
    'phone took 3 min 0 s, with 3 min 0 s in "Run playwright test"',
  ]);
  expect(uncountedLines(jobs)).toStrictEqual([
    'The slowest build with its pictures took 5 min 0 s and does not count',
  ]);
});

test('slow tests fail the limit, however fast the build is', () => {
  const site = {
    ...jobAt('site', ['10:00', '10:00', '10:07']),
    steps: [
      {
        completed_at: dateText('10:01'),
        name: 'Run rafaelss95/toolkit/.github/actions/build@main',
        started_at: dateText('10:00'),
      },
      { completed_at: dateText('10:07'), name: 'Run pages', started_at: dateText('10:01') },
    ],
  };
  expect(summaryOf([site])).toBe('CI took 6 min 0 s, over the limit of 5 min');
  expect(uncountedLines(timedJobs({ jobs: [site] }, reading))).toStrictEqual([]);
});

test('the report warns close to the limit and fails only over it', () => {
  expect(timeReport(WARNING_IN_SECONDS).verdict).toBe(TimeVerdict.WITHIN_LIMIT);
  expect(timeReport(WARNING_IN_SECONDS + 1).verdict).toBe(TimeVerdict.NEAR_LIMIT);
  expect(timeReport(LIMIT_IN_SECONDS).verdict).toBe(TimeVerdict.NEAR_LIMIT);
  expect(timeReport(LIMIT_IN_SECONDS + 1).verdict).toBe(TimeVerdict.OVER_LIMIT);
});

test('the slowest jobs come first, each with its slowest step', () => {
  const jobs = [
    jobAt('check', ['10:00', '10:00', '10:01']),
    {
      ...jobAt('site', ['10:00', '10:00', '10:07']),
      steps: [
        { completed_at: dateText('10:01'), name: 'Run build', started_at: dateText('10:00') },
        { completed_at: dateText('10:06'), name: 'Run pages', started_at: dateText('10:01') },
      ],
    },
    { ...jobAt('phone', ['10:00', '10:00', '10:04']), steps: [{ name: 'Run without a time' }] },
    jobAt('secrets', ['10:00', '10:00', '10:00']),
  ];
  expect(slowestJobLines(timedJobs({ jobs }, reading))).toStrictEqual([
    'site took 7 min 0 s, with 5 min 0 s in "Run pages"',
    'phone took 4 min 0 s',
    'check took 1 min 0 s, with 1 min 0 s in "Run check"',
  ]);
});

type JobTimes = readonly [createdAt: string, startedAt: string, completedAt: string | null];
