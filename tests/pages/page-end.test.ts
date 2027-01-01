import { expect, test } from 'vitest';
import type { PagePlaces } from '#source/pages/part-places';
import { pageEndProblems, pushedProblems } from '#source/pages/page-end';
import { realFramePage } from '#tests/pages/fixture-page';

const STYLE =
  'main { inset: 0 0 var(--lift, 0px); overflow: auto; padding-bottom: var(--room, 0px); position: fixed; } .space { height: 2000px; } .bar { background: gold; bottom: 0; height: 70px; left: 0; position: fixed; right: 0; }';
const BODY = '<main><div class="space"></div><p>Grapes</p></main>';
const BAR = '<footer class="bar">Buy</footer>';
const END_SCRIPT =
  "const main = document.querySelector('main'); const isAtEnd = () => main.scrollHeight - main.clientHeight - main.scrollTop <= 1;";
const tops = { high: 0, low: 40 } as const;

async function endProblems(
  style: string,
  body: string,
  script = '',
): Promise<ReadonlyArray<string>> {
  const page = await realFramePage(
    `${STYLE} ${style}`,
    `${body}<script>${END_SCRIPT} ${script}</script>`,
    { hasReducedMotion: false },
  );
  return pageEndProblems(page);
}

function places(scrollTop: number, top: number): PagePlaces {
  const part = { bottom: 0, isVisible: true, left: 0, name: '.bar', right: 0, top };
  return { parts: [part], scrollTop };
}

test('an end that moves away from the visitor is found', async () => {
  const script =
    "main.addEventListener('scroll', () => { document.documentElement.style.setProperty('--lift', isAtEnd() || main.dataset.end ? '70px' : '0px'); main.toggleAttribute('data-end', isAtEnd()); });";
  await expect(endProblems('', BODY, script)).resolves.toStrictEqual([
    'moves by 70 pixels when a visitor keeps scrolling at its end, keep the room of what enters at the end from the start',
  ]);
});

test('a bar that enters once at the end in room of its own passes', async () => {
  const script =
    "main.addEventListener('scroll', () => { document.querySelector('.bar').hidden = !isAtEnd(); });";
  await expect(
    endProblems(':root { --room: 70px; }', `${BODY}${BAR}`, script),
  ).resolves.toStrictEqual([]);
});

test('a part that jumps on every push is found while the page keeps its place', async () => {
  const script =
    "document.addEventListener('wheel', () => { const bar = document.querySelector('.bar'); bar.style.bottom = isAtEnd() && bar.style.bottom !== '20px' ? '20px' : '0px'; });";
  await expect(
    endProblems(':root { --room: 90px; }', `${BODY}${BAR}`, script),
  ).resolves.toStrictEqual([
    'moves .bar each time a visitor keeps scrolling at its end, decide from the place where the scroll ends',
  ]);
});

test('a list with a scroll of its own that ends up under the pointer is left alone', async () => {
  await expect(
    endProblems(
      '.list { height: 90vh; margin: 0; overflow: auto; }',
      '<main><div class="space"></div><ul class="list"><li class="space">Pears</li></ul></main>',
    ),
  ).resolves.toStrictEqual([]);
});

test('one move after the arrival and a part that moves by itself are left alone', () => {
  const { high, low } = tops;
  const once = [places(0, high), places(0, high), places(0, low), places(0, low)];
  expect(pushedProblems([...once, places(0, low)])).toStrictEqual([]);
  const restlessPlaces = [high, low, high, low, high].map((top) => places(0, top));
  expect(pushedProblems(restlessPlaces)).toStrictEqual([]);
});

test('a fixed bar over the last text is found', async () => {
  await expect(endProblems('', `${BODY}${BAR}`)).resolves.toStrictEqual([
    'keeps "Grapes" under .bar at its end, where no scroll brings it out, leave room below the content for what is fixed there',
  ]);
});

test('a bar that lets the clicks through still covers the last text', async () => {
  await expect(
    endProblems('.bar { pointer-events: none; }', `${BODY}${BAR}`),
  ).resolves.toStrictEqual([expect.stringMatching(/^keeps "Grapes" under \.bar at its end, /u)]);
  const snow = '<canvas class="snow"></canvas>';
  const snowStyle =
    '.snow { height: 100%; inset: 0; pointer-events: none; position: fixed; width: 100%; }';
  await expect(endProblems(snowStyle, `${BODY}${snow}`)).resolves.toStrictEqual([]);
});

test('a fixed text covers what is under its letters, not what is beside them', async () => {
  const style = '.bar { background: none; height: 20px; text-align: right; } p { margin: 0; }';
  await expect(endProblems(style, `${BODY}${BAR}`)).resolves.toStrictEqual([]);
  await expect(
    endProblems(`${style} .bar { text-align: left; }`, `${BODY}${BAR}`),
  ).resolves.toStrictEqual([expect.stringMatching(/^keeps "Grapes" under \.bar at its end, /u)]);
});

test('an empty layer, a notice that closes, and a bar at the top cover nothing', async () => {
  await expect(
    endProblems('.bar { background: none; }', `${BODY}<div class="bar"></div>`),
  ).resolves.toStrictEqual([]);
  await expect(endProblems('.bar { opacity: 0; }', `${BODY}${BAR}`)).resolves.toStrictEqual([]);
  for (const notice of [
    '<div class="bar"><h2>Cookies</h2><button type="button">No</button></div>',
    '<div aria-label="Cookies" class="bar" role="dialog">Cookies</div>',
  ]) {
    await expect(endProblems('', `${BODY}${notice}`)).resolves.toStrictEqual([]);
  }
  await expect(
    endProblems('.bar { bottom: auto; top: 0; }', `${BODY}${BAR}`),
  ).resolves.toStrictEqual([]);
});
