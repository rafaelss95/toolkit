import { expect, test } from 'vitest';
import { accessibilityProblems } from '#source/pages/accessibility';
import { PageTheme } from '#source/pages/page-browser';
import { fixturePage } from '#tests/pages/fixture-page';

const READABLE_STYLE = 'main { background: white; color: black; }';

test('a page that follows the rules has no problem', async () => {
  const page = await fixturePage(READABLE_STYLE, '<main><h1>Grapes</h1><p>Ripe</p></main>');
  await expect(accessibilityProblems(page)).resolves.toStrictEqual([]);
});

test('a control without a name and a faint text are found', async () => {
  const page = await fixturePage(
    `${READABLE_STYLE} p { color: rgb(200 200 200); }`,
    '<main><h1>Grapes</h1><p>Ripe</p><button type="button"></button></main>',
  );
  await expect(accessibilityProblems(page)).resolves.toStrictEqual([
    expect.stringContaining(
      'p fails color-contrast: Element has insufficient color contrast of 1.67',
    ),
    expect.stringContaining('button fails button-name'),
  ]);
});

test('a text at the end of a page that scrolls inside a box is measured too', async () => {
  const page = await fixturePage(
    `${READABLE_STYLE} .scroller { height: 100vh; overflow-y: auto; } .space { height: 300vh; } p { color: rgb(200 200 200); }`,
    '<div class="scroller" tabindex="0"><main><h1>Grapes</h1><div class="space"></div><p>Ripe</p></main></div>',
  );
  await expect(accessibilityProblems(page)).resolves.toStrictEqual([
    expect.stringContaining(
      'p fails color-contrast: Element has insufficient color contrast of 1.67',
    ),
  ]);
});

test('each theme is measured with its own colors', async () => {
  const style = `${READABLE_STYLE} @media (prefers-color-scheme: dark) { main { background: black; } }`;
  const body = '<main><h1>Grapes</h1></main>';
  const light = await fixturePage(style, body, { theme: PageTheme.LIGHT });
  const dark = await fixturePage(style, body, { theme: PageTheme.DARK });
  await expect(accessibilityProblems(light)).resolves.toStrictEqual([]);
  await expect(accessibilityProblems(dark)).resolves.toStrictEqual([
    'h1 has 100% of its letters under a contrast of 3 with the picture behind them',
  ]);
});

test('a text over a gradient is measured against what shows behind its letters', async () => {
  const page = await fixturePage(
    'h1, p { color: white; font-size: 16px; } p { background: linear-gradient(white, rgb(230 230 230)); } h1 { background: linear-gradient(black, rgb(40 40 40)); }',
    '<main><h1>Grapes</h1><p>Ripe</p></main>',
  );
  await expect(accessibilityProblems(page)).resolves.toStrictEqual([
    'p has 100% of its letters under a contrast of 4.5 with the picture behind them',
  ]);
});
