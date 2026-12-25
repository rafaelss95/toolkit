import { expect, test } from 'vitest';
import { globalProblems } from '#source/checks/global-rules';

test('a style never escapes its scope with :global', () => {
  const text = [
    '<style>',
    '  :global(:root) .card {}',
    "  :global([data-theme='dark']) .card {}",
    '  .card {}',
    '  :global(.runtime-tooltip) {}',
    '</style>',
    '',
  ].join('\n');
  expect(globalProblems('card.astro', text)).toStrictEqual([
    'card.astro:2 uses :global, read an inherited custom property or take a prop instead',
    'card.astro:3 uses :global, read an inherited custom property or take a prop instead',
    'card.astro:5 uses :global, read an inherited custom property or take a prop instead',
  ]);
  expect(globalProblems('card.css', ':global(.page) .card {}\n')).toStrictEqual([
    'card.css:1 uses :global, read an inherited custom property or take a prop instead',
  ]);
  expect(globalProblems('card.astro', '<style>\n  .card {}\n</style>\n')).toStrictEqual([]);
});
