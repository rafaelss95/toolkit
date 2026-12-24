import { expect, test } from 'vitest';
import { themeSwitchProblems } from '#source/pages/theme-switch';
import { fixturePage } from '#tests/pages/fixture-page';

const APPLY_THEME = "document.documentElement.dataset.theme = 'dark';";
const COLOR_STYLE =
  '.shop { background: oklch(1 0 0); color: rgb(20 20 20); padding: 20px; } [data-theme="dark"] .shop { background: color-mix(in srgb, black 90%, white); color: oklch(0.95 0 0); }';
const SLOW_STYLE = `${COLOR_STYLE} .shop { transition: background-color 0.25s, color 0.25s; }`;
const TEXTS = '<h1>Grapes</h1><p>Pears</p>';

async function switchProblems(
  style: string,
  content: string,
  action = APPLY_THEME,
): Promise<ReadonlyArray<string>> {
  const page = await fixturePage(
    style,
    `<main class="shop"><button data-part="theme-toggle" type="button"><i>Theme</i></button>${content}</main><script>document.querySelector('button').addEventListener('click', () => { ${action} });</script>`,
    { hasReducedMotion: false },
  );
  return themeSwitchProblems(page);
}

test('a text that meets the color behind it on the way is found with its cause', async () => {
  await expect(switchProblems(SLOW_STYLE, TEXTS)).resolves.toEqual([
    expect.stringMatching(
      /^hides "Grapes", "Pears" for a moment when the theme changes, since the contrast falls to 1\.\d during the transition of \.shop \(background-color, color\), finish the color transitions that the theme starts$/u,
    ),
  ]);
});

test('a text whose surface changes at once is found when only the text takes its time', async () => {
  await expect(
    switchProblems(`${COLOR_STYLE} h1 { transition: color 0.25s; }`, TEXTS),
  ).resolves.toEqual([
    expect.stringMatching(
      /^hides "Grapes" for a moment .* during the transition of h1 \(color\), /u,
    ),
  ]);
});

test('a theme that comes some frames after the press is measured too', async () => {
  const lateAction = `requestAnimationFrame(() => { requestAnimationFrame(() => { ${APPLY_THEME} }); });`;
  await expect(switchProblems(SLOW_STYLE, TEXTS, lateAction)).resolves.toEqual([
    expect.stringMatching(/^hides "Grapes", "Pears" for a moment /u),
  ]);
});

test('a switch that changes every color at once passes', async () => {
  await expect(switchProblems(COLOR_STYLE, TEXTS)).resolves.toEqual([]);
  const finishedAction = `${APPLY_THEME} for (const animation of document.getAnimations()) { animation.finish(); }`;
  await expect(switchProblems(SLOW_STYLE, TEXTS, finishedAction)).resolves.toEqual([]);
});

test('a fade passes where the text stays lighter than its surface or sits on a picture', async () => {
  const bandStyle =
    '.band { background: rgb(20 90 60); color: white; transition: background-color 0.25s; } [data-theme="dark"] .band { background: rgb(10 30 20); }';
  await expect(switchProblems(bandStyle, '<footer class="band">Grapes</footer>')).resolves.toEqual(
    [],
  );
  const pictureStyle = `${SLOW_STYLE} .picture { background: linear-gradient(gold, gold); }`;
  await expect(switchProblems(pictureStyle, '<p class="picture">Grapes</p>')).resolves.toEqual([]);
});

test('what gets another size with the theme is found with what it pushes', async () => {
  const style = '.shop { overflow: auto; } [data-theme="dark"] h1 { padding-bottom: 12px; }';
  const content = `${TEXTS}<section>Figs</section><section>Kiwis</section><a href="/">Home</a>`;
  await expect(switchProblems(style, content)).resolves.toEqual([
    'moves .shop by 12 pixels, h1 by 12 pixels, section by 12 pixels and 2 more when the theme changes, give each part the same size in both themes',
  ]);
});

test('a page that loses its place with the theme is found', async () => {
  const style = '.shop { height: 100vh; overflow: auto; } section { height: 300vh; }';
  await expect(
    switchProblems(
      style,
      '<section>Figs</section>',
      `${APPLY_THEME} document.querySelector('main').scrollTop = 0;`,
    ),
  ).resolves.toEqual([
    expect.stringMatching(
      /^scrolls by \d{3} pixels when the theme changes, keep the place of the visitor$/u,
    ),
  ]);
});

test('the toggle, a drawing, and what moves by itself may move', async () => {
  const style =
    '[data-theme="dark"] i { padding-left: 10px; } [data-theme="dark"] .drawing a { margin-left: 10px; } .floating { animation: float 1s infinite; position: relative; } @keyframes float { to { left: 90px; } }';
  const content =
    '<div aria-hidden="true" class="drawing"><a href="/">Star</a></div><a class="floating" href="/">Leaf</a><a class="ticking" href="/">Clock</a><script>const step = () => { const clock = document.querySelector(".ticking"); clock.style.paddingLeft = (clock.getBoundingClientRect().width + 5) % 300 + "px"; requestAnimationFrame(step); }; requestAnimationFrame(step);</script>';
  await expect(switchProblems(style, content)).resolves.toEqual([]);
});

test('a page without a button for the theme is left alone', async () => {
  const page = await fixturePage(SLOW_STYLE, '<main class="shop"><p>Grapes</p></main>');
  await expect(themeSwitchProblems(page)).resolves.toEqual([]);
});
