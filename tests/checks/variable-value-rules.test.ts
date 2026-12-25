import { expect, test } from 'vitest';
import { declaredVariables } from '#source/checks/variable-kinds';
import { variableValueProblems } from '#source/checks/variable-value-rules';

const nameDeclarations = [
  '--anchor: --menu',
  'anchor-name: --space-8',
  'container: --space-8 / inline-size',
  'content: "--space-8"',
  'gap: var(--gap, var(--space-8))',
  'left: anchor(--space-8 left)',
  'transition-property: --index',
  'transition: --index var(--duration-200) ease, opacity 1s',
  'view-transition-name: --space-8',
] as const;
const project = declaredVariables(
  ':root {\n  --duration-200: 200ms;\n  --index: 0;\n  --lift: 0;\n  --space-8: 0.5rem;\n}\n',
);
const validDeclarations = [
  'animation-delay: calc(var(--index, 0) * 45ms + 0.2s)',
  'bottom: calc(1rem + var(--room, 0rem))',
  'line-height: calc(1 + var(--index, 0))',
  'padding: var(--lift) 1rem',
  'scale: calc(100% / var(--index))',
  'width: calc(var(--other) + var(--room, 0))',
  'width: min(100vw - 1rem, var(--width, 36rem), (100dvh - 4rem) * var(--index, 1))',
  'width: calc(1rem + min(var(--other), round(var(--space-8), 1rem)) * 2rem / var(--space-8))',
] as const;

function problemsOf(declaration: string): ReadonlyArray<string> {
  return variableValueProblems('card.css', `.card {\n  ${declaration};\n}\n`, project);
}

function sumProblem(operand: string, property: string): string {
  return `card.css:2 adds or compares ${operand} in ${property} with a value that has a unit, which the browser drops, give its number a unit, as in 0rem`;
}

function varProblem(name: string, property: string): string {
  return `card.css:2 writes ${name} in ${property} without var(), which the browser drops, write var(${name})`;
}

test('the name of a custom property is read with var()', () => {
  expect(problemsOf('padding: --space-8 var(--space-8)')).toStrictEqual([
    varProblem('--space-8', 'padding'),
  ]);
  expect(problemsOf('--gap: --space-8')).toStrictEqual([varProblem('--space-8', '--gap')]);
  expect(problemsOf('gap: var(--gap, --space-8)')).toStrictEqual([varProblem('--space-8', 'gap')]);
  expect(problemsOf('transition: opacity --duration-200 ease')).toStrictEqual([
    varProblem('--duration-200', 'transition'),
  ]);
});

test('a property or a function that takes a name gets it without var()', () => {
  expect(nameDeclarations.flatMap((declaration) => problemsOf(declaration))).toStrictEqual([]);
});

test('a zero beside a value with a unit has a unit too', () => {
  expect(problemsOf('bottom: calc(1rem + var(--room, 0))')).toStrictEqual([
    sumProblem('var(--room, 0)', 'bottom'),
  ]);
  expect(problemsOf('translate: 0 calc(50% + -1 * var(--lift))')).toStrictEqual([
    sumProblem('-1 * var(--lift)', 'translate'),
  ]);
  expect(problemsOf('height: max(var(--lift), var(--space-8))')).toStrictEqual([
    sumProblem('var(--lift)', 'height'),
  ]);
  expect(problemsOf('--size: clamp(0, var(--room), 2rem)')).toStrictEqual([
    sumProblem('0', '--size'),
  ]);
  expect(
    problemsOf('top: calc(env(safe-area-inset-top) - (var(--room, var(--lift)) / 2))'),
  ).toStrictEqual([sumProblem('(var(--room, var(--lift)) / 2)', 'top')]);
});

test('a zero that is multiplied, stands alone, or meets a number needs no unit', () => {
  expect(validDeclarations.flatMap((declaration) => problemsOf(declaration))).toStrictEqual([]);
});

test('a style reads its own custom property before the one of the project', () => {
  const style = '.card {\n  --lift: 1rem;\n  bottom: calc(1rem + var(--lift));\n}\n';
  expect(variableValueProblems('card.css', style, project)).toStrictEqual([]);
  const loop =
    '.card {\n  --one: var(--two);\n  --two: var(--one);\n  top: calc(1rem + var(--one));\n}\n';
  expect(variableValueProblems('card.css', loop)).toStrictEqual([]);
});
