import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { startRepository } from '#tests/git-repository';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');

function builtAssets(files: Readonly<Record<string, string>>): string {
  const root = writeTree({
    '.gitignore': 'dist\n',
    'src/assets/grapes.webp': '',
    'src/assets/pears.webp': '',
    ...files,
  });
  startRepository(root);
  const { status, stdout } = spawnSync(process.execPath, [CLI_PATH, 'built-assets'], {
    cwd: root,
    encoding: 'utf8',
  });
  return `${String(status)} ${stdout}`.trim();
}

test('the build is read although Git ignores its folder', () => {
  const styleText = '.card { background: url("/_astro/pears.Bx1_2.webp"); }';
  expect(
    builtAssets({
      'dist/_astro/index.css': styleText,
      'dist/index.html': '<img src="/_astro/grapes.Ab12.webp"><script>start()</script>',
    }),
  ).toBe('0');
  expect(
    builtAssets({
      'dist/_astro/index.css': styleText,
      'dist/out/index.html': '<script>\nprepare();\nstart();\n</script>',
    }),
  ).toBe(
    [
      '1 dist/out/index.html has an inline script that the build did not compact, "prepare();"',
      'src/assets/grapes.webp is imported but no built page shows it',
    ].join('\n'),
  );
});

test('the command asks for the build first', () => {
  expect(builtAssets({})).toBe('1 run npm run build before checking the built images');
});
