import { expect, test } from 'vitest';
import { svgProblems } from '#source/checks/svg-rules';

test('a public svg is a single svg document', () => {
  expect(svgProblems('/repository', '/repository/public/stone.svg', '<svg></svg>\n')).toEqual([]);
  expect(svgProblems('/repository', '/repository/public/stone.svg', '<g></g>')).toEqual([
    'public/stone.svg must contain an <svg> root element',
  ]);
  expect(svgProblems('/repository', '/repository/public/stone.svg', '<svg></svg><g>')).toEqual([
    'public/stone.svg must end with a closing </svg> tag',
  ]);
  expect(
    svgProblems('/repository', '/repository/public/stone.svg', '<svg><!-- x --></svg>'),
  ).toEqual(['public/stone.svg has a comment']);
  expect(svgProblems('/repository', '/repository/src/stone.svg', '<g></g>')).toEqual([]);
});
