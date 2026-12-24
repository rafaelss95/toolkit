import { expect, test } from 'vitest';
import { hasSiteProblem, LiveProblemKind, problemList } from '#source/live-site';

const pageProblem = { kind: LiveProblemKind.SITE, text: '/ answers 404' } as const;
const projectProblem = { kind: LiveProblemKind.PROJECT, text: 'The price is wrong' } as const;

test('the list says what is wrong, one problem in each line', () => {
  expect(problemList([pageProblem, projectProblem])).toBe('- / answers 404\n- The price is wrong');
});

test('a problem of the project or a slow deploy is not a broken site', () => {
  expect(hasSiteProblem([projectProblem])).toBe(false);
  expect(hasSiteProblem([projectProblem, pageProblem])).toBe(true);
});
