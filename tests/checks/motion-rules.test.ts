import { expect, test } from 'vitest';
import { fadeProblems, reducedMotionProblems } from '#source/checks/motion-rules';

function styleStoppedIn(query: string): string {
  return `.card { animation: fall 2s; }\n@media ${query} { .card { animation: none; } }\n`;
}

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
    'motion.css:1 animates .sand with reduced motion on, move it into prefers-reduced-motion: no-preference or stop it in reduce',
    'motion.css:2 animates .card with reduced motion on, move it into prefers-reduced-motion: no-preference or stop it in reduce',
    'motion.css:16 animates .menu with reduced motion on, move it into prefers-reduced-motion: no-preference or stop it in reduce',
  ]);
});

test('a query that can match with reduced motion is not a guard', () => {
  const queries = [
    '(prefers-reduced-motion: reduce)',
    '(prefers-reduced-motion)',
    'not (prefers-reduced-motion: no-preference)',
    '(not (prefers-reduced-motion: no-preference))',
    '(prefers-reduced-motion: no-preference), (width >= 40rem)',
    '(prefers-reduced-motion: no-preference) or (hover: hover)',
    '((width >= 40rem) or (prefers-reduced-motion: no-preference))',
    '(hover: hover) and (not (prefers-reduced-motion: no-preference))',
  ];
  for (const query of queries) {
    const style = `@media ${query} {\n  .card { animation: fall 2s; }\n}\n`;
    expect(reducedMotionProblems('motion.css', style)).toEqual([
      'motion.css:2 animates .card with reduced motion on, move it into prefers-reduced-motion: no-preference or stop it in reduce',
    ]);
  }
});

test('a query that asks for no preference beside something else is a guard', () => {
  const queries = [
    '(hover: hover) and (prefers-reduced-motion: no-preference)',
    '(prefers-reduced-motion:no-preference)',
    '(hover: hover) and (prefers-reduced-motion: no-preference), (width >= 40rem) and (prefers-reduced-motion: no-preference)',
  ];
  for (const query of queries) {
    const style = `@media ${query} { .card { animation: fall 2s; } }\n`;
    expect(reducedMotionProblems('motion.css', style)).toEqual([]);
  }
});

test('an animation only stops in a query that matches with reduced motion', () => {
  expect(reducedMotionProblems('motion.css', styleStoppedIn('(prefers-reduced-motion)'))).toEqual(
    [],
  );
  expect(
    reducedMotionProblems('motion.css', styleStoppedIn('not (prefers-reduced-motion: reduce)')),
  ).toHaveLength(1);
});

test('a transition names its property before or after its time', () => {
  const style = [
    '.card { transition: 0.2s ease-out opacity; }',
    '.sheet { transition: calc(1s * 2) linear(0, 0.5, 1) color, steps(4, end) 1s opacity; }',
    '.toast { transition: 0.2s ease-out translate; }',
    '.badge { transition: 0.2s; }',
    '',
  ].join('\n');
  expect(reducedMotionProblems('motion.css', style)).toEqual([
    'motion.css:3 animates .toast with reduced motion on, move it into prefers-reduced-motion: no-preference or stop it in reduce',
    'motion.css:4 animates .badge with reduced motion on, move it into prefers-reduced-motion: no-preference or stop it in reduce',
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
    'motion.css:3 animates .toast with reduced motion on, move it into prefers-reduced-motion: no-preference or stop it in reduce',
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
