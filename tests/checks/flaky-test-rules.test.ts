import { expect, test } from 'vitest';
import { flakyTestProblems } from '#source/checks/flaky-test-rules';

const TIMER = ['setTime', 'out(() => null, 1)'].join('');
const habits = [
  ['Math', '.random()'].join(''),
  ["page.goto('/', { waitUntil: 'network", "idle' })"].join(''),
  ['test.on', "ly('focus', () => null)"].join(''),
  ['page.pa', 'use()'].join(''),
  ['test.describe.configure({ re', 'tries: 2 })'].join(''),
  TIMER,
  ['page.waitForTime', 'out(100)'].join(''),
] as const;

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  const text = `test('starts dark', async ({ page }) => {\n${lines.join('\n')}\n});\n`;
  return flakyTestProblems('tests/browser/theme.spec.ts', text);
}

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
  expect(flakyTestProblems('tests/browser/maps-steps.ts', TIMER)).toEqual([
    'tests/browser/maps-steps.ts waits on a timer instead of a condition',
  ]);
  expect(flakyTestProblems('brochure/diagram/kit/path.test.ts', TIMER)).toEqual([
    'brochure/diagram/kit/path.test.ts waits on a timer instead of a condition',
  ]);
});

test('code outside the tests may use timers', () => {
  expect(flakyTestProblems('src/scripts/share.ts', TIMER)).toEqual([]);
});

test('a test never expects how long something took', () => {
  const text = [
    "import { expect, test } from 'vitest';",
    'async function fastestAnswer(): Promise<number> {',
    '  const durations: number[] = [];',
    '  for (const round of rounds) {',
    '    const started = performance.now();',
    '    await answer(round);',
    '    durations.push(performance.now() - started);',
    '  }',
    '  return Math.min(...durations);',
    '}',
    "test('answers in time', async () => {",
    '  const startedAt = Date.now();',
    '  await answer(1);',
    '  const duration = Date.now() - startedAt;',
    '  expect(duration).toBeLessThan(300);',
    '  expect((Date.now() - startedAt) / 1000 < 2).toBe(true);',
    '  const fastest = await fastestAnswer();',
    '  expect(fastest).toBeLessThan(300);',
    '  const start = process.hrtime();',
    '  expect(process.hrtime(start)[0]).toBe(0);',
    '  const slide = await page.evaluate(() => {',
    '    const first = performance.now();',
    '    slideOnce();',
    '    return performance.now() - first;',
    '  });',
    '  expect.soft(slide).toBeGreaterThan(200);',
    '});',
    '',
  ].join('\n');
  expect(flakyTestProblems('tests/answer.test.ts', text)).toEqual(
    ['15', '16', '18', '20', '26'].map(
      (lineNumber) =>
        `tests/answer.test.ts:${lineNumber} expects a duration, which changes with the machine, prove what happened instead`,
    ),
  );
});

test('a clock that the test holds, a date, and a loop that watches frames may read the time', () => {
  const text = [
    "test('keeps still', async ({ page }) => {",
    '  const yesterday = Date.now() - DAY_IN_MILLISECONDS;',
    '  expect(isOld(yesterday)).toBe(true);',
    '  const tops = await page.evaluate((duration) => {',
    '    const seen: number[] = [];',
    '    const started = performance.now();',
    '    const watch = (): void => {',
    '      seen.push(card.offsetTop);',
    '      if (performance.now() - started < duration) {',
    '        requestAnimationFrame(watch);',
    '      }',
    '    };',
    '    watch();',
    '    return seen;',
    '  }, WATCH_IN_MILLISECONDS);',
    '  expect(tops).toEqual([]);',
    '  expect(missing - other).toBe(0);',
    '});',
    '',
  ].join('\n');
  expect(flakyTestProblems('tests/browser/still.spec.ts', text)).toEqual([]);
  const held = [
    'vi.useFakeTimers();',
    'const started = Date.now();',
    'expect(Date.now() - started).toBe(0);',
    '',
  ].join('\n');
  expect(flakyTestProblems('tests/countdown.test.ts', held)).toEqual([]);
});

test('a script for the start of a page comes before the page', () => {
  const opened = "  await page.goto('/');";
  const script = '  await page.addInitScript(saveTheme);';
  const expected = "  await expect(page.locator('html')).toBeVisible();";
  const problem =
    'tests/browser/theme.spec.ts:3 calls addInitScript on a page that is already open, where the script never runs, call it before goto';
  expect(problemsOf([opened, script, expected])).toEqual([problem]);
  expect(problemsOf([script, opened, expected])).toEqual([]);
  expect(problemsOf([opened, script, '  await page.reload();'])).toEqual([]);
  expect(problemsOf([opened, script, '  await follow(link);'])).toEqual([]);
  expect(problemsOf([opened, script, '  await link.click();'])).toEqual([]);
});
