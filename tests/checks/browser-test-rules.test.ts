import { expect, test } from 'vitest';
import { browserTestProblems } from '#source/checks/browser-test-rules';

const FORCED_CLICK = ['click({ for', 'ce: true })'].join('');
const SYNTHETIC_EVENT = ['dispatch', "Event(new Event('x'))"].join('');

test('browser tests drive the page like a person', () => {
  const text = [
    `await page.getByRole('button').${FORCED_CLICK};`,
    `await page.getByRole('button').${SYNTHETIC_EVENT};`,
    "await page.locator('.card').click();",
    "await page.getByRole('main').evaluate((element) => element.scrollWidth);",
    "await page.getByRole('main').evaluate((element) => element.click());",
    '',
  ].join('\n');
  expect(browserTestProblems('tests/browser/home.spec.ts', text)).toEqual([
    'tests/browser/home.spec.ts forces a pointer action',
    'tests/browser/home.spec.ts dispatches a synthetic event',
    'tests/browser/home.spec.ts uses a class or id locator',
    'tests/browser/home.spec.ts uses evaluate for an action',
  ]);
  const named = [
    'function readWidth(element) { return { width: element.scrollWidth }; }',
    "await page.getByRole('main').evaluate(readWidth);",
    "await page.getByRole('main').evaluate(helpers.missing, 1);",
    '',
  ].join('\n');
  expect(browserTestProblems('tests/browser/layout.spec.ts', named)).toEqual([
    'tests/browser/layout.spec.ts uses evaluate for an action',
  ]);
  const read =
    "await page.getByRole('main').evaluate(readWidth);\nfunction readWidth(element) { return element.clientWidth; }\n";
  expect(browserTestProblems('tests/browser/read.spec.ts', read)).toEqual([]);
  expect(browserTestProblems('tests/unit.test.ts', text)).toEqual([]);
});
