import { expect, test } from 'vitest';
import { keyNumberProblems } from '#source/checks/key-number-rules';

function problems(path: string, lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return keyNumberProblems('/repository', `/repository/${path}`, [...lines, ''].join('\n'));
}

test('a numeric constant that only fills one object property is written on the key', () => {
  const lines = [
    'const PAGE_WIDTH_IN_PIXELS = 720;',
    'const SCROLL_OFFSET_IN_PIXELS = -50;',
    "const SETTINGS_KEY = 'settings';",
    'let changingWidth = 4;',
    'await page.setViewportSize({ height: 900, width: PAGE_WIDTH_IN_PIXELS });',
    'scroll({ [SETTINGS_KEY]: true, top: SCROLL_OFFSET_IN_PIXELS });',
    'resize({ width: changingWidth });',
  ];
  expect(problems('tests/browser/viewport.spec.ts', lines)).toStrictEqual([
    'tests/browser/viewport.spec.ts names PAGE_WIDTH_IN_PIXELS only for the width key, write 720 on the key instead',
    'tests/browser/viewport.spec.ts names SCROLL_OFFSET_IN_PIXELS only for the top key, write -50 on the key instead',
  ]);
});

test('a numeric constant used in arithmetic, passed, compared, as a default, in a template string, twice, or exported stays', () => {
  const lines = [
    'const BORDER_IN_PIXELS = 2;',
    'const COLUMN_INDEX = 3;',
    'const DELAY_IN_MILLISECONDS = 300;',
    'const GAP_IN_PIXELS = 8;',
    'const LIMIT_COUNT = 3;',
    'const PADDING_IN_PIXELS = 4;',
    'const RADIUS_IN_PIXELS = 6;',
    'const SIZE_IN_PIXELS = 12;',
    'const TOTAL_IN_PIXELS = 10;',
    'export const WIDTH_IN_PIXELS = 720;',
    'declare const HEIGHT_IN_PIXELS: number;',
    'wait(DELAY_IN_MILLISECONDS);',
    'const frame = { inner: SIZE_IN_PIXELS - BORDER_IN_PIXELS };',
    'const isFull = count > LIMIT_COUNT;',
    'function pad(size = PADDING_IN_PIXELS): number {',
    '  return size;',
    '}',
    `const corner = \`\${String(RADIUS_IN_PIXELS)}px\`;`,
    'const spacing = { column: GAP_IN_PIXELS, row: GAP_IN_PIXELS };',
    'const box = { height: HEIGHT_IN_PIXELS, width: WIDTH_IN_PIXELS };',
    "const columns = { [COLUMN_INDEX]: 'name', TOTAL_IN_PIXELS };",
  ];
  expect(problems('source/sizes.ts', lines)).toStrictEqual([]);
});

test('an enum member, a property name, or a member read with the same name is not a use', () => {
  const lines = [
    'const HEIGHT_IN_PIXELS = 40;',
    'enum Size {',
    '  HEIGHT_IN_PIXELS = 1,',
    '}',
    'const sizes = { HEIGHT_IN_PIXELS: Size.HEIGHT_IN_PIXELS, tall: HEIGHT_IN_PIXELS };',
  ];
  expect(problems('source/sizes.ts', lines)).toStrictEqual([
    'source/sizes.ts names HEIGHT_IN_PIXELS only for the tall key, write 40 on the key instead',
  ]);
});

test('a frontmatter constant that only fills one attribute or one property is written on the key', () => {
  const lines = [
    '---',
    "import Chart from '#components/Chart.astro';",
    'const CHECK_STROKE_WIDTH_IN_PIXELS = 3;',
    'const CHART_GAP_IN_PIXELS = 8;',
    'const HEADING_LEVEL_NUMBER = 2;',
    'const PHOTO_QUALITY_PERCENT = 70;',
    'const image = await getImage({ quality: PHOTO_QUALITY_PERCENT, src: photo });',
    '---',
    '<svg><path stroke-width={CHECK_STROKE_WIDTH_IN_PIXELS} /></svg>',
    "<Chart options={{ 'aria-level': HEADING_LEVEL_NUMBER, gap: CHART_GAP_IN_PIXELS }} />",
    '<p>{labels.CHECK_STROKE_WIDTH_IN_PIXELS}</p>',
  ];
  expect(problems('src/components/Check.astro', lines)).toStrictEqual([
    'src/components/Check.astro names CHECK_STROKE_WIDTH_IN_PIXELS only for the stroke-width key, write 3 on the key instead',
    'src/components/Check.astro names CHART_GAP_IN_PIXELS only for the gap key, write 8 on the key instead',
    'src/components/Check.astro names HEADING_LEVEL_NUMBER only for the aria-level key, write 2 on the key instead',
    'src/components/Check.astro names PHOTO_QUALITY_PERCENT only for the quality key, write 70 on the key instead',
  ]);
});

test('a frontmatter constant used anywhere else in the template stays', () => {
  const lines = [
    '---',
    'const COLUMN_COUNT = 3;',
    'const GAP_IN_PIXELS = 8;',
    'const HEIGHT_IN_PIXELS = 40;',
    'const LIMIT_COUNT = 5;',
    'const OFFSET_IN_PIXELS = 4;',
    'const ROW_COUNT = 2;',
    'const SIZE_IN_PIXELS = 24;',
    'const WIDTH_IN_PIXELS = 720;',
    '---',
    '<div data-columns={COLUMN_COUNT}>{COLUMN_COUNT}</div>',
    '<rect height={HEIGHT_IN_PIXELS * 2} width={WIDTH_IN_PIXELS} />',
    '<span data-width={WIDTH_IN_PIXELS} />',
    '<p>{items.length > LIMIT_COUNT && <span />}</p>',
    '<Grid {SIZE_IN_PIXELS} />',
    '<Chart options={{ GAP_IN_PIXELS, [OFFSET_IN_PIXELS]: true, 1: ROW_COUNT }} />',
    '<p>{sizes.SIZE_IN_PIXELS}</p>',
  ];
  expect(problems('src/components/Grid.astro', lines)).toStrictEqual([]);
});

test('a numeric constant that only fills one JSX attribute is written on the attribute', () => {
  const lines = [
    'const ICON_WIDTH_IN_PIXELS = 24;',
    'const ROW_COUNT = 3;',
    'export const icon = <Icon width={ICON_WIDTH_IN_PIXELS}>{ROW_COUNT}</Icon>;',
  ];
  expect(problems('src/components/Icon.tsx', lines)).toStrictEqual([
    'src/components/Icon.tsx names ICON_WIDTH_IN_PIXELS only for the width key, write 24 on the key instead',
  ]);
});

test('a constant of a client script is read without the template', () => {
  const lines = [
    '<div data-part="card"></div>',
    '<script>',
    '  const DURATION_IN_MILLISECONDS = 300;',
    '  card.animate([], { duration: DURATION_IN_MILLISECONDS });',
    '</script>',
  ];
  expect(problems('src/components/Card.astro', lines)).toStrictEqual([
    'src/components/Card.astro names DURATION_IN_MILLISECONDS only for the duration key, write 300 on the key instead',
  ]);
});

test('only scripts and components in the project folders are read', () => {
  const scriptLines = ['const WIDTH_IN_PIXELS = 720;', 'resize({ width: WIDTH_IN_PIXELS });'];
  const componentLines = [
    '---',
    'const WIDTH_IN_PIXELS = 720;',
    '---',
    '<rect width={WIDTH_IN_PIXELS} />',
  ];
  expect(problems('brochure/build/cover.ts', scriptLines)).toStrictEqual([]);
  expect(problems('playwright.config.ts', scriptLines)).toStrictEqual([]);
  expect(problems('src/styles/theme.css', scriptLines)).toStrictEqual([]);
  expect(problems('src/sections/Hero.astro', componentLines)).toStrictEqual([
    'src/sections/Hero.astro names WIDTH_IN_PIXELS only for the width key, write 720 on the key instead',
  ]);
  expect(
    problems('src/components/Open.astro', ['---', 'const WIDTH_IN_PIXELS = 720;', '<rect />']),
  ).toStrictEqual([]);
});
