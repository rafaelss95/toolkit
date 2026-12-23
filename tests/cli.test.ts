import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { ASTRO_PATH } from '#source/preview-server';
import { git, startRepository } from '#tests/git-repository';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const BROKEN_MODULE = "throw new Error('loaded the module of the project');\n";
const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');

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

test('a command says which package the project has to install', () => {
  const root = writeTree({ 'package.json': '{ "name": "grapes" }\n' });
  const messages = ['lighthouse', 'new-tests', 'pages'].map((command) => {
    const { status, stdout } = spawnSync(process.execPath, [CLI_PATH, command], {
      cwd: root,
      encoding: 'utf8',
    });
    return `${String(status)} ${stdout.trim()}`;
  });
  expect(messages).toEqual([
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
      env: { ...process.env, GITHUB_BASE_REF: baseBranchName },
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
  expect(stdout).toContain('toolkit needs one of these commands: asset-usage, built-assets');
});
