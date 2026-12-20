import { expect, test } from 'vitest';
import type { LiveSiteSettings } from '#source/configuration';
import { lastingProblems, problemsNow } from '#source/live-request';
import { LiveProblemKind } from '#source/live-site';
import { fixtureSite } from '#tests/pages/fixture-site';
import { writeTree } from '#tests/temporary-files';

const quickPatience = { pauseInSeconds: 0 } as const;

async function settingsWith(changes: Partial<LiveSiteSettings>): Promise<LiveSiteSettings> {
  return {
    address: await fixtureSite({ '/': { body: 'Ripe grapes', type: 'text/html' } }),
    deployCheck: null,
    pages: [{ path: '/', texts: ['grapes'] }],
    script: null,
    ...changes,
  };
}

test('a site that answers with its texts has no problem', async () => {
  const settings = await settingsWith({});
  await expect(problemsNow(writeTree({}), settings)).resolves.toEqual([]);
  await expect(lastingProblems(writeTree({}), settings, quickPatience)).resolves.toEqual([]);
});

test('a problem that stays after three tries counts', async () => {
  const settings = await settingsWith({ pages: [{ path: '/menu/', texts: [] }] });
  await expect(lastingProblems(writeTree({}), settings, quickPatience)).resolves.toEqual([
    { kind: LiveProblemKind.SITE, text: '/menu/ answers 404' },
  ]);
});

test('a site that does not answer is a problem', async () => {
  const settings = await settingsWith({ address: 'http://127.0.0.1:9/' });
  await expect(problemsNow(writeTree({}), settings)).resolves.toEqual([
    { kind: LiveProblemKind.SITE, text: '/ answers 0' },
  ]);
});

test('each line that the script of the project prints is a problem', async () => {
  const root = writeTree({
    'package.json': JSON.stringify({
      scripts: {
        'check:price': 'echo "The price is wrong" && exit 1',
        'check:quiet': 'exit 1',
        'check:right': 'echo "All right"',
      },
    }),
  });
  await expect(problemsNow(root, await settingsWith({ script: 'check:price' }))).resolves.toEqual([
    { kind: LiveProblemKind.PROJECT, text: 'The price is wrong' },
  ]);
  await expect(problemsNow(root, await settingsWith({ script: 'check:quiet' }))).resolves.toEqual([
    { kind: LiveProblemKind.PROJECT, text: 'check:quiet failed' },
  ]);
  await expect(problemsNow(root, await settingsWith({ script: 'check:right' }))).resolves.toEqual(
    [],
  );
});
