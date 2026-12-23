import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { startRepository } from '#tests/git-repository';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');
const environment = { ...process.env, GENERATED_BASE_REF: 'HEAD' } as const;

function generated(root: string, options: ReadonlyArray<string> = []): string {
  const { status, stdout } = spawnSync(process.execPath, [CLI_PATH, 'generated', ...options], {
    cwd: root,
    encoding: 'utf8',
    env: environment,
  });
  return `${String(status)} ${stdout.trim().split('\n').at(-1) ?? ''}`;
}

function repository(): string {
  const root = writeTree({
    'art/grapes.txt': 'grapes',
    'art/pears.txt': 'pears',
    'package.json': JSON.stringify({
      scripts: { 'book:build': 'cat menu.txt > book.txt', 'menu:build': 'cat art/* > menu.txt' },
    }),
    'toolkit.config.json': JSON.stringify({
      generatedFiles: [
        { files: ['menu.txt'], inputs: ['art/'], script: 'menu:build' },
        { files: ['book.txt'], inputs: ['menu.txt'], script: 'book:build' },
      ],
    }),
  });
  writeFileSync(join(root, 'menu.txt'), 'grapespears');
  writeFileSync(join(root, 'book.txt'), 'grapespears');
  startRepository(root);
  return root;
}

test('a file is made again only when what it reads changes, and so are the ones after it', () => {
  const root = repository();
  expect(generated(root)).toBe('0 the generated files are up to date');
  writeFileSync(join(root, 'art/grapes.txt'), 'plums');
  expect(generated(root, ['--check'])).toBe(
    '1 menu.txt changes when menu:build runs again, commit what toolkit generated makes',
  );
  expect(readFileSync(join(root, 'book.txt'), 'utf8')).toBe('plumspears');
  expect(generated(root)).toBe('0 the generated files are up to date');
});
