import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { startRepository } from '#tests/git-repository';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');
const PLAYWRIGHT_CALL_PATTERN = /^test .*$/gmu;
const PLAYWRIGHT_CONFIGURATION = `export default {
  projects: [
    { name: 'desktop' },
    { name: 'iphone', use: { browserName: 'webkit' } },
    { name: 'phone' },
  ],
};
`;

function browserTests(root: string, parameters: ReadonlyArray<string>): BrowserTestRun {
  const { status, stdout } = spawnSync(
    process.execPath,
    [CLI_PATH, 'browser-tests', ...parameters],
    {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, CI: '', PLAYWRIGHT_BROWSERS_PATH: join(root, 'browsers') },
    },
  );
  return { calls: stdout.match(PLAYWRIGHT_CALL_PATTERN) ?? [], output: stdout, status };
}

function shop(playwright = 'console.log(process.argv.slice(2).join(" "));\n'): string {
  const root = writeTree({
    '.gitignore': 'browsers\nnode_modules\n',
    'browsers/chromium-1200/program': '',
    'node_modules/@playwright/test/cli.js': playwright,
    'package.json': '{ "name": "grapes", "scripts": { "build": "echo built" } }\n',
    'playwright.config.ts': PLAYWRIGHT_CONFIGURATION,
    'tests/browser/grape.spec.ts': '',
    'tests/browser/home.spec.ts': '',
  });
  startRepository(root);
  return root;
}

test('a run opens the engines that are installed and says which one only CI has', () => {
  const { calls, output, status } = browserTests(shop(), []);
  expect(status).toBe(0);
  expect(calls).toEqual([
    'test --max-failures=10 --reporter=dot --project=desktop --project=phone',
  ]);
  expect(output).toContain('webkit is not installed, so only CI runs the iphone tests');
});

test('a file that passed runs again only after a change or when asked', () => {
  const root = shop();
  expect(browserTests(root, ['home']).calls).toHaveLength(1);
  expect(browserTests(root, ['home']).calls).toEqual([]);
  expect(browserTests(root, ['home', '--again']).calls).toHaveLength(1);
  const [rest = ''] = browserTests(root, []).calls;
  expect(rest).toContain('grape');
  expect(rest).not.toContain('home');
  writeFileSync(join(root, 'tests/browser/grape.spec.ts'), '// changed\n');
  expect(browserTests(root, ['home']).calls).toHaveLength(1);
});

test('an engine installed later runs the files that passed without it', () => {
  const root = shop();
  expect(browserTests(root, ['home']).calls).toHaveLength(1);
  mkdirSync(join(root, 'browsers/webkit-2300'));
  const { calls } = browserTests(root, ['home']);
  expect(calls).toEqual([
    String.raw`test /tests/browser/home\.spec\.ts$ --max-failures=10 --reporter=dot`,
  ]);
});

test('a machine without any engine of the project says so and runs nothing', () => {
  const root = shop();
  rmSync(join(root, 'browsers/chromium-1200'), { recursive: true });
  const { calls, output, status } = browserTests(root, []);
  expect([calls, status]).toEqual([[], 1]);
  expect(output).toContain('no engine of the browser tests is installed');
});

test('a run that failed or that was narrowed by an option never counts as passed', () => {
  const failingRoot = shop('console.log("test failed");\nprocess.exitCode = 1;\n');
  expect(browserTests(failingRoot, ['home']).status).toBe(1);
  expect(browserTests(failingRoot, ['home']).calls).toHaveLength(1);
  const root = shop();
  expect(browserTests(root, ['home', '-g', 'grape']).calls).toHaveLength(1);
  expect(browserTests(root, ['home']).calls).toHaveLength(1);
});

test('a name without a file and a build that fails stop before the tests', () => {
  const root = shop();
  const unknown = browserTests(root, ['vine']);
  expect([unknown.status, unknown.calls]).toEqual([1, []]);
  writeFileSync(
    join(root, 'package.json'),
    '{ "name": "grapes", "scripts": { "build": "echo The build broke && exit 1" } }\n',
  );
  const broken = browserTests(root, []);
  expect([broken.status, broken.calls]).toEqual([1, []]);
  expect(broken.output).toContain('The build broke');
});

type BrowserTestRun = { calls: ReadonlyArray<string>; output: string; status: number | null };
