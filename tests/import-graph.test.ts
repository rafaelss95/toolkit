import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { hashImports, importedFiles, packageImportAliases } from '#source/import-graph';

test('hash imports are found in static, side effect, and dynamic imports', () => {
  const text = [
    "import { copy } from '#source/copy';",
    "import '#scripts/press';",
    "const data = await import('#assets/maps-data');",
    "import { join } from 'node:path';",
  ].join('\n');
  expect(hashImports(text)).toEqual(['#source/copy', '#scripts/press', '#assets/maps-data']);
});

test('the longest alias wins', () => {
  const aliases = packageImportAliases(
    JSON.stringify({ imports: { '#source/*': './source/*', '#source/checks/*': './checks/*' } }),
  );
  expect(aliases.map(({ prefix }) => prefix)).toEqual(['#source/checks/', '#source/']);
});

test('the files a page imports are followed through layouts and components', () => {
  const root = mkdtempSync(join(tmpdir(), 'import-graph-'));
  const files = {
    'package.json': JSON.stringify({
      imports: {
        '#layouts/*': './src/layouts/*',
        '#sections/*': './src/sections/*',
        '#source/*': './source/*',
      },
    }),
    'source/copy.ts': 'export const copy = {};\n',
    'source/copy/note.md': 'A folder with the name of a module.\n',
    'source/vine.tsx': 'export const vine = 0;\n',
    'src/layouts/PageLayout.astro':
      "---\nimport { copy } from '#source/copy';\nimport { vine } from '#source/vine';\n---\n",
    'src/pages/maps.astro': [
      '---',
      "import PageLayout from '#layouts/PageLayout.astro';",
      "import CanvasPanel from '#sections/CanvasPanel.astro';",
      '---',
      '',
    ].join('\n'),
    'src/sections/CanvasPanel.astro': '<canvas></canvas>\n',
    'src/sections/Order.astro': '<p></p>\n',
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const imported = importedFiles(root, ['src/pages/maps.astro']);
  rmSync(root, { force: true, recursive: true });
  expect(imported).toContain('src/layouts/PageLayout.astro');
  expect(imported).toContain('src/sections/CanvasPanel.astro');
  expect(imported).toContain('source/copy.ts');
  expect(imported).toContain('source/vine.tsx');
  expect(imported).not.toContain('src/sections/Order.astro');
});
