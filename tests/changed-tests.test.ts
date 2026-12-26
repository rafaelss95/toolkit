import { expect, test, vi } from 'vitest';
import { changedTestOptions } from '#source/changed-tests';
import { MissingBranchError } from '#source/errors/missing-branch-error';
import { git, startRepositoryWithOrigin } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

function repository(): string {
  const root = writeTree({ 'notes.txt': 'one\n' });
  startRepositoryWithOrigin(root, writeTree({}));
  git(root, ['push', '--quiet', 'origin', 'main', 'main:orchard']);
  return root;
}

test('the changed tests compare with the branch the pull request goes to', () => {
  const root = repository();
  vi.stubEnv('GITHUB_BASE_REF', '');
  expect(changedTestOptions(root)).toStrictEqual(['--repeat-each=3', '--only-changed=origin/main']);
  vi.stubEnv('GITHUB_BASE_REF', 'orchard');
  expect(changedTestOptions(root)).toStrictEqual([
    '--repeat-each=3',
    '--only-changed=origin/orchard',
  ]);
});

test('a branch that origin does not have stops the changed tests', () => {
  vi.stubEnv('GITHUB_BASE_REF', 'vineyard');
  expect(() => changedTestOptions(repository())).toThrow(MissingBranchError);
});
