import { parse } from 'postcss';

const INNERMOST_GROUP_PATTERN = /\([^()]*\)/gu;
const LENGTH_PATTERN = /(?<![\w.-])-?\d*\.?\d+(?:em|px|rem)\b/u;
const tokenScales = [
  {
    literal: 'a time',
    literalPattern: /(?<![\w.-])-?\d*\.?\d+m?s\b/u,
    propertyPattern: /^(?:animation|transition)(?:-delay|-duration)?$/u,
    token: 'a duration token such as var(--duration-250)',
  },
  {
    literal: 'a length',
    literalPattern: LENGTH_PATTERN,
    propertyPattern: /^(?:font-size|--[a-z-]+-font-size)$/u,
    token: 'a font size token such as var(--font-size-16)',
  },
  {
    literal: 'a number',
    literalPattern: /(?<![\w.-])-?\d*[1-9]\d*/u,
    propertyPattern: /^(?:z-index|--[a-z-]+-layer)$/u,
    token: 'a layer token such as var(--layer-raised)',
  },
  {
    literal: 'a length',
    literalPattern: LENGTH_PATTERN,
    propertyPattern: /^letter-spacing$/u,
    token: 'a letter spacing token such as var(--letter-spacing-wide)',
  },
  {
    literal: 'a number',
    literalPattern: /(?<![\w.-])-?\d*\.?\d+/u,
    propertyPattern: /^(?:line-height|--[a-z-]+-line-height)$/u,
    token: 'a line height token such as var(--line-height-normal)',
  },
  {
    literal: 'a length',
    literalPattern: LENGTH_PATTERN,
    propertyPattern: /^(?:border(?:-[a-z]+)*-radius|--[a-z-]+-radius)$/u,
    token: 'a radius token such as var(--radius-16)',
  },
  {
    literal: 'a length',
    literalPattern: LENGTH_PATTERN,
    propertyPattern: /^(?:(?:row-|column-)?gap|padding(?:-[a-z]+)*|--[a-z-]+-(?:gap|pad))$/u,
    token: 'a spacing token such as var(--space-16)',
  },
] as const;

export function tokenValueProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walkDecls(({ prop, value }) => {
    for (const { literal, literalPattern, propertyPattern, token } of tokenScales) {
      if (!propertyPattern.test(prop) || !literalPattern.test(topLevelValue(value))) {
        continue;
      }
      problems.push(`${filePath} sets ${prop} with ${literal}, use ${token}`);
    }
  });
  return problems;
}

function topLevelValue(value: string): string {
  const outerValue = value.replaceAll(INNERMOST_GROUP_PATTERN, '');
  return outerValue === value ? value : topLevelValue(outerValue);
}
