import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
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

test('a run tells the browsers of its tests, and none when it has no test', () => {
  const root = writeTree({
    'grapes.spec.ts': "import { test } from '@playwright/test';\n\ntest('grapes', () => {});\n",
    'package.json': '{ "type": "module" }\n',
    'playwright.config.ts': CONFIGURATION,
  });
  symlinkSync(join(repositoryRoot(), 'node_modules'), join(root, 'node_modules'));
  const browsers = [['--project=desktop'], ['--project=iphone'], ['--shard=1/3'], ['plums']].map(
    (testArguments) => browsersOfTests(root, testArguments),
  );
  expect(browsers).toEqual([['chromium'], ['webkit'], ['chromium'], []]);
});
