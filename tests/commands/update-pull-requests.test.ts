import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { callsOf, useFakePrograms } from '#tests/fake-programs';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');
const pullRequests = [
  { headRefName: 'fix/menu', isCrossRepository: false, isDraft: false, mergeable: 'CONFLICTING' },
  { headRefName: 'feat/pears', isCrossRepository: false, isDraft: false, mergeable: 'MERGEABLE' },
] as const;

test('the update starts only on a pull request that conflicts with main', () => {
  const root = writeTree({ 'answer.json': JSON.stringify(pullRequests) });
  useFakePrograms(root, { gh: ['if [ "$2" = list ]; then cat answer.json; fi'] });
  const { status, stdout } = spawnSync(process.execPath, [CLI_PATH, 'update-pull-requests'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, GITHUB_REPOSITORY: 'owner/shop' },
  });
  expect(status).toBe(0);
  expect(stdout).toBe('fix/menu conflicts with main\n');
  expect(callsOf(root).split('\n')).toEqual([
    'gh pr list --base=main --json=headRefName,isCrossRepository,isDraft,mergeable --limit=100 --repo=owner/shop',
    'gh workflow run update-branch.yml --raw-field=branch=fix/menu --ref=main --repo=owner/shop',
    '',
  ]);
});
