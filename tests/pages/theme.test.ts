import { expect, test } from 'vitest';
import { themeProblems } from '#source/pages/theme';
import { fixturePage } from '#tests/pages/fixture-page';

const STYLE =
  'main { background: white; color: black; } [data-theme="dark"] main { background: black; color: white; }';
const FIRST_THEME_SCRIPT =
  "const deviceTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';";
const SAVED_THEME_SCRIPT =
  "document.documentElement.dataset.theme = localStorage.getItem('theme') ?? deviceTheme;";
const TOGGLE_BODY = '<main><button data-part="theme-toggle" type="button">Theme</button></main>';
const TOGGLE_SCRIPT =
  "document.querySelector('button').addEventListener('click', () => { const { dataset } = document.documentElement; dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', dataset.theme); });";

function themedBody(scripts: ReadonlyArray<string>): string {
  return `${TOGGLE_BODY}<script>${scripts.join('\n')}</script>`;
}

test('a first visit follows the device and the choice of the visitor stays', async () => {
  const page = await fixturePage(
    STYLE,
    themedBody([FIRST_THEME_SCRIPT, SAVED_THEME_SCRIPT, TOGGLE_SCRIPT]),
  );
  await expect(themeProblems(page)).resolves.toStrictEqual([]);
});

test('a page without a button for the theme is left alone', async () => {
  const page = await fixturePage(STYLE, '<main></main>');
  await expect(themeProblems(page)).resolves.toStrictEqual([]);
});

test('a page that ignores the device is found', async () => {
  const page = await fixturePage(STYLE, themedBody([TOGGLE_SCRIPT]));
  await expect(themeProblems(page)).resolves.toStrictEqual([
    'shows the same colors on a first visit, whatever the theme of the device',
  ]);
});

test('a button that does nothing and a choice that is forgotten are found', async () => {
  const broken = await fixturePage(STYLE, themedBody([FIRST_THEME_SCRIPT, SAVED_THEME_SCRIPT]));
  await expect(themeProblems(broken)).resolves.toStrictEqual([
    'does not switch to the light theme with its button',
    'does not switch to the dark theme with its button',
  ]);
  const forgetful = await fixturePage(
    STYLE,
    themedBody([
      FIRST_THEME_SCRIPT,
      'document.documentElement.dataset.theme = deviceTheme;',
      TOGGLE_SCRIPT,
    ]),
  );
  await expect(themeProblems(forgetful)).resolves.toStrictEqual([
    'forgets the light theme a visitor chose when the page loads again',
    'forgets the dark theme a visitor chose when the page loads again',
  ]);
});
