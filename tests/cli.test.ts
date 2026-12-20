import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const BROKEN_MODULE = "throw new Error('loaded the module of the project');\n";
const cliPath = join(repositoryRoot(), 'bin/toolkit.js');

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
    const { stderr, stdout } = spawnSync(process.execPath, [cliPath, ...commandArguments], {
      cwd: root,
      encoding: 'utf8',
    });
    expect([stderr, stdout].join('')).not.toContain('loaded the module of the project');
  }
});

test('a command says which package the project has to install', () => {
  const root = writeTree({ 'package.json': '{ "name": "grapes" }\n' });
  const messages = ['lighthouse', 'new-tests', 'pages'].map((command) => {
    const { status, stdout } = spawnSync(process.execPath, [cliPath, command], {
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

test('an unknown command lists the ones that exist', () => {
  const { status, stdout } = spawnSync(process.execPath, [cliPath, 'grapes'], { encoding: 'utf8' });
  expect(status).toBe(1);
  expect(stdout).toContain('toolkit needs one of these commands: asset-usage, built-assets');
});
