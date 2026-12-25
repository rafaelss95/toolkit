import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import ProjectReporter from '#source/project-reporter';
import { testProjects } from '#source/test-projects';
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
const DEPENDENCY_CONFIGURATION = [
  "import { defineConfig } from '@playwright/test';",
  '',
  'export default defineConfig({',
  '  projects: [',
  "    { dependencies: ['setup'], name: 'desktop' },",
  "    { name: 'setup', testMatch: 'setup.ts' },",
  '  ],',
  '});',
  '',
].join('\n');
const GRAPES_TEST = "import { test } from '@playwright/test';\n\ntest('grapes', () => {});\n";

function project(files: Readonly<Record<string, string>>): string {
  const root = writeTree({
    'package.json': '{ "type": "module" }\n',
    'playwright.config.ts': CONFIGURATION,
    ...files,
  });
  symlinkSync(join(repositoryRoot(), 'node_modules'), join(root, 'node_modules'));
  return root;
}

test('a run tells the projects of its tests, and none when it has no test', () => {
  const root = project({ 'grapes.spec.ts': GRAPES_TEST });
  const projects = [
    ['--project=desktop', '--project=iphone', '--repeat-each=3'],
    ['--project=desktop', '--repeat-each=3', '--shard=2/2'],
    ['plums'],
  ].map((testArguments) => testProjects(root, testArguments));
  expect(projects).toStrictEqual([
    [
      { browserName: 'chromium', name: 'desktop', testCount: 3 },
      { browserName: 'webkit', name: 'iphone', testCount: 3 },
    ],
    [{ browserName: 'chromium', name: 'desktop', testCount: 1 }],
    [],
  ]);
});

test('a project that another one waits for is in the list only when it runs too', () => {
  const root = project({
    'grapes.spec.ts': GRAPES_TEST,
    'playwright.config.ts': DEPENDENCY_CONFIGURATION,
    'setup.ts': GRAPES_TEST,
  });
  const names = [['--project=desktop'], ['--project=desktop', '--no-deps']].map((testArguments) =>
    testProjects(root, testArguments).map(({ name }) => name),
  );
  expect(names).toStrictEqual([['desktop', 'setup'], ['desktop']]);
});

test('a test file that does not load tells the reason', () => {
  const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  new ProjectReporter().onError({ message: 'grapes is not defined' });
  expect(write).toHaveBeenCalledWith('grapes is not defined\n');
});
