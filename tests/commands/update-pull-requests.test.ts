import { expect, test } from 'vitest';
import { callsOf, useFakePrograms } from '#tests/fake-programs';
import { writeTree } from '#tests/temporary-files';
import { runToolkit } from '#tests/toolkit-command';

const pullRequests = [
  { headRefName: 'fix/menu', isCrossRepository: false, isDraft: false, mergeable: 'CONFLICTING' },
  { headRefName: 'feat/pears', isCrossRepository: false, isDraft: false, mergeable: 'MERGEABLE' },
] as const;

test('the update starts only on a pull request that conflicts with main', () => {
  const root = writeTree({ 'answer.json': JSON.stringify(pullRequests) });
  useFakePrograms(root, { gh: ['if [ "$2" = list ]; then cat answer.json; fi'] });
  const { status, stdout } = runToolkit(root, ['update-pull-requests'], {
    GITHUB_REPOSITORY: 'owner/shop',
  });
  expect(status).toBe(0);
  expect(stdout).toBe('fix/menu conflicts with main\n');
  expect(callsOf(root).split('\n')).toStrictEqual([
    'gh pr list --base=main --json=headRefName,isCrossRepository,isDraft,mergeable --limit=100 --repo=owner/shop',
    'gh workflow run update-branch.yml --raw-field=branch=fix/menu --ref=main --repo=owner/shop',
    '',
  ]);
});
