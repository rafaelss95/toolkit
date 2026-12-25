import { expect, test } from 'vitest';
import { componentHoverProblems, hoverMoveProblems } from '#source/checks/hover-move-rules';

test('a part that moves on hover lets the pointer through', () => {
  const style = [
    '.row:hover .row-arrow { translate: 0.25rem 0; }',
    '.card:hover > .card-icon { rotate: -8deg; }',
    '.card-icon { pointer-events: none; }',
    '.card:hover { translate: 0 -0.375rem; }',
    '.tile:hover .tile-image {',
    '  @media (hover: hover) {',
    '    scale: 1.04;',
    '  }',
    '}',
    '.tile:hover .tile-badge { transform: none; }',
    '.tile-badge { pointer-events: auto; }',
    '',
  ].join('\n');
  expect(hoverMoveProblems('cards.css', style)).toStrictEqual([
    'cards.css:1 moves .row-arrow on hover without pointer-events: none, so it can cover the link of its row or card',
    'cards.css:7 moves .tile-image on hover without pointer-events: none, so it can cover the link of its row or card',
  ]);
});

test('a component takes its hover movement from a shared class', () => {
  const style = [
    '.card:hover { @media (hover: hover) { scale: 1.1; } }',
    '.card { &:hover { .card-icon { rotate: 8deg; } } }',
    '.card:hover { color: var(--accent); translate: none; }',
    '.card:not(:hover) { scale: 1; }',
    '.card:active { scale: 0.97; }',
    '.card[data-open] { rotate: 45deg; }',
    '',
  ].join('\n');
  expect(componentHoverProblems('src/components/Card.astro', style)).toStrictEqual([
    'src/components/Card.astro:1 writes its own hover movement with scale, use a shared class of src/styles',
    'src/components/Card.astro:2 writes its own hover movement with rotate, use a shared class of src/styles',
  ]);
  expect(componentHoverProblems('src/styles/animations.css', style)).toStrictEqual([]);
});
