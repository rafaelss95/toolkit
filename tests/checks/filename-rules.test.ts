import { expect, test } from 'vitest';
import { filenameProblems } from '#source/checks/filename-rules';

test('files outside the routes are named in English', () => {
  const root = '/repository';
  const filePaths = [
    '/repository/src/pages/lista-de-uvas.astro',
    '/repository/src/components/lista-de-uvas.astro',
    '/repository/public/grape-list.svg',
    '/repository/source/lista-de-uvas.ts',
  ];
  expect(filenameProblems(root, filePaths)).toStrictEqual([
    'src/components/lista-de-uvas.astro must name the component in PascalCase',
    'src/components/lista-de-uvas.astro must name the file in English',
    'source/lista-de-uvas.ts must name the file in English',
  ]);
});

test('components are PascalCase and every other file is kebab-case', () => {
  const root = '/repository';
  const filePaths = [
    '/repository/src/components/GiftCard.astro',
    '/repository/src/components/grape-card.astro',
    '/repository/src/components/ArchiveDialog.astro',
    '/repository/src/components/Dialog.astro',
    '/repository/src/components/cards/GiftCard.astro',
    '/repository/src/components/Cards/GiftCard.astro',
    '/repository/src/layouts/Base.astro',
    '/repository/src/sections/Hero.astro',
    '/repository/src/sections/final-call.astro',
    '/repository/src/pages/index.astro',
    '/repository/src/pages/404.astro',
    '/repository/src/pages/uvas/[slug].astro',
    '/repository/src/pages/blog/[...caminho].astro',
    '/repository/src/pages/Uvas.astro',
    '/repository/src/scripts/sand-fall.ts',
    '/repository/src/scripts/sandFall.ts',
    '/repository/src/styles/GiftCard.css',
    '/repository/public/_headers',
    '/repository/source/client/public/_headers',
    '/repository/public/open-graph.png',
    '/repository/public/.well-known/security.txt',
    '/repository/source/checks/file-kinds.ts',
    '/repository/tests/file_rules.test.ts',
    '/repository/.github/CODEOWNERS',
    '/repository/README.md',
  ];
  expect(filenameProblems(root, filePaths)).toStrictEqual([
    'src/components/grape-card.astro must name the component in PascalCase',
    'src/components/ArchiveDialog.astro must not end its name with Dialog, name the operation',
    'src/components/Cards/GiftCard.astro must use kebab-case folder names',
    'src/sections/final-call.astro must name the component in PascalCase',
    'src/pages/Uvas.astro must use kebab-case',
    'src/scripts/sandFall.ts must use kebab-case',
    'src/styles/GiftCard.css must use kebab-case',
    'tests/file_rules.test.ts must use kebab-case',
  ]);
});
