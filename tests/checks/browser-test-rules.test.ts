import { expect, test } from 'vitest';
import { browserTestProblems } from '#source/checks/browser-test-rules';

test('browser tests drive the page like a person', () => {
  const text = [
    "await page.getByRole('button').click({ force: true });",
    "await page.getByRole('button').dispatchEvent(new Event('x'));",
    "await page.locator('.card').click();",
    "await page.getByRole('main').evaluate((element) => element.scrollWidth);",
    "await page.getByRole('main').evaluate((element) => element.click());",
    '',
  ].join('\n');
  expect(browserTestProblems('tests/browser/home.spec.ts', text)).toStrictEqual([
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
  expect(browserTestProblems('tests/browser/layout.spec.ts', named)).toStrictEqual([
    'tests/browser/layout.spec.ts uses evaluate for an action',
  ]);
  const read =
    "await page.getByRole('main').evaluate(readWidth);\nfunction readWidth(element) { return element.clientWidth; }\n";
  expect(browserTestProblems('tests/browser/read.spec.ts', read)).toStrictEqual([]);
  expect(browserTestProblems('tests/unit.test.ts', text)).toStrictEqual([]);
});
