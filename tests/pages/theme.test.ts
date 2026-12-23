import { expect, test } from 'vitest';
import { themeProblems } from '#source/pages/theme';
import { fixturePage } from '#tests/pages/fixture-page';

const style =
  'main { background: white; color: black; } [data-theme="dark"] main { background: black; color: white; }';
const firstThemeScript =
  "const deviceTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';";
const savedThemeScript =
  "document.documentElement.dataset.theme = localStorage.getItem('theme') ?? deviceTheme;";
const toggleBody = '<main><button data-part="theme-toggle" type="button">Theme</button></main>';
const toggleScript =
  "document.querySelector('button').addEventListener('click', () => { const { dataset } = document.documentElement; dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', dataset.theme); });";

function themedBody(scripts: ReadonlyArray<string>): string {
  return `${toggleBody}<script>${scripts.join('\n')}</script>`;
}

test('a first visit follows the device and the choice of the visitor stays', async () => {
  const page = await fixturePage(
    style,
    themedBody([firstThemeScript, savedThemeScript, toggleScript]),
  );
  await expect(themeProblems(page)).resolves.toEqual([]);
});

test('a page without a button for the theme is left alone', async () => {
  const page = await fixturePage(style, '<main></main>');
  await expect(themeProblems(page)).resolves.toEqual([]);
});

test('a page that ignores the device is found', async () => {
  const page = await fixturePage(style, themedBody([toggleScript]));
  await expect(themeProblems(page)).resolves.toEqual([
    'shows the same colors on a first visit, whatever the theme of the device',
  ]);
});

test('a button that does nothing and a choice that is forgotten are found', async () => {
  const broken = await fixturePage(style, themedBody([firstThemeScript, savedThemeScript]));
  await expect(themeProblems(broken)).resolves.toEqual([
    'does not switch to the light theme with its button',
    'does not switch to the dark theme with its button',
  ]);
  const forgetful = await fixturePage(
    style,
    themedBody([
      firstThemeScript,
      'document.documentElement.dataset.theme = deviceTheme;',
      toggleScript,
    ]),
  );
  await expect(themeProblems(forgetful)).resolves.toEqual([
    'forgets the light theme a visitor chose when the page loads again',
    'forgets the dark theme a visitor chose when the page loads again',
  ]);
});
