import { expect, test } from 'vitest';
import { classProblems } from '#source/checks/class-rules';

const STATE_CLASS = ['class=', '"card ', 'is-open"'].join('');

test('interactive state is a data attribute instead of a class', () => {
  expect(classProblems('card.astro', `<div ${STATE_CLASS}></div>\n`)).toStrictEqual([
    'card.astro uses a state class',
  ]);
  expect(classProblems('card.astro', '<div class="card" data-open></div>\n')).toStrictEqual([]);
  expect(
    classProblems('card.ts', ["element.classList.add('", "has-focus')"].join('')),
  ).toStrictEqual(['card.ts uses a state class']);
  expect(classProblems('card.ts', `const markup = '<div ${STATE_CLASS}></div>';\n`)).toStrictEqual([
    'card.ts uses a state class',
  ]);
  expect(
    classProblems('card.tsx', `const card = <p ${STATE_CLASS.replace('class', 'className')} />;\n`),
  ).toStrictEqual(['card.tsx uses a state class']);
  expect(classProblems('card.css', '.card.is-open {}')).toStrictEqual([
    'card.css uses a state class',
  ]);
  expect(classProblems('card.css', '.card[data-open] {}')).toStrictEqual([]);
  expect(classProblems('notes.md', `<div ${STATE_CLASS}></div>\n`)).toStrictEqual([]);
});

test('a class name is never built from a value', () => {
  const message =
    'card.astro builds a class name from a value, map each value to its own class instead';
  const interpolation = `\`card-\${size}\``;
  expect(
    classProblems('card.astro', `<div class:list={['card', ${interpolation}]}></div>\n`),
  ).toStrictEqual([message]);
  expect(classProblems('card.astro', `<div class={${interpolation}}></div>\n`)).toStrictEqual([
    message,
  ]);
  expect(
    classProblems('card.astro', `---\nconst cardClasses = ['card', ${interpolation}];\n---\n`),
  ).toStrictEqual([message]);
  expect(
    classProblems('card.tsx', `const card = <p className={${interpolation}} />;\n`),
  ).toStrictEqual([
    'card.tsx builds a class name from a value, map each value to its own class instead',
  ]);
  expect(classProblems('card.ts', `element.classList.add(${interpolation});\n`)).toStrictEqual([
    'card.ts builds a class name from a value, map each value to its own class instead',
  ]);
  expect(
    classProblems(
      'card.astro',
      "<div class:list={['card', sizeClasses[size], { 'card-open': isOpen }]}></div>\n",
    ),
  ).toStrictEqual([]);
  expect(
    classProblems('card.astro', `---\nconst dialogId = ${interpolation};\n---\n`),
  ).toStrictEqual([]);
});
