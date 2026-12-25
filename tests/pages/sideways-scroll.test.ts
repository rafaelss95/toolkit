import { expect, test } from 'vitest';
import { sidewaysScrollProblems } from '#source/pages/sideways-scroll';
import { fixturePage, realFramePage } from '#tests/pages/fixture-page';

test('a page that only scrolls down has no problem', async () => {
  const page = await fixturePage('p { height: 3000px; }', '<main><p>Grapes</p></main>');
  await expect(sidewaysScrollProblems(page)).resolves.toStrictEqual([]);
});

test('a box wider than the screen is found, also inside the scroller of the page', async () => {
  const style = '.wide { width: 340px; } .scroller { height: 100vh; overflow-y: auto; }';
  const expected = ['scrolls sideways by 20 pixels at 320 pixels wide'];
  const page = await fixturePage(style, '<main><p class="wide">Grapes</p></main>');
  await expect(sidewaysScrollProblems(page)).resolves.toStrictEqual(expected);
  const inside = await fixturePage(
    style,
    '<div class="scroller"><main><p class="wide">Grapes</p></main></div>',
  );
  await expect(sidewaysScrollProblems(inside)).resolves.toStrictEqual(expected);
});

test('a row that scrolls on its own is not the page', async () => {
  const page = await fixturePage(
    '.row { overflow-x: auto; } .wide { width: 2500px; }',
    '<main><div class="row"><p class="wide">Grapes</p></div></main>',
  );
  await expect(sidewaysScrollProblems(page)).resolves.toStrictEqual([]);
});

test('a page that draws itself again for the new width is waited for', async () => {
  const page = await realFramePage(
    'p { width: 340px; }',
    "<main><p>Grapes</p></main><script>addEventListener('resize', () => { requestAnimationFrame(() => { document.querySelector('p').style.width = innerWidth < 600 ? '300px' : ''; }); });</script>",
  );
  await expect(sidewaysScrollProblems(page)).resolves.toStrictEqual([]);
});
