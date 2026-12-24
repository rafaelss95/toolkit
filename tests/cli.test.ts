import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { ASTRO_PATH } from '#source/preview-server';
import { git, startRepository } from '#tests/git-repository';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const BLOCKED_NETWORK = "globalThis.fetch = () => Promise.reject(new Error('no network'));\n";
const BROKEN_MODULE = "throw new Error('loaded the module of the project');\n";
const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');
const FAKE_ASTRO = [
  "import { writeFileSync } from 'node:fs';",
  "const isSync = process.argv.includes('sync');",
  "if (isSync) writeFileSync('types.d.ts', 'declare const grape: string;');",
  'process.exitCode = isSync || process.argv.includes("--noSync") ? 0 : 1;',
  '',
].join('\n');
const LINT_PROBLEM_PATTERN = /^(\S+?):(\d+):\d+: .*import\(extensions\)/gmu;
const TYPE_PROBLEM_PATTERN = /^(\S+?)\((\d+),\d+\): error TS5097/gmu;

function problemLines(
  commandArguments: ReadonlyArray<string>,
  files: Readonly<Record<string, string>>,
  pattern: RegExp,
): ReadonlyArray<string> {
  const { stdout } = spawnSync(process.execPath, [CLI_PATH, ...commandArguments], {
    cwd: writeTree({
      'package.json': '{ "imports": { "#source/*": "./source/*" }, "name": "grapes" }\n',
      ...files,
    }),
    encoding: 'utf8',
  });
  return Array.from(
    stdout.matchAll(pattern),
    ([, path = '', line = '']) => `${path}:${line}`,
  ).toSorted();
}

test('a project with the same import names never replaces the modules of the toolkit', () => {
  const root = writeTree({
    'package.json': '{ "name": "grapes" }\n',
    'source/checks/files.ts': BROKEN_MODULE,
    'source/checks/report.ts': BROKEN_MODULE,
    'source/preview-server.ts': BROKEN_MODULE,
    'tsconfig.json': '{ "compilerOptions": { "paths": { "#source/*": ["./source/*"] } } }\n',
  });
  execFileSync('git', ['init', '--quiet'], { cwd: root });
  for (const commandArguments of [['line-endings'], ['format', '--check']]) {
    const { stderr, stdout } = spawnSync(process.execPath, [CLI_PATH, ...commandArguments], {
      cwd: root,
      encoding: 'utf8',
    });
    expect([stderr, stdout].join('')).not.toContain('loaded the module of the project');
  }
});

test('the format check reports a blank line that the formatter removes', () => {
  const root = writeTree({
    'basket.ts': 'export function basket(): number {\n  const count = 1;\n\n  return count;\n}\n',
    'package.json': '{ "name": "grapes" }\n',
  });
  const { status, stdout } = spawnSync(process.execPath, [CLI_PATH, 'format', '--check'], {
    cwd: root,
    encoding: 'utf8',
  });
  expect(status).toBe(1);
  expect(stdout).toContain('basket.ts has a blank line that the formatter removes');
});

test('the commands of the small CI jobs run before any package is installed', () => {
  const root = writeTree({ 'network.js': BLOCKED_NETWORK });
  for (const name of ['bin', 'package.json', 'source']) {
    cpSync(join(repositoryRoot(), name), join(root, name), { recursive: true });
  }
  const messages = [
    'commit-title',
    'merge',
    'pull-request',
    'secrets',
    'time-limit',
    'update-pull-requests',
  ].map(
    (command) =>
      spawnSync(process.execPath, ['--import', './network.js', 'bin/toolkit.js', command], {
        cwd: root,
        encoding: 'utf8',
        env: { PATH: process.env.PATH },
      }).stderr,
  );
  expect(messages).toEqual(['', '', '', expect.stringContaining('Error: no network'), '', '']);
});

test('a command says which package the project has to install', () => {
  const root = writeTree({ 'package.json': '{ "name": "grapes" }\n' });
  const messages = ['browser-tests', 'lighthouse', 'new-tests', 'pages'].map((command) => {
    const { status, stdout } = spawnSync(process.execPath, [CLI_PATH, command], {
      cwd: root,
      encoding: 'utf8',
    });
    return `${String(status)} ${stdout.trim()}`;
  });
  expect(messages).toEqual([
    '1 toolkit browser-tests needs @playwright/test in the project, installed as a development dependency',
    '1 toolkit lighthouse needs @playwright/test and lighthouse in the project, installed as a development dependency',
    '1 toolkit new-tests needs @playwright/test in the project, installed as a development dependency',
    '1 toolkit pages needs @playwright/test in the project, installed as a development dependency',
  ]);
});

test('the new tests are the ones that changed since the branch the pull request goes to', () => {
  const root = writeTree({
    'node_modules/@playwright/test/cli.js': 'console.log(process.argv.slice(2).join(" "));\n',
    'package.json': '{ "name": "grapes" }\n',
  });
  startRepository(root);
  for (const name of ['main', 'orchard']) {
    git(root, ['update-ref', `refs/remotes/origin/${name}`, 'HEAD']);
  }
  const changes = ['', 'orchard'].map((baseBranchName) =>
    spawnSync(process.execPath, [CLI_PATH, 'new-tests'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, GITHUB_BASE_REF: baseBranchName, PLAYWRIGHT_BROWSERS_PATH: '' },
    }).stdout.trim(),
  );
  expect(changes).toEqual([
    'test --pass-with-no-tests --repeat-each=3 --only-changed=origin/main',
    'test --pass-with-no-tests --repeat-each=3 --only-changed=origin/orchard',
  ]);
});

test('a project without scripts passes the lint, and a path that matches nothing does not', () => {
  const root = writeTree({ '.oxlintrc.json': '{}\n', 'package.json': '{ "name": "grapes" }\n' });
  const statuses = [['lint'], ['lint', 'missing.ts']].map(
    (commandArguments) =>
      spawnSync(process.execPath, [CLI_PATH, ...commandArguments], { cwd: root }).status,
  );
  expect(statuses).toEqual([0, 1]);
});

test('the format puts the styles in order, and its check leaves them to the style rules', () => {
  const root = writeTree({
    'package.json': '{\n  "name": "grapes"\n}\n',
    'src/Vine.astro': '<p>Vine</p>\n<style>\n  p {\n    top: 0;\n    color: red;\n  }\n</style>\n',
    'src/vine.css': '.vine {\n  top: 0;\n}\n\n.grape {\n  top: 0;\n}\n',
  });
  const [check, format] = [['format', '--check'], ['format']].map((commandArguments) =>
    spawnSync(process.execPath, [CLI_PATH, ...commandArguments], { cwd: root, encoding: 'utf8' }),
  );
  expect([check?.status, format?.status]).toEqual([0, 0]);
  expect(check?.stdout).not.toContain('styles in order');
  expect(format?.stdout).toContain('src/vine.css has its styles in order now');
  expect(readFileSync(join(root, 'src/vine.css'), 'utf8')).toBe(
    '.grape {\n  top: 0;\n}\n\n.vine {\n  top: 0;\n}\n',
  );
  expect(readFileSync(join(root, 'src/Vine.astro'), 'utf8')).toContain('color: red;\n    top: 0;');
});

test('the lint finds the extension of a TypeScript file in an import, and no other extension', () => {
  const files = {
    '.oxlintrc.json': JSON.stringify({ extends: [join(repositoryRoot(), '.oxlintrc.json')] }),
    'src/Basket.astro': [
      '---',
      "import Grape from '#components/Grape.astro';",
      "import { grape } from '#source/grape.ts';",
      '---',
      '<Grape name={grape} />',
      '<script>',
      "  import '#scripts/basket.ts';",
      "  import '#scripts/grape';",
      '</script>',
      '',
    ].join('\n'),
    'src/basket.ts': [
      "import '#styles/basket.css';",
      "import type { Grape } from '#source/grape.ts';",
      "import { grape } from '#source/grape';",
      "import { vine } from '#source/vine.tsx';",
      "export { stem } from '#source/stem.ts';",
      '',
    ].join('\n'),
  };
  expect(problemLines(['lint', '--format=unix'], files, LINT_PROBLEM_PATTERN)).toEqual([
    'src/Basket.astro:3',
    'src/Basket.astro:7',
    'src/basket.ts:2',
    'src/basket.ts:4',
    'src/basket.ts:5',
  ]);
});

test('the types of Astro are written before anything reads them', () => {
  const root = writeTree({
    'node_modules/@astrojs/check/package.json': '{}\n',
    'node_modules/astro/bin/astro.mjs': FAKE_ASTRO,
    'package.json': '{ "name": "grapes" }\n',
    'source/basket.ts': 'export const BASKET = grape;\n',
    'tsconfig.json': '{ "compilerOptions": { "noEmit": true, "types": [] } }\n',
  });
  const { status, stdout } = spawnSync(process.execPath, [CLI_PATH, 'types'], {
    cwd: root,
    encoding: 'utf8',
  });
  expect(`${String(status)}${stdout}`).toBe('0');
});

test('the compiler finds it in a dynamic import, also over a configuration that allows it', () => {
  const files = {
    'framework.json': '{ "compilerOptions": { "allowImportingTsExtensions": true } }\n',
    'source/basket.ts': [
      "export const grape = import('#source/grape');",
      "export const sameGrape = import('#source/grape.ts');",
      '',
    ].join('\n'),
    'source/grape.ts': 'export const color = 0;\n',
    'tsconfig.json': JSON.stringify({
      compilerOptions: { types: [] },
      extends: ['./framework.json', join(repositoryRoot(), 'configs/tsconfig.json')],
      include: ['source/*.ts'],
    }),
  };
  expect(problemLines(['types'], files, TYPE_PROBLEM_PATTERN)).toEqual(['source/basket.ts:2']);
});

test('the compiler reads the types that Astro generates first', () => {
  const generateTypes =
    "import { writeFileSync } from 'node:fs';\nwriteFileSync('types.txt', 'generated');\n";
  const readTypes =
    "import { existsSync } from 'node:fs';\nprocess.exitCode = existsSync('types.txt') ? 0 : 1;\n";
  const root = writeTree({
    [ASTRO_PATH]: generateTypes,
    'node_modules/@astrojs/check/package.json': '{}\n',
    'node_modules/typescript/bin/tsc': readTypes,
    'node_modules/typescript/package.json': '{ "type": "module" }\n',
    'tsconfig.json': '{}\n',
  });
  const { status } = spawnSync(process.execPath, [CLI_PATH, 'types'], { cwd: root });
  expect(status).toBe(0);
});

test('an unknown command lists the ones that exist', () => {
  const { status, stdout } = spawnSync(process.execPath, [CLI_PATH, 'grapes'], {
    encoding: 'utf8',
  });
  expect(status).toBe(1);
  expect(stdout).toContain('toolkit needs one of these commands: asset-usage, browser-tests');
});
