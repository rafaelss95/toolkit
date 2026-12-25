import { expect, test } from 'vitest';
import { emptyScrollProblems } from '#source/pages/empty-scroll';
import { fixturePage } from '#tests/pages/fixture-page';

const STYLE =
  'main { inset: 0; overflow: auto; position: fixed; } section { height: 700px; } p { margin: 0; } .bar { background: gold; bottom: 0; height: 70px; left: 0; position: fixed; right: 0; }';
const heightsInPixels = { covered: 830, free: 750 } as const;

async function scrollProblems(style: string, content: string): Promise<ReadonlyArray<string>> {
  const page = await fixturePage(`${STYLE} ${style}`, content);
  return emptyScrollProblems(page);
}

test('a page that scrolls only through empty room is found with its numbers', async () => {
  await expect(
    scrollProblems(
      'main { padding-bottom: 300px; }',
      '<main><section><p>Grapes</p></section></main>',
    ),
  ).resolves.toStrictEqual([
    'scrolls by 100 pixels at 1440 by 900 though its content ends at 24 and the screen is free until 900, take away the empty room at its end',
  ]);
});

test('a page passes when it fits, and when its content goes on below the screen', async () => {
  await expect(
    scrollProblems('', '<main><section><p>Grapes</p></section></main>'),
  ).resolves.toStrictEqual([]);
  await expect(
    scrollProblems('section { height: 1600px; }', '<main><section></section><p>Grapes</p></main>'),
  ).resolves.toStrictEqual([]);
});

test('a card counts as content down to its border', async () => {
  await expect(
    scrollProblems(
      '.card { border: 1px solid gold; height: 1500px; }',
      '<main><section class="card"><p>Grapes</p></section></main>',
    ),
  ).resolves.toStrictEqual([]);
});

test('what the page draws without a text of its own counts as content', async () => {
  const style = '.art { border: 0; display: block; height: 1500px; }';
  for (const [artStyle, art] of [
    ['', '<iframe class="art" srcdoc="Map"></iframe>'],
    ['.art::after { content: ""; }', '<div class="art"></div>'],
    ['.art { box-shadow: 0 0 9px gold; }', '<div class="art"></div>'],
    ['', '<div class="art"><template shadowrootmode="open">Figs</template></div>'],
  ] as const) {
    await expect(
      scrollProblems(`${style} ${artStyle}`, `<main><p>Grapes</p>${art}</main>`),
    ).resolves.toStrictEqual([]);
  }
});

test('the room for a fixed bar passes only when the bar would cover the content', async () => {
  const bar = '<footer class="bar">Buy</footer>';
  const content = (height: number): string =>
    `<main><div style="height:${String(height)}px"></div><p>Grapes</p><div style="height:200px"></div></main>${bar}`;
  await expect(scrollProblems('', content(heightsInPixels.covered))).resolves.toStrictEqual([]);
  await expect(scrollProblems('', content(heightsInPixels.free))).resolves.toStrictEqual([
    expect.stringMatching(
      /^scrolls by 74 pixels at 1440 by 900 though its content ends at 774 and the screen is free until 830, /u,
    ),
  ]);
});

test('the room that brings the last text out from under a floating button passes', async () => {
  const style = '.float { bottom: 16px; height: 56px; position: fixed; right: 16px; width: 56px; }';
  const content = `<main><div style="height:${String(heightsInPixels.covered)}px"></div><p>Grapes</p><div style="height:100px"></div></main><button class="float" type="button">Buy</button>`;
  await expect(scrollProblems(`${style} p { text-align: right; }`, content)).resolves.toStrictEqual(
    [],
  );
  await expect(scrollProblems(style, content)).resolves.toStrictEqual([
    expect.stringMatching(/^scrolls by 54 pixels at 1440 by 900 though its content ends at 854 /u),
  ]);
});
