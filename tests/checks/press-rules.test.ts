import { expect, test } from 'vitest';
import { pressProblems } from '#source/checks/press-rules';

test('a clickable element has an active press', () => {
  const style = [
    '.chip { cursor: pointer; }',
    '.card::after { cursor: pointer; }',
    '.card:active { scale: 0.98; }',
    '.tab:not(:disabled) { cursor: pointer; }',
    '.tab:active:not(:disabled) { scale: 0.96; }',
    '.link:hover:not(:active) { color: var(--text); }',
    '.link { cursor: pointer; }',
    '.button:active { cursor: pointer; }',
    ':where(button) { cursor: pointer; }',
    '.row { cursor: default; }',
    '',
  ].join('\n');
  expect(pressProblems('controls.css', style)).toStrictEqual([
    'controls.css:1 gives .chip a pointer cursor without an :active press',
    'controls.css:7 gives .link a pointer cursor without an :active press',
  ]);
  expect(pressProblems('page.css', '@media (hover: hover) { cursor: pointer; }')).toStrictEqual([]);
});
