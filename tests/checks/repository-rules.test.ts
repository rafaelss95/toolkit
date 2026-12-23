import { expect, test } from 'vitest';
import { repositoryProblems } from '#source/checks/repository-rules';

const MAXIMUM_LINE_COUNT = 1000;
const packageFile = {
  filePath: '/shop/package.json',
  text: '{ "devDependencies": { "vitest": "5.1.2" } }',
};

test('a project with dependencies commits its lockfile', () => {
  expect(repositoryProblems('/shop', [packageFile])).toEqual([
    '/shop/package.json has dependencies and no lockfile, commit it',
  ]);
  const lockFile = { filePath: '/shop/pnpm-lock.yaml', text: '' };
  expect(repositoryProblems('/shop', [packageFile, lockFile])).toEqual([]);
  expect(repositoryProblems('/shop', [{ ...packageFile, text: '{ "dependencies": {} }' }])).toEqual(
    [],
  );
  expect(repositoryProblems('/shop', [{ ...packageFile, text: '{ "name": ' }])).toEqual([]);
  expect(repositoryProblems('/shop', [])).toEqual([]);
});

test('a style sheet or a doc stays within 1000 lines', () => {
  const longText = 'line\n'.repeat(MAXIMUM_LINE_COUNT + 1);
  const files = [
    { filePath: '/shop/docs/long.md', text: longText },
    { filePath: '/shop/docs/short.md', text: 'line\n'.repeat(MAXIMUM_LINE_COUNT) },
    { filePath: '/shop/source/drawing.ts', text: longText },
    { filePath: '/shop/src/styles/long.css', text: longText },
  ];
  expect(repositoryProblems('/shop', files)).toEqual([
    '/shop/docs/long.md has 1001 lines, split it into files of at most 1000',
    '/shop/src/styles/long.css has 1001 lines, split it into files of at most 1000',
  ]);
});
