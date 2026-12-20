import { expect, test } from 'vitest';
import { durationProblems } from '#source/checks/duration-rules';

test('transitions and animations use the duration tokens', () => {
  const style = [
    '.link { transition: color var(--duration-150) var(--ease-standard); }',
    '.button { transition: transform 0.15s var(--ease-standard); }',
    '.menu { animation: menu-in 250ms var(--ease-out); }',
    '.panel { transition-duration: 0.4s; transition-delay: var(--duration-150); }',
    '.badge { animation-delay: 0.1s; }',
    '.wave { animation-delay: -100ms; }',
    '.float { animation: float var(--float-duration) ease-in-out infinite; --float-duration: 5s; }',
    '.note::after { content: "transition: 1s"; }',
    '',
  ].join('\n');
  expect(durationProblems('motion.css', style)).toEqual([
    'motion.css sets transition with a time, use a duration token such as var(--duration-250)',
    'motion.css sets animation with a time, use a duration token such as var(--duration-250)',
    'motion.css sets transition-duration with a time, use a duration token such as var(--duration-250)',
    'motion.css sets animation-delay with a time, use a duration token such as var(--duration-250)',
    'motion.css sets animation-delay with a time, use a duration token such as var(--duration-250)',
  ]);
});

test('a time inside a function staggers items and stays as written', () => {
  const style =
    '.item { animation: rise var(--duration-400) var(--ease-out) calc(var(--index) * 0.05s) backwards; }\n';
  expect(durationProblems('list.css', style)).toEqual([]);
});
