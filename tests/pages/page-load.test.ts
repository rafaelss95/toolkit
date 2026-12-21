import { expect, test } from 'vitest';
import type { PageSettings } from '#source/configuration';
import { budgetProblems, pageLoadProblems } from '#source/pages/page-load';
import { emptyPage, FIXTURE_ADDRESS, fixtureDocument } from '#tests/pages/fixture-page';

const IMAGE_KILOBYTE_COUNT = 12.2;
const TOTAL_KILOBYTE_COUNT = 19;
const settings: PageSettings = {
  kilobyteBudgets: { image: 10, total: 20 },
  maximumRequestCount: 3,
  name: null,
  outsideOrigins: ['https://allowed.example'],
  path: '/',
};
const load = {
  kilobyteCounts: new Map([
    ['image', IMAGE_KILOBYTE_COUNT],
    ['total', TOTAL_KILOBYTE_COUNT],
  ]),
  outsideOrigins: ['https://allowed.example', 'https://other.example'],
  requestCount: 4,
};

test('a first load over its budget says by how much', () => {
  expect(budgetProblems(load, settings)).toEqual([
    'asks https://other.example for a file, name it in outsideOrigins of toolkit.config.json',
    'makes 4 requests in the first load, more than 3',
    'takes 13 kilobytes of image in the first load, more than 10',
  ]);
});

test('a page without a budget reads the numbers to write in the configuration', () => {
  expect(
    budgetProblems(
      { ...load, outsideOrigins: [] },
      { ...settings, kilobyteBudgets: null, maximumRequestCount: null },
    ),
  ).toEqual([
    'has no budget in toolkit.config.json, set maximumRequestCount and kilobyteBudgets. The first load makes 4 requests and takes these kilobytes: image 13, total 19',
  ]);
});

test('an error of the page is found, and a blocked outside file is not an error', async () => {
  const page = await emptyPage({ isPolicyOn: true });
  const body =
    '<main></main><script>console.error("Sour grapes");</script><script>throw new Error("No grapes");</script><script src="https://other.example/grapes.js"></script>';
  await page.route(FIXTURE_ADDRESS, (route) =>
    route.fulfill({ body: fixtureDocument('', body), contentType: 'text/html' }),
  );
  await expect(pageLoadProblems(page, FIXTURE_ADDRESS, settings)).resolves.toEqual([
    'writes an error in the console: Sour grapes',
    'throws in the page: No grapes',
    'asks https://other.example for a file, name it in outsideOrigins of toolkit.config.json',
  ]);
});
