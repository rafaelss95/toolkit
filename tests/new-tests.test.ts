import { expect, test, vi } from 'vitest';
import { MissingBranchError } from '#source/errors/missing-branch-error';
import { newTestOptions } from '#source/new-tests';
import { git, startRepositoryWithOrigin } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

function repository(): string {
  const root = writeTree({ 'notes.txt': 'one\n' });
  startRepositoryWithOrigin(root, writeTree({}));
  git(root, ['push', '--quiet', 'origin', 'main', 'main:orchard']);
  return root;
}

test('the new tests compare with the branch the pull request goes to', () => {
  const root = repository();
  vi.stubEnv('GITHUB_BASE_REF', '');
  expect(newTestOptions(root)).toStrictEqual(['--repeat-each=3', '--only-changed=origin/main']);
  vi.stubEnv('GITHUB_BASE_REF', 'orchard');
  expect(newTestOptions(root)).toStrictEqual(['--repeat-each=3', '--only-changed=origin/orchard']);
});

test('a branch that origin does not have stops the new tests', () => {
  vi.stubEnv('GITHUB_BASE_REF', 'vineyard');
  expect(() => newTestOptions(repository())).toThrow(MissingBranchError);
});
