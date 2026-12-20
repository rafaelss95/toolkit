import { expect, test } from 'vitest';
import { fontSizeProblems } from '#source/checks/font-size-rules';

test('font sizes use the font size tokens', () => {
  const style = [
    '.title { font-size: var(--font-size-24); }',
    '.lead { font-size: 1.0625rem; }',
    '.logo { --logo-font-size: 1.1875rem; --mark-font-size: var(--font-size-20); }',
    '.hidden { font-size: 0; }',
    '.note::after { content: "font-size: 2rem"; }',
    '',
  ].join('\n');
  expect(fontSizeProblems('type.css', style)).toEqual([
    'type.css sets font-size with a length, use a font size token such as var(--font-size-16)',
    'type.css sets --logo-font-size with a length, use a font size token such as var(--font-size-16)',
  ]);
});

test('a length inside a function follows the screen or the container and stays as written', () => {
  const style = [
    '.poster { font-size: max(0.3125rem, 3.8cqw); }',
    '.hint { font-size: clamp(0.8125rem, 3.9vw, 0.9375rem); }',
    '.chip { --chip-font-size: calc(var(--chip-size) * 0.36); }',
    '.badge { font-size: 16cqw; }',
    '',
  ].join('\n');
  expect(fontSizeProblems('poster.css', style)).toEqual([]);
});
