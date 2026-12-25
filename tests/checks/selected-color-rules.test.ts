import { expect, test } from 'vitest';
import { selectedColorProblems } from '#source/checks/selected-color-rules';

test('hover and selected never share a background', () => {
  const style = [
    '.row:not([aria-selected="true"]):hover { background-color: var(--mist); }',
    '.row[aria-selected="true"] { background-color: var(--mist); }',
    '.tab { @media (hover: hover) { &:hover { color: red; } } }',
    '.tab:hover .icon { background-color: var(--pine); }',
    '.tab.is-active .icon { background-color: var(--pine); }',
  ].join('\n');
  expect(selectedColorProblems('table.css', style)).toStrictEqual([
    'table.css:2 paints .row with var(--mist) both on hover and when it is selected, use two colors',
    'table.css:5 paints .tab .icon with var(--pine) both on hover and when it is selected, use two colors',
  ]);
});

test('two colors, another element, and a selected row on hover pass', () => {
  const style = [
    '.row:hover { background-color: var(--mist); }',
    '.row[aria-selected="true"] { background-color: var(--sky); }',
    '.row[aria-selected="true"]:hover { background-color: var(--mist); }',
    '.card:checked { background-color: var(--mist); }',
    '@media (prefers-color-scheme: dark) { .row[aria-selected="true"] { background-color: var(--mist); } }',
  ].join('\n');
  expect(selectedColorProblems('table.css', style)).toStrictEqual([]);
});
