import { expect, test } from 'vitest';
import { spacingProblems } from '#source/checks/spacing-rules';

test('gaps and paddings use the spacing tokens', () => {
  const style = [
    '.card { gap: var(--space-12); padding: 0 var(--space-16); }',
    '.list { row-gap: 0.75rem; padding-inline: 1rem var(--space-8); }',
    '.split { --split-gap: 2rem; --card-pad: var(--space-24); --note-pad: 0.5rem; }',
    '.bar { padding-bottom: calc(var(--space-10) + env(safe-area-inset-bottom)); }',
    '.note::after { content: "gap: 2rem"; }',
    '',
  ].join('\n');
  expect(spacingProblems('card.css', style)).toEqual([
    'card.css sets row-gap with a length, use a spacing token such as var(--space-16)',
    'card.css sets padding-inline with a length, use a spacing token such as var(--space-16)',
    'card.css sets --split-gap with a length, use a spacing token such as var(--space-16)',
    'card.css sets --note-pad with a length, use a spacing token such as var(--space-16)',
  ]);
});

test('a length inside a function measures geometry and stays as written', () => {
  const style = [
    '.band { padding-inline: max(var(--space-24), calc((100% - 60rem) / 2)); }',
    '.panel { gap: var(--panel-gap, 1rem); padding: clamp(1rem, 4vw, 2rem); }',
    '',
  ].join('\n');
  expect(spacingProblems('band.css', style)).toEqual([]);
});
