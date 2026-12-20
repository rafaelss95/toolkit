import { expect, test } from 'vitest';
import { isConventionalCommitSubject } from '#source/checks/commit-type';

test('a conventional subject is accepted', () => {
  expect(isConventionalCommitSubject('feat: add the sand globe')).toBe(true);
  expect(isConventionalCommitSubject('fix(header)!: keep the menu on one row')).toBe(true);
  expect(isConventionalCommitSubject('ci: run checks')).toBe(true);
});

test('a subject without an allowed type is rejected', () => {
  expect(isConventionalCommitSubject('chore: tidy')).toBe(false);
  expect(isConventionalCommitSubject('feat:missing space')).toBe(false);
  expect(isConventionalCommitSubject('Add the sand globe')).toBe(false);
});
