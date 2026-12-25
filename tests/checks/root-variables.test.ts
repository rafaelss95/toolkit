import { expect, test } from 'vitest';
import { rootVariables } from '#source/checks/root-variables';

function rootNames(style: string, script = ''): ReadonlyArray<string> {
  return [
    ...rootVariables([
      { filePath: 'src/styles/tokens.css', text: style },
      { filePath: 'src/scripts/card.ts', text: script },
    ]).keys(),
  ];
}

test('a variable that the root declares once keeps its value on one line', () => {
  const style = ':root {\n  --size: clamp(\n    1rem,\n    2vw,\n    2rem\n  ); /* title */\n}\n';
  expect([...rootVariables([{ filePath: 'tokens.css', text: style }])]).toStrictEqual([
    ['--size', 'clamp(1rem, 2vw, 2rem)'],
  ]);
});

test.each([':root', 'html', ':where(:root)'])('%s is the root', (selector) => {
  expect(rootNames(`${selector} {\n  --size: 1rem;\n}\n`)).toStrictEqual(['--size']);
});

test.each([
  {
    place: 'the root and a card',
    style: ':root {\n  --size: 1rem;\n}\n.card {\n  --size: 2rem;\n}\n',
  },
  { place: 'a part of the page', style: '.card {\n  --size: 1rem;\n}\n' },
  { place: 'one theme', style: "[data-theme='dark']:root {\n  --size: 1rem;\n}\n" },
  { place: 'some screens', style: '@media (--narrow) {\n  :root {\n    --size: 1rem;\n  }\n}\n' },
])('a variable with a value for $place is left out', ({ style }) => {
  expect(rootNames(style)).toStrictEqual([]);
});

test('a variable that a script sets is left out', () => {
  const script = "root.style.setProperty('--size', '2rem');\n";
  expect(rootNames(':root {\n  --size: 1rem;\n}\n', script)).toStrictEqual([]);
});

test('a test that sets or declares a variable does not change it', () => {
  const variables = rootVariables([
    { filePath: 'src/styles/tokens.css', text: ':root {\n  --size: 1rem;\n}\n' },
    { filePath: 'tests/card.css', text: '.card {\n  --size: 2rem;\n}\n' },
    { filePath: 'tests/card.test.ts', text: "card.style.setProperty('--size', '2rem');\n" },
  ]);
  expect([...variables]).toStrictEqual([['--size', '1rem']]);
});

test('a variable that reads the color of a theme keeps its value', () => {
  const style =
    ":not([data-theme='dark']):root {\n  --ink: black;\n}\n[data-theme='dark']:root {\n  --ink: white;\n}\n:root {\n  --line: 1px solid var(--ink);\n}\n";
  expect(rootNames(style)).toStrictEqual(['--line']);
});

test('a variable that reads what a part of the page changes is left out', () => {
  const style = ':root {\n  --ink: black;\n  --line: 1px solid var(--ink);\n}\n';
  expect(rootNames(style)).toStrictEqual(['--ink', '--line']);
  expect(rootNames(`${style}.card {\n  --ink: white;\n}\n`)).toStrictEqual([]);
  expect(rootNames(style, 'card.style.setProperty("--ink", color);\n')).toStrictEqual([]);
  expect(rootNames(':root {\n  --line: 1px solid var(--ink, black);\n}\n')).toStrictEqual([]);
});
