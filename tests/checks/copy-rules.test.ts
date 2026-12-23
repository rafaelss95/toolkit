import { join } from 'node:path';
import { expect, test } from 'vitest';
import { copyProblems } from '#source/checks/copy-rules';
import { defaultConfiguration } from '#source/configuration';

const ROOT = '/repository';
const COPY_TEXT = [
  'export const copy = {',
  "  pages: { home: { title: 'Site Exemplo' } },",
  '  text: {',
  "    grapeHeading: 'Uvas',",
  "    lights_label: 'Luzes',",
  "    sandLabel: 'Areia ❄',",
  "    stoneLabel: 'Pedra',",
  "    towerLabel: 'Árvore © ®',",
  '  } as const,',
  '};',
  '',
].join('\n');

test('visitor copy keys are English camelCase, referenced, and free of icons', () => {
  const sourceTexts = [
    file('source/copy.ts', COPY_TEXT),
    file(
      'src/components/Grape.astro',
      '<h2>{copy.text.grapeHeading}</h2>\n<p>{copy.text.badgeLabel}</p>\n',
    ),
    file(
      'src/scripts/lights.ts',
      'const labels = { lights: \'lights_label\', sand: "sandLabel" };\n',
    ),
    file('src/scripts/tower.ts', 'show(copy.text.towerLabel);\nshow(copy.text.badgeLabel);\n'),
    file('tests/stone.test.ts', 'show(copy.text.stoneLabel);\n'),
  ];
  expect(copyProblems(ROOT, sourceTexts)).toEqual([
    'source/copy.ts text key lights_label must be English camelCase',
    'source/copy.ts has unreferenced text key stoneLabel',
    'source/copy.ts is missing text key badgeLabel referenced in src/components/Grape.astro, src/scripts/tower.ts',
    'source/copy.ts contains an icon character on line 6',
  ]);
});

test('copy text is not concatenated or interpolated', () => {
  const plus = ['show(copy.text.grapeHeading + ', "'!' + name);"].join('');
  const template = ['show(`', '$', '{copy.text.grapeHeading} now`);'].join('');
  const astro = [
    '---',
    `const heading = ${['copy.text.grapeHeading + ', "'!'"].join('')};`,
    '---',
    `<h2 title={${['`', '$', '{copy.text.grapeHeading}`'].join('')}}>{heading}</h2>`,
    `<p>{${['copy.text.grapeHeading + ', 'name'].join('')}}</p>`,
    '<p>{copy.text.grapeHeading}</p>',
    `<script>show(${['copy.text.grapeHeading + ', 'name'].join('')});</script>`,
    '',
  ].join('\n');
  const sourceTexts = [
    file('src/scripts/plus.ts', `${plus}\nshow(1 + 2);\nshow(copy.text.grapeHeading);\n`),
    file('src/scripts/template.ts', `${template}\n`),
    file('src/components/Heading.astro', astro),
  ];
  expect(copyProblems(ROOT, sourceTexts)).toEqual([
    'src/scripts/plus.ts:1 composes copy text, use a source/copy.ts function that takes the value',
    'src/scripts/template.ts:1 composes copy text, use a source/copy.ts function that takes the value',
    'src/components/Heading.astro:2 composes copy text, use a source/copy.ts function that takes the value',
    'src/components/Heading.astro:7 composes copy text, use a source/copy.ts function that takes the value',
    'src/components/Heading.astro:4 composes copy text, use a source/copy.ts function that takes the value',
    'src/components/Heading.astro:5 composes copy text, use a source/copy.ts function that takes the value',
  ]);
});

test('brochure copy keys count as copy and are checked the same way', () => {
  const brochureCopyText = [
    'export const copy = {',
    '  text: {',
    "    grapeHeading: 'Uvas',",
    '  },',
    '} as const;',
    'export const brochureCopy = {',
    '  text: {',
    "    coverTitle: 'Capa',",
    "    coverTitleLine: 'Linha',",
    '  },',
    '} as const;',
    '',
  ].join('\n');
  const template = ['show(`', '$', '{brochureCopy.text.coverTitle} now`);'].join('');
  const sourceTexts = [
    file('source/copy.ts', brochureCopyText),
    file('brochure/build/cover.ts', `show(brochureCopy.text.coverTitleLine);\n${template}\n`),
    file(
      'src/scripts/grape.ts',
      'show(copy.text.grapeHeading);\nshow(brochureCopy.text.backTitle);\n',
    ),
  ];
  const brochureConfiguration = {
    ...defaultConfiguration(),
    copyObjects: ['brochureCopy', 'copy'],
  };
  expect(copyProblems(ROOT, sourceTexts, brochureConfiguration)).toEqual([
    'brochure/build/cover.ts:2 composes copy text, use a source/copy.ts function that takes the value',
    'source/copy.ts is missing text key backTitle referenced in src/scripts/grape.ts',
  ]);
});

test('copy text keeps no placeholders for values', () => {
  const placeholderCopyText = [
    'export const copy = {',
    '  text: {',
    "    grapeHeading: 'Uvas para {name}',",
    '  },',
    '} as const;',
    '',
  ].join('\n');
  const sourceTexts = [
    file('source/copy.ts', placeholderCopyText),
    file('src/scripts/grape.ts', 'show(copy.text.grapeHeading);\n'),
  ];
  expect(copyProblems(ROOT, sourceTexts)).toEqual([
    'source/copy.ts text key grapeHeading has a placeholder, use a function that takes the value',
  ]);
});

test('a count in the copy agrees with its words', () => {
  const countCopyText = [
    'export const copy = { text: {} } as const;',
    'export function grapeCountText(grapeCount: number): string {',
    "  return [String(grapeCount), 'uvas'].join(' ');",
    '}',
    '',
  ].join('\n');
  const sourceTexts = [
    file('source/copy.ts', countCopyText),
    file('src/scripts/grape.ts', 'show(grapeCountText(2));\n'),
  ];
  expect(copyProblems(ROOT, sourceTexts)).toEqual([
    'source/copy.ts writes grapeCount with String(), use countedText or countForm of @rafaelss95/toolkit/counted-text, so the words agree with the count',
  ]);
});

function file(path: string, text: string): SourceTextFixture {
  return { filePath: join(ROOT, path), text };
}

type SourceTextFixture = { filePath: string; text: string };
