import { expect, test } from 'vitest';
import { tokenValueProblems } from '#source/checks/token-value-rules';

const LENGTH_PROBLEM = 'with a length, use';
const scales = [
  {
    literals: [
      'transition: transform 0.15s ease-out',
      'animation: rise 250ms',
      'animation-delay: -100ms',
      'transition-duration: 0.4s',
    ],
    name: 'durations',
    problem: 'with a time, use a duration token such as var(--duration-250)',
    tokens: [
      'transition: color var(--duration-150)',
      '--float-duration: 5s',
      'animation: rise var(--duration-400) calc(var(--index) * 0.05s)',
    ],
  },
  {
    literals: ['font-size: 1.0625rem', '--logo-font-size: 1.1875rem'],
    name: 'font sizes',
    problem: `${LENGTH_PROBLEM} a font size token such as var(--font-size-16)`,
    tokens: [
      'font-size: var(--font-size-24)',
      'font-size: 0',
      'font-size: 16cqw',
      'font-size: clamp(0.8125rem, 3.9vw, 0.9375rem)',
      '--chip-font-size: calc(var(--chip-size) * 0.36)',
    ],
  },
  {
    literals: ['z-index: 40', 'z-index: -1', '--header-layer: 1'],
    name: 'layers',
    problem: 'with a number, use a layer token such as var(--layer-raised)',
    tokens: ['z-index: var(--header-layer, var(--layer-header))', 'z-index: 0'],
  },
  {
    literals: ['letter-spacing: 0.16em', 'letter-spacing: -0.02em', 'letter-spacing: 0.0625rem'],
    name: 'letter spacing',
    problem: `${LENGTH_PROBLEM} a letter spacing token such as var(--letter-spacing-wide)`,
    tokens: [
      'letter-spacing: var(--letter-spacing-tight)',
      'letter-spacing: inherit',
      'letter-spacing: 0',
    ],
  },
  {
    literals: ['line-height: 1.5', 'line-height: 1.125rem', '--card-line-height: 1.4'],
    name: 'line heights',
    problem: 'with a number, use a line height token such as var(--line-height-normal)',
    tokens: ['line-height: var(--toolbar-height)', 'line-height: inherit'],
  },
  {
    literals: [
      'border-radius: 0.375rem',
      'border-top-left-radius: 1.125rem',
      '--dialog-radius: 1.5rem',
    ],
    name: 'radii',
    problem: `${LENGTH_PROBLEM} a radius token such as var(--radius-16)`,
    tokens: [
      'border-radius: var(--radius-12) var(--radius-12) 0 0',
      'border-radius: 50%',
      'border-radius: calc(var(--radius-20) - 0.375rem)',
    ],
  },
  {
    literals: [
      'row-gap: 0.75rem',
      'padding-inline: 1rem var(--space-8)',
      '--split-gap: 2rem',
      '--note-pad: 0.5rem',
    ],
    name: 'gaps and paddings',
    problem: `${LENGTH_PROBLEM} a spacing token such as var(--space-16)`,
    tokens: [
      'gap: var(--space-12)',
      'padding: 0 var(--space-16)',
      'gap: var(--panel-gap, 1rem)',
      'padding-inline: max(var(--space-24), calc((100% - 60rem) / 2))',
    ],
  },
];

test.each(scales)('$name use the tokens of their scale', ({ literals, problem }) => {
  for (const literal of literals) {
    const [property = ''] = literal.split(':');
    expect(tokenValueProblems('card.css', `.card { ${literal}; }`)).toStrictEqual([
      `card.css sets ${property} ${problem}`,
    ]);
  }
});

test.each(scales)('$name keep a token, a zero, and a literal inside a function', ({ tokens }) => {
  for (const token of tokens) {
    expect(tokenValueProblems('card.css', `.card { ${token}; }`)).toStrictEqual([]);
  }
});

test('a literal inside a string stays', () => {
  expect(tokenValueProblems('card.css', '.card { content: "gap: 2rem"; }')).toStrictEqual([]);
});
