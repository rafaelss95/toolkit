import { expect, test } from 'vitest';
import { hashImports, importedFiles, packageImportAliases } from '#source/import-graph';
import { writeTree } from '#tests/temporary-files';

test('hash imports are found in static, side effect, and dynamic imports', () => {
  const text = [
    "import { copy } from '#source/copy';",
    "import '#scripts/press';",
    "const data = await import('#assets/maps-data');",
    "import { join } from 'node:path';",
  ].join('\n');
  expect(hashImports(text)).toStrictEqual(['#source/copy', '#scripts/press', '#assets/maps-data']);
});

test('the longest alias wins', () => {
  const aliases = packageImportAliases(
    JSON.stringify({ imports: { '#source/*': './source/*', '#source/checks/*': './checks/*' } }),
  );
  expect(aliases.map(({ prefix }) => prefix)).toStrictEqual(['#source/checks/', '#source/']);
});

test('the files a page imports are followed through layouts and components', () => {
  const root = writeTree({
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
  });
  const imported = importedFiles(root, ['src/pages/maps.astro']);
  expect(imported).toContain('src/layouts/PageLayout.astro');
  expect(imported).toContain('src/sections/CanvasPanel.astro');
  expect(imported).toContain('source/copy.ts');
  expect(imported).toContain('source/vine.tsx');
  expect(imported).not.toContain('src/sections/Order.astro');
});
