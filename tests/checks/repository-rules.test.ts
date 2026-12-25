import { expect, test } from 'vitest';
import { repositoryProblems } from '#source/checks/repository-rules';

const MAXIMUM_LINE_COUNT = 1000;
const packageFile = {
  filePath: '/shop/package.json',
  text: '{ "devDependencies": { "vitest": "5.1.2" } }',
};

test('a project with dependencies commits its lockfile', () => {
  expect(repositoryProblems('/shop', [packageFile])).toStrictEqual([
    '/shop/package.json has dependencies and no lockfile, commit it',
  ]);
  const lockFile = { filePath: '/shop/pnpm-lock.yaml', text: '' };
  expect(repositoryProblems('/shop', [packageFile, lockFile])).toStrictEqual([]);
  expect(
    repositoryProblems('/shop', [{ ...packageFile, text: '{ "dependencies": {} }' }]),
  ).toStrictEqual([]);
  expect(repositoryProblems('/shop', [{ ...packageFile, text: '{ "name": ' }])).toStrictEqual([]);
  expect(repositoryProblems('/shop', [])).toStrictEqual([]);
});

test('a project with the toolkit writes its commit hooks at the install', () => {
  const lockFile = { filePath: '/shop/pnpm-lock.yaml', text: '' };
  const problemsOf = (scripts: Readonly<Record<string, string>>): ReadonlyArray<string> => {
    const text = JSON.stringify({ devDependencies: { '@rafaelss95/toolkit': '1.0.0' }, scripts });
    return repositoryProblems('/shop', [{ filePath: '/shop/package.json', text }, lockFile]);
  };
  const problem =
    '/shop/package.json installs no commit hook, so a commit that fails the check reaches CI, add the script "prepare": "toolkit hooks"';
  expect(problemsOf({ check: 'toolkit check' })).toStrictEqual([problem]);
  expect(problemsOf({ prepare: 'astro sync' })).toStrictEqual([problem]);
  expect(problemsOf({ prepare: 'toolkit hooks' })).toStrictEqual([]);
  expect(problemsOf({ prepare: 'astro sync && toolkit hooks' })).toStrictEqual([]);
  expect(problemsOf({ prepare: 'husky' })).toStrictEqual([problem]);
  expect(repositoryProblems('/shop', [packageFile, lockFile])).toStrictEqual([]);
});

test('a style sheet or a doc stays within 1000 lines', () => {
  const longText = 'line\n'.repeat(MAXIMUM_LINE_COUNT + 1);
  const files = [
    { filePath: '/shop/docs/long.md', text: longText },
    { filePath: '/shop/docs/short.md', text: 'line\n'.repeat(MAXIMUM_LINE_COUNT) },
    { filePath: '/shop/source/drawing.ts', text: longText },
    { filePath: '/shop/src/styles/long.css', text: longText },
  ];
  expect(repositoryProblems('/shop', files)).toStrictEqual([
    '/shop/docs/long.md has 1001 lines, split it into files of at most 1000',
    '/shop/src/styles/long.css has 1001 lines, split it into files of at most 1000',
  ]);
});
