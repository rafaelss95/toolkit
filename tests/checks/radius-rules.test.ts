import { expect, test } from 'vitest';
import { radiusProblems } from '#source/checks/radius-rules';

test('corner radii use the radius tokens', () => {
  const style = [
    '.card { border-radius: var(--radius-16); }',
    '.chip { border-radius: 0.375rem; }',
    '.tab { border-radius: var(--radius-12) var(--radius-12) 0 0; }',
    '.corner { border-top-left-radius: 1.125rem; }',
    '.dialog { --dialog-radius: 1.5rem; --panel-radius: var(--radius-24); }',
    '.dot { border-radius: 50%; }',
    '.reset { border-radius: 0; }',
    '.image { border-radius: inherit; }',
    '.note::after { content: "border-radius: 1rem"; }',
    '',
  ].join('\n');
  expect(radiusProblems('card.css', style)).toEqual([
    'card.css sets border-radius with a length, use a radius token such as var(--radius-16)',
    'card.css sets border-top-left-radius with a length, use a radius token such as var(--radius-16)',
    'card.css sets --dialog-radius with a length, use a radius token such as var(--radius-16)',
  ]);
});

test('a length inside a function measures geometry and stays as written', () => {
  const style = [
    '.screen { border-radius: calc(var(--radius-20) - 0.375rem); }',
    '.flush { border-radius: 0 0 var(--flush-radius, var(--radius-20)); }',
    '',
  ].join('\n');
  expect(radiusProblems('frame.css', style)).toEqual([]);
});
