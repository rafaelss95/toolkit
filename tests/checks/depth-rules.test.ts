import { expect, test } from 'vitest';
import { cssDepthProblems, folderDepthProblems } from '#source/checks/depth-rules';

test('folders stay at most three levels deep', () => {
  const root = '/repository';
  const filePaths = [
    '/repository/src/components/cards/grape/Card.astro',
    '/repository/src/components/cards/grape/large/Card.astro',
    '/repository/vendor/a/b/c/d/e.ts',
    '/repository/src/pages/lista-de-uvas.astro',
    '/repository/src/components/lista-de-uvas.astro',
    '/repository/public/grape-list.svg',
  ];
  expect(folderDepthProblems(root, filePaths)).toEqual([
    'src/components/cards/grape/large/Card.astro is nested more than 3 folders deep',
  ]);
});

test('selectors nest at most three levels', () => {
  expect(cssDepthProblems('style.css', '.a .b .c { gap: 1rem; }\n')).toEqual([]);
  expect(cssDepthProblems('style.css', '.a .b .c .d { gap: 1rem; }\n')).toEqual([
    'style.css selector is nested 4 levels deep',
  ]);
  const nested = '.a { color: var(--x); .b { .c { gap: 1rem; } .d .e { gap: 1rem; } } }\n';
  expect(cssDepthProblems('style.css', nested)).toEqual([
    'style.css selector is nested 4 levels deep',
  ]);
  const media = '@media print { .a:is(.b .c, .d) > .e { gap: 1rem; } }\n';
  expect(cssDepthProblems('style.css', media)).toEqual([]);
  const attribute = '.a[data-theme="dark mode"] .b .c { gap: 1rem; }\n';
  expect(cssDepthProblems('style.css', attribute)).toEqual([]);
});
