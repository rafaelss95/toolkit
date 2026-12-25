import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { newPage } from '#source/pages/page-browser';
import { loadedPage, problemsOf, problemsOnPage } from '#source/pages/page-check';
import { fixtureBrowser } from '#tests/pages/fixture-page';

const ADDRESS = 'http://localhost/game/hidden/';

function grapeProblems(
  check: (page: Page) => Promise<ReadonlyArray<string>>,
): Promise<ReadonlyArray<string>> {
  return problemsOnPage({ check, name: 'grapeProblems', open: () => newPage(fixtureBrowser()) });
}

test('a check gives its problems and closes its page', async () => {
  const pages: Page[] = [];
  const problems = await grapeProblems((page) => {
    pages.push(page);
    return Promise.resolve(['has no grapes']);
  });
  expect(problems).toStrictEqual(['has no grapes']);
  expect(pages.map((page) => page.isClosed())).toStrictEqual([true]);
});

test('a check that throws becomes a problem with its name and closes its page', async () => {
  const pages: Page[] = [];
  const problems = await grapeProblems((page) => {
    pages.push(page);
    return page.evaluate(() => {
      throw new TypeError('The vine is gone.');
    });
  });
  expect(problems).toStrictEqual([
    'stops the check grapeProblems before its end: page.evaluate: TypeError: The vine is gone',
  ]);
  expect(pages.map((page) => page.isClosed())).toStrictEqual([true]);
});

test('a page that does not open closes and becomes a problem that keeps its address out', async () => {
  const pages: Page[] = [];
  const problems = await problemsOnPage({
    check: () => Promise.resolve([]),
    name: 'grapeProblems',
    open: async () => {
      const page = await newPage(fixtureBrowser());
      pages.push(page);
      return loadedPage(page, ADDRESS);
    },
  });
  expect(problems).toHaveLength(1);
  expect(problems.join('')).toMatch(
    /^stops the check grapeProblems before its end: page\.goto: net::\w+ at the page$/u,
  );
  expect(pages.map((page) => page.isClosed())).toStrictEqual([true]);
});

test('a check without a page keeps the other checks going too', async () => {
  const problems = await problemsOf('vineProblems', () => {
    throw new RangeError('No vines.');
  });
  expect(problems).toStrictEqual([
    'stops the check vineProblems before its end: RangeError: No vines',
  ]);
});
