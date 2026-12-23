import { expect, test } from 'vitest';
import { isAddressAnswering, previewArguments } from '#source/preview-server';

const quickAttemptCount = 2;
const quickDelayInMilliseconds = 10;
const closedPortNumber = 9;

test('an address that answers is ready', async () => {
  const isReady = await isAddressAnswering(
    'data:text/plain,ok',
    quickAttemptCount,
    quickDelayInMilliseconds,
  );
  expect(isReady).toBe(true);
});

test('an address that never answers is not ready', async () => {
  const isReady = await isAddressAnswering(
    `http://localhost:${String(closedPortNumber)}/`,
    quickAttemptCount,
    quickDelayInMilliseconds,
  );
  expect(isReady).toBe(false);
});

test('an Astro project and a Vite project open their own preview', () => {
  expect(previewArguments(closedPortNumber, true)).toEqual([
    'node_modules/astro/bin/astro.mjs',
    'preview',
    '--ignore-lock',
    '--port',
    '9',
  ]);
  expect(previewArguments(closedPortNumber, false)).toEqual([
    'node_modules/vite/bin/vite.js',
    'preview',
    '--port',
    '9',
    '--strictPort',
  ]);
});
