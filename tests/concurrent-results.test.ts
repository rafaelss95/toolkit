import { expect, test } from 'vitest';
import { concurrentResults } from '#source/concurrent-results';

const LANE_COUNT = 2;

test('the results keep the order of the tasks, whichever ends first', async () => {
  const { promise: secondEnded, resolve: endSecond } = Promise.withResolvers<string>();
  const tasks = [
    async (): Promise<string> => `apple after ${await secondEnded}`,
    (): Promise<string> => {
      endSecond('banana');
      return Promise.resolve('banana');
    },
    (): Promise<string> => Promise.resolve('cherry'),
  ];
  await expect(concurrentResults(tasks, LANE_COUNT)).resolves.toStrictEqual([
    'apple after banana',
    'banana',
    'cherry',
  ]);
});

test('no more tasks run at once than there are lanes', async () => {
  let runningCount = 0;
  const runningCounts: number[] = [];
  const task = async (): Promise<void> => {
    runningCount += 1;
    runningCounts.push(runningCount);
    await Promise.resolve();
    runningCount -= 1;
  };
  await concurrentResults(
    Array.from({ length: 6 }, () => task),
    LANE_COUNT,
  );
  expect(Math.max(...runningCounts)).toBe(LANE_COUNT);
});

test('a task that fails rejects the whole list', async () => {
  const failure = new RangeError('The grape is sour.');
  await expect(
    concurrentResults([(): Promise<never> => Promise.reject(failure)], LANE_COUNT),
  ).rejects.toThrow(failure);
});
