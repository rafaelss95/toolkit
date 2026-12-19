import { expect, test } from 'vitest';
import { fadeProblems, reducedMotionProblems } from '#source/checks/motion-rules';

test('every motion respects reduced motion', () => {
  const style = [
    '.sand { animation: fall 2s; }',
    '.card { transition: translate 0.25s cubic-bezier(0.2, 0, 0, 1), box-shadow 0.25s; }',
    '.toast {',
    '  @media (prefers-reduced-motion: no-preference) {',
    '    transition: translate 0.3s;',
    '  }',
    '  @media (prefers-reduced-motion: reduce) {',
    '    transition: opacity 0.3s;',
    '  }',
    '}',
    '.stone { animation: twinkle 1s; }',
    '@media (prefers-reduced-motion: reduce) {',
    '  .stone { animation: none; }',
    '}',
    '.button { transition: background-color 0.2s, color 0.2s; }',
    '.menu { transition-property: all; }',
    '.idle { animation: none; transition: none; }',
    '@media (hover: hover) { transition: scale 1s; }',
    '',
  ].join('\n');
  expect(reducedMotionProblems('motion.css', style)).toEqual([
    'motion.css:1 animates .sand outside prefers-reduced-motion, move it into no-preference or stop it in reduce',
    'motion.css:2 animates .card outside prefers-reduced-motion, move it into no-preference or stop it in reduce',
    'motion.css:16 animates .menu outside prefers-reduced-motion, move it into no-preference or stop it in reduce',
  ]);
});

test('a fade needs no reduced motion guard', () => {
  const style = [
    '.card { animation: fade-in 1s; }',
    '.sheet { animation-name: fade-in, fade-out; }',
    '.toast { animation: fade-in 1s, fall 2s; }',
    '',
  ].join('\n');
  expect(reducedMotionProblems('motion.css', style)).toEqual([
    'motion.css:3 animates .toast outside prefers-reduced-motion, move it into no-preference or stop it in reduce',
  ]);
});

test('an animation named fade only changes opacity', () => {
  const style = [
    '@keyframes fade-in { from { opacity: 0; } }',
    '@keyframes fade-up {',
    '  from { opacity: 0; translate: 0 1rem; }',
    '}',
    '@keyframes fall { to { translate: 0 1rem; } }',
    '.card { scale: 1; }',
    '',
  ].join('\n');
  expect(fadeProblems('motion.css', style)).toEqual([
    'motion.css:3 changes translate in fade-up, and a fade- animation only changes opacity',
  ]);
});
