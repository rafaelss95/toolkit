import { expect, test } from 'vitest';
import { flakyTestProblems } from '#source/checks/flaky-test-rules';

const timer = ['setTime', 'out(() => null, 1)'].join('');
const habits = [
  ['Math', '.random()'].join(''),
  ["page.goto('/', { waitUntil: 'network", "idle' })"].join(''),
  ['test.on', "ly('focus', () => null)"].join(''),
  ['page.pa', 'use()'].join(''),
  ['test.describe.configure({ re', 'tries: 2 })'].join(''),
  timer,
  ['page.waitForTime', 'out(100)'].join(''),
] as const;

test('a test file may not lean on time, chance, a focused test, or another try', () => {
  expect(flakyTestProblems('tests/browser/home.spec.ts', habits.join('\n'))).toEqual([
    'tests/browser/home.spec.ts depends on chance',
    'tests/browser/home.spec.ts waits for the network to go quiet instead of a condition',
    'tests/browser/home.spec.ts focuses a test and skips the rest',
    'tests/browser/home.spec.ts stops for a debugger',
    'tests/browser/home.spec.ts retries a test instead of fixing it',
    'tests/browser/home.spec.ts waits on a timer instead of a condition',
    'tests/browser/home.spec.ts waits for a fixed time instead of a condition',
  ]);
});

test('helpers under tests and unit tests beside their module are checked too', () => {
  expect(flakyTestProblems('tests/browser/maps-steps.ts', timer)).toEqual([
    'tests/browser/maps-steps.ts waits on a timer instead of a condition',
  ]);
  expect(flakyTestProblems('brochure/diagram/kit/path.test.ts', timer)).toEqual([
    'brochure/diagram/kit/path.test.ts waits on a timer instead of a condition',
  ]);
});

test('code outside the tests may use timers', () => {
  expect(flakyTestProblems('src/scripts/share.ts', timer)).toEqual([]);
});
