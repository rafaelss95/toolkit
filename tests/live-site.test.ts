import { expect, test } from 'vitest';
import type { LiveSiteSettings } from '#source/configuration';
import {
  hasSiteProblem,
  LiveProblemKind,
  liveProblems,
  pageProblems,
  problemList,
} from '#source/live-site';

const MISSING_STATUS_NUMBER = 404;
const settings: LiveSiteSettings = {
  address: 'https://shop.example',
  deployCheck: null,
  pages: [
    { path: '/', texts: ['buy-button', 'mailto:'] },
    { path: '/privacy/', texts: [] },
  ],
  script: null,
};

test('a page of the site answers with what it needs', () => {
  const page = { path: '/', texts: ['buy-button', 'mailto:'] };
  const complete = { status: 200, text: 'buy-button mailto:' };
  expect(pageProblems(page, complete)).toEqual([]);
  expect(pageProblems(page, { ...complete, text: 'mailto:' })).toEqual([
    { kind: LiveProblemKind.SITE, text: '/ does not contain buy-button' },
  ]);
  expect(pageProblems(page, { status: MISSING_STATUS_NUMBER, text: '' })).toEqual([
    { kind: LiveProblemKind.SITE, text: '/ answers 404' },
  ]);
});

test('every page is opened, and the list says what is wrong', async () => {
  const addresses: string[] = [];
  const problems = await liveProblems(settings, (address) => {
    addresses.push(address);
    return Promise.resolve({ status: MISSING_STATUS_NUMBER, text: '' });
  });
  expect(addresses).toEqual(['https://shop.example/', 'https://shop.example/privacy/']);
  expect(problemList(problems)).toBe('- / answers 404\n- /privacy/ answers 404');
});

test('a problem of the project or a slow deploy is not a broken site', () => {
  const projectProblem = { kind: LiveProblemKind.PROJECT, text: 'The price is wrong' };
  expect(hasSiteProblem([projectProblem])).toBe(false);
  expect(
    hasSiteProblem([projectProblem, { kind: LiveProblemKind.SITE, text: '/ answers 404' }]),
  ).toBe(true);
});
