import { expect, test } from 'vitest';
import { commitMessageProblems } from '#source/checks/commit-message';
import { commitTypeTokens } from '#source/checks/commit-type';

test('the commit message check reads the first line', () => {
  expect(commitMessageProblems('docs: explain the checks\n\nBody text')).toEqual([]);
  expect(commitMessageProblems('wip\n')).toEqual([
    'Commit subject must be a Conventional Commit.',
    `Allowed types: ${commitTypeTokens().join(', ')}`,
    'Got: wip',
  ]);
});
