import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { callsOf, fakeProgramPaths, useFakePrograms } from '#tests/fake-programs';
import { commitAll, git, gitAuthor, startRepositoryWithOrigin } from '#tests/git-repository';
import { fixtureSite } from '#tests/pages/fixture-site';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');

function siteThatBreaksAfter(answerCount: number): Promise<string> {
  let answeredCount = 0;
  return fixtureSite({
    get '/'() {
      answeredCount += 1;
      const isWorking = answeredCount <= answerCount;
      return { body: isWorking ? 'Ripe grapes' : 'Error', type: 'text/html' };
    },
  });
}

function mergedRepository(address: string): string {
  const liveSite = { address, deployCheck: 'Deploy', pages: [{ path: '/', texts: ['grapes'] }] };
  const root = writeTree({
    '.gitignore': `${fakeProgramPaths.join('\n')}\ndeployed\n`,
    'page.txt': 'works\n',
    'toolkit.config.json': JSON.stringify({ liveSite }),
  });
  startRepositoryWithOrigin(root, writeTree({}));
  writeFileSync(join(root, 'page.txt'), 'broken\n');
  commitAll(root, 'feat: a new page');
  git(root, ['push', '--quiet', 'origin', 'main']);
  useFakePrograms(root, {
    gh: [
      'if [ "$1" = api ] && [ -e deployed ]; then echo completed; fi',
      'if [ "$1" = api ]; then touch deployed; fi',
    ],
    sleep: [],
  });
  return root;
}

async function reportedOutput(root: string): Promise<string> {
  const environment = { ...process.env, ...gitAuthor, GITHUB_EVENT_NAME: 'push' };
  const run = spawn(process.execPath, [CLI_PATH, 'live-site', '--report'], {
    cwd: root,
    env: environment,
  });
  const chunks: Buffer[] = [];
  run.stdout.on('data', (chunk: Buffer) => {
    chunks.push(chunk);
  });
  const closing: ReadonlyArray<unknown> = await once(run, 'close');
  const [exitCode] = closing;
  return `${exitCode === 0 ? 'passes' : 'fails'} ${Buffer.concat(chunks).toString()}`;
}

test('a merge that breaks a page that worked opens an issue and its undo', async () => {
  const root = mergedRepository(await siteThatBreaksAfter(1));
  const output = await reportedOutput(root);
  expect(output).toMatch(/^fails /u);
  expect(output).toContain('/ does not contain grapes');
  expect(callsOf(root)).toContain('--title=The live site needs attention');
  expect(callsOf(root)).toContain('--title=revert: feat: a new page');
  expect(readFileSync(join(root, 'page.txt'), 'utf8')).toBe('works\n');
});

test('a page that was already broken before the deploy opens no undo', async () => {
  const root = mergedRepository(await siteThatBreaksAfter(0));
  await expect(reportedOutput(root)).resolves.toMatch(/^fails /u);
  expect(callsOf(root)).toContain('issue create');
  expect(callsOf(root)).not.toContain('pr create');
});

test('a page that keeps working after the deploy passes', async () => {
  const root = mergedRepository(await siteThatBreaksAfter(Number.POSITIVE_INFINITY));
  await expect(reportedOutput(root)).resolves.toMatch(/^passes /u);
  expect(callsOf(root)).not.toContain('create');
});
