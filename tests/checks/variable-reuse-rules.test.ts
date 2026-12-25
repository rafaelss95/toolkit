import { expect, test } from 'vitest';
import { rootVariables } from '#source/checks/root-variables';
import { variableReuseProblems } from '#source/checks/variable-reuse-rules';

const project = rootVariables([
  {
    filePath: 'src/styles/tokens.css',
    text: `:root {
  --color-ink: rgb(0 0 0 / 50%);
  --duration-150: 150ms;
  --ease-spring: cubic-bezier(0.22, 1, 0.36, 1);
  --font-size-14: 0.875rem;
  --font-size-20: 1.25rem;
  --layer-raised: 1;
  --line-thin: 0.0625rem solid var(--color-ink);
  --paper-shadow: 0 0.25rem 0.5rem var(--color-ink);
  --radius-20: 1.25rem;
  --shine: linear-gradient(90deg, transparent, var(--color-ink), transparent);
  --space-20: 1.25rem;
  --touch-size: 2.75rem;
}
`,
  },
]);
const validDeclarations = [
  '--card-line: 0.0625rem dashed var(--color-ink)',
  '--title-size: 1.25rem',
  'background: rgb(0 0 0 / 50%)',
  'border: var(--line-thin)',
  'box-shadow: 0 0 1rem rgb(0 0 0 / 50%)',
  'box-shadow: inset 0 0.25rem 0.5rem var(--color-ink)',
  'font-size: calc(1.25rem - 1vw)',
  'font-size: clamp(0.875rem + 1vw, 4vw, 1.5rem)',
  'font-size: clamp(var(--font-size-14), 4vw, var(--font-size-20))',
  'margin: 0 0.25rem 0.5rem var(--color-ink)',
  'min-height: 2.75rem',
  'width: min(100%, 1.25rem)',
  'z-index: var(--card-layer, 1)',
] as const;

function problem(text: string, property: string, name: string): string {
  return `card.css:2 writes ${text} in ${property}, the value of ${name}, use var(${name})`;
}

function problemsOf(declaration: string): ReadonlyArray<string> {
  return variableReuseProblems('card.css', `.card {\n  ${declaration};\n}\n`, project);
}

test('a line that a variable holds is read from it', () => {
  const line = '0.0625rem solid var(--color-ink)';
  expect(problemsOf(`border-top: ${line}`)).toStrictEqual([
    problem(line, 'border-top', '--line-thin'),
  ]);
  expect(problemsOf(`--card-line: ${line}`)).toStrictEqual([
    problem(line, '--card-line', '--line-thin'),
  ]);
  expect(problemsOf(`border: var(--card-line, ${line})`)).toStrictEqual([
    problem(line, 'border', '--line-thin'),
  ]);
});

test('a shadow that a variable holds is read from it, also as one of many', () => {
  const shadow = '0 0.25rem 0.5rem var(--color-ink)';
  expect(problemsOf(`box-shadow: 0 0 1rem var(--color-ink), ${shadow}`)).toStrictEqual([
    problem(shadow, 'box-shadow', '--paper-shadow'),
  ]);
  expect(problemsOf(`--card-shadow: ${shadow}`)).toStrictEqual([
    problem(shadow, '--card-shadow', '--paper-shadow'),
  ]);
  expect(problemsOf(`--shadow: ${shadow}`)).toStrictEqual([
    problem(shadow, '--shadow', '--paper-shadow'),
  ]);
});

test('an easing or a gradient that a variable holds is read from it beside other words', () => {
  const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
  expect(problemsOf(`transition: opacity var(--duration-150) ${easing}, color 1s`)).toStrictEqual([
    problem(easing, 'transition', '--ease-spring'),
  ]);
  const gradient = 'linear-gradient(90deg, transparent, var(--color-ink), transparent)';
  expect(problemsOf(`background: ${gradient} no-repeat`)).toStrictEqual([
    problem(gradient, 'background', '--shine'),
  ]);
});

test('a size inside a function is read from the token of its own scale', () => {
  expect(problemsOf('font-size: clamp(0.875rem, 4vw, 1.25rem)')).toStrictEqual([
    problem('0.875rem', 'font-size', '--font-size-14'),
    problem('1.25rem', 'font-size', '--font-size-20'),
  ]);
  expect(problemsOf('gap: 0 min(5vw, max(1.25rem, 1vh))')).toStrictEqual([
    problem('1.25rem', 'gap', '--space-20'),
  ]);
  expect(problemsOf('border-radius: var(--card-radius, 1.25rem)')).toStrictEqual([
    problem('1.25rem', 'border-radius', '--radius-20'),
  ]);
  expect(problemsOf('transition-duration: var(--wait, 150ms)')).toStrictEqual([
    problem('150ms', 'transition-duration', '--duration-150'),
  ]);
});

test('a value that only happens to match a variable is not a problem', () => {
  expect(validDeclarations.flatMap((declaration) => problemsOf(declaration))).toStrictEqual([]);
});

test('a variable of the root and the registration of a variable write their own value', () => {
  const style =
    ':root {\n  --focus-line: 0.0625rem solid var(--color-ink);\n}\n@property --line {\n  initial-value: 0.0625rem solid var(--color-ink);\n}\n';
  expect(variableReuseProblems('tokens.css', style, project)).toStrictEqual([]);
});

test('without a project of its own the rule reads the files of the repository', () => {
  expect(variableReuseProblems('card.css', '.card {\n  border: 1px solid red;\n}\n')).toStrictEqual(
    [],
  );
});
