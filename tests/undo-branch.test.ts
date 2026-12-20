import { expect, test } from 'vitest';
import { undoBranchName } from '#source/undo-branch';

test('the branch of an undo names the commit it undoes', () => {
  expect(undoBranchName('f00dcafe')).toBe('revert/f00dcafe');
});
