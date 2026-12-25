import { expect, test } from 'vitest';
import { isAddressAnswering, previewArguments } from '#source/preview-server';

const QUICK_ATTEMPT_COUNT = 2;
const QUICK_DELAY_IN_MILLISECONDS = 10;
const CLOSED_PORT_NUMBER = 9;

test('an address that answers is ready', async () => {
  const isReady = await isAddressAnswering(
    'data:text/plain,ok',
    QUICK_ATTEMPT_COUNT,
    QUICK_DELAY_IN_MILLISECONDS,
  );
  expect(isReady).toBe(true);
});

test('an address that never answers is not ready', async () => {
  const isReady = await isAddressAnswering(
    `http://localhost:${String(CLOSED_PORT_NUMBER)}/`,
    QUICK_ATTEMPT_COUNT,
    QUICK_DELAY_IN_MILLISECONDS,
  );
  expect(isReady).toBe(false);
});

test('an Astro project and a Vite project open their own preview', () => {
  const ownArguments: ReadonlyArray<string> = [];
  expect(previewArguments(CLOSED_PORT_NUMBER, { hasAstro: true, ownArguments })).toStrictEqual([
    'node_modules/astro/bin/astro.mjs',
    'preview',
    '--ignore-lock',
    '--port',
    '9',
  ]);
  expect(previewArguments(CLOSED_PORT_NUMBER, { hasAstro: false, ownArguments })).toStrictEqual([
    'node_modules/vite/bin/vite.js',
    'preview',
    '--port',
    '9',
    '--strictPort',
  ]);
});

test('a project with a server of its own opens its pages with it', () => {
  const ownArguments = ['--import', 'tsx', 'tests/screens/server.ts'];
  expect(previewArguments(CLOSED_PORT_NUMBER, { hasAstro: false, ownArguments })).toStrictEqual([
    ...ownArguments,
    '--port',
    '9',
  ]);
});
