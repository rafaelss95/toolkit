import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { callsOf, useFakePrograms } from '#tests/fake-programs';
import { startRepository } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';
import { runToolkit } from '#tests/toolkit-command';

function generated(root: string, options: ReadonlyArray<string> = []): string {
  const { status, stdout } = runToolkit(root, ['generated', ...options], {
    GENERATED_BASE_REF: 'HEAD',
  });
  return `${String(status)} ${stdout}`;
}

function repository(): string {
  const root = writeTree({
    'art/grapes.txt': 'grapes',
    'art/pears.txt': 'pears',
    'book.txt': 'grapespears',
    'menu.txt': 'grapespears',
    'package.json': '{}\n',
    'toolkit.config.json': JSON.stringify({
      generatedFiles: [
        { files: ['menu.txt'], inputs: ['art/'], script: 'menu:build' },
        { files: ['book.txt'], inputs: ['menu.txt'], script: 'book:build' },
      ],
    }),
  });
  startRepository(root);
  useFakePrograms(root, {
    npm: [
      'if [ "$2" = menu:build ]; then cat art/* > menu.txt; fi',
      'if [ "$2" = book:build ]; then cat menu.txt > book.txt; fi',
    ],
  });
  return root;
}

test('a file is made again only when what it reads changes, and so are the ones after it', () => {
  const root = repository();
  expect(generated(root)).toBe('0 the generated files are up to date\n');
  expect(callsOf(root)).toBe('');
  writeFileSync(join(root, 'art/grapes.txt'), 'plums');
  expect(generated(root, ['--check'])).toBe(
    [
      '1 book.txt changes when book:build runs again, commit what toolkit generated makes',
      'menu.txt changes when menu:build runs again, commit what toolkit generated makes',
      '',
    ].join('\n'),
  );
  expect(readFileSync(join(root, 'book.txt'), 'utf8')).toBe('plumspears');
  expect(generated(root)).toBe('0 book.txt\nmenu.txt\nthe generated files are up to date\n');
});
