import { expect, test } from 'vitest';
import { svgProblems } from '#source/checks/svg-rules';

test('a public svg is a single svg document', () => {
  expect(svgProblems('/repository', '/repository/public/stone.svg', '<svg></svg>\n')).toStrictEqual(
    [],
  );
  expect(svgProblems('/repository', '/repository/public/stone.svg', '<g></g>')).toStrictEqual([
    'public/stone.svg must contain an <svg> root element',
  ]);
  expect(
    svgProblems('/repository', '/repository/public/stone.svg', '<svg></svg><g>'),
  ).toStrictEqual(['public/stone.svg must end with a closing </svg> tag']);
  expect(
    svgProblems('/repository', '/repository/public/stone.svg', '<svg><!-- x --></svg>'),
  ).toStrictEqual(['public/stone.svg has a comment']);
  expect(svgProblems('/repository', '/repository/src/stone.svg', '<g></g>')).toStrictEqual([]);
});

test.each([
  '<svg><!-- note --></svg>',
  '<!-- note --><svg></svg>',
  '<svg><style>/* note */</style></svg>',
  '<svg><style><![CDATA[.a { fill: red; } /* note */]]></style></svg>',
  '<svg><style><!-- note --></style></svg>',
  '<svg><!-- <![CDATA[ note ]]> --></svg>',
])('a comment in any svg fails: %j', (text) => {
  for (const path of ['public/stone.svg', 'src/assets/stone.svg']) {
    expect(svgProblems('/repository', `/repository/${path}`, text)).toStrictEqual([
      `${path} has a comment`,
    ]);
  }
});

test.each([
  '<svg><text>/* 1 */</text></svg>',
  '<svg><text><![CDATA[<!-- 1 -->]]></text></svg>',
  '<svg><text><![CDATA[<style>/* 1 */</style>]]></text></svg>',
  '<svg><style>.a { content: "/* 1 */"; }</style></svg>',
  '<svg><style><![CDATA[.a { fill: url(/stones/*.svg); }]]></style></svg>',
])('an svg text that looks like a comment passes: %j', (text) => {
  expect(svgProblems('/repository', '/repository/public/stone.svg', text)).toStrictEqual([]);
});
