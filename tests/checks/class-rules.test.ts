import { expect, test } from 'vitest';
import { classProblems } from '#source/checks/class-rules';

const STATE_CLASS = ['class=', '"card ', 'is-open"'].join('');

test('interactive state is a data attribute instead of a class', () => {
  expect(classProblems('card.astro', `<div ${STATE_CLASS}></div>\n`)).toEqual([
    'card.astro uses a state class',
  ]);
  expect(classProblems('card.astro', '<div class="card" data-open></div>\n')).toEqual([]);
  expect(classProblems('card.ts', ["element.classList.add('", "has-focus')"].join(''))).toEqual([
    'card.ts uses a state class',
  ]);
  expect(classProblems('card.ts', `const markup = '<div ${STATE_CLASS}></div>';\n`)).toEqual([
    'card.ts uses a state class',
  ]);
  expect(classProblems('card.css', ['.card', '.is-open {}'].join(''))).toEqual([
    'card.css uses a state class',
  ]);
  expect(classProblems('card.css', '.card[data-open] {}')).toEqual([]);
  expect(classProblems('notes.md', `<div ${STATE_CLASS}></div>\n`)).toEqual([]);
});

test('a class name is never built from a value', () => {
  const message =
    'card.astro builds a class name from a value, map each value to its own class instead';
  const interpolation = ['`card-', '$', '{size}`'].join('');
  expect(
    classProblems('card.astro', `<div class:list={['card', ${interpolation}]}></div>\n`),
  ).toEqual([message]);
  expect(classProblems('card.astro', `<div class={${interpolation}}></div>\n`)).toEqual([message]);
  expect(
    classProblems('card.astro', `---\nconst cardClasses = ['card', ${interpolation}];\n---\n`),
  ).toEqual([message]);
  expect(classProblems('card.ts', `element.classList.add(${interpolation});\n`)).toEqual([
    'card.ts builds a class name from a value, map each value to its own class instead',
  ]);
  expect(
    classProblems(
      'card.astro',
      "<div class:list={['card', sizeClasses[size], { 'card-open': isOpen }]}></div>\n",
    ),
  ).toEqual([]);
  expect(classProblems('card.astro', `---\nconst dialogId = ${interpolation};\n---\n`)).toEqual([]);
});
