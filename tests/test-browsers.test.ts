import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import BrowserReporter from '#source/browser-reporter';
import { browsersOfTests } from '#source/test-browsers';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const CONFIGURATION = [
  "import { defineConfig, devices } from '@playwright/test';",
  '',
  'export default defineConfig({',
  '  projects: [',
  "    { name: 'desktop' },",
  "    { name: 'firefox', use: { browserName: 'firefox' } },",
  "    { name: 'iphone', use: { ...devices['iPhone 15'] } },",
  '  ],',
  '});',
  '',
].join('\n');
const GRAPES_TEST = "import { test } from '@playwright/test';\n\ntest('grapes', () => {});\n";

function project(files: Readonly<Record<string, string>>): string {
  const root = writeTree({
    ...files,
    'package.json': '{ "type": "module" }\n',
    'playwright.config.ts': CONFIGURATION,
  });
  symlinkSync(join(repositoryRoot(), 'node_modules'), join(root, 'node_modules'));
  return root;
}

test('a run of repeated tests has a browser in each part that repeats one', () => {
  const root = project({ 'grapes.spec.ts': GRAPES_TEST });
  const parts = ['--shard=1/2', '--shard=2/2'].map((shard) =>
    browsersOfTests(root, [shard, '--project=desktop', '--repeat-each=3']),
  );
  expect(parts).toEqual([['chromium'], ['chromium']]);
});

test('a test file that does not load tells the reason', () => {
  const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  new BrowserReporter().onError({ message: 'grapes is not defined' });
  expect(write).toHaveBeenCalledWith('grapes is not defined\n');
});

test('a run tells the browsers of its tests, and none when it has no test', () => {
  const root = project({ 'grapes.spec.ts': GRAPES_TEST });
  const browsers = [['--project=desktop'], ['--project=iphone'], ['--shard=1/3'], ['plums']].map(
    (testArguments) => browsersOfTests(root, testArguments),
  );
  expect(browsers).toEqual([['chromium'], ['webkit'], ['chromium'], []]);
});
