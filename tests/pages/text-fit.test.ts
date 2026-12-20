import { expect, test } from 'vitest';
import { textFitProblems } from '#source/pages/text-fit';
import { fixturePage } from '#tests/pages/fixture-page';

const TAG_STYLE = '.tag { background: silver; display: block; white-space: nowrap; }';

test('a text that wraps fits its box on every phone', async () => {
  const page = await fixturePage(
    '.tag { background: silver; }',
    '<main><p class="tag">Grapes picked this morning in the valley</p></main>',
  );
  await expect(textFitProblems(page)).resolves.toEqual([]);
});

test('a text that only fits with normal letters is found', async () => {
  const roomy = await fixturePage(
    `${TAG_STYLE} .tag { font: 20px/1.5 monospace; width: 200px; }`,
    '<main><p class="tag">Ripe grapes</p></main>',
  );
  await expect(textFitProblems(roomy)).resolves.toEqual([]);
  const tight = await fixturePage(
    `${TAG_STYLE} .tag { font: 20px/1.5 monospace; width: 140px; }`,
    '<main><p class="tag">Ripe grapes</p></main>',
  );
  await expect(textFitProblems(tight)).resolves.toEqual([
    '"Ripe grapes" leaves its box with letters 1.3 times as large at 320 pixels',
    '"Ripe grapes" leaves its box with letters 1.3 times as large at 360 pixels',
    '"Ripe grapes" leaves its box with letters 1.3 times as large at 390 pixels',
  ]);
});

test('a line that a box of fixed height cuts is found, and a box that scrolls is not', async () => {
  const body = '<main><p class="tag">Ripe grapes picked this morning in the valley</p></main>';
  const style = '.tag { background: silver; font: 20px/1.5 monospace; overflow: hidden; }';
  const cut = await fixturePage(`${style} .tag { height: 30px; }`, body);
  await expect(textFitProblems(cut)).resolves.toContain(
    '"Ripe grapes picked this morning in the valley" leaves its box with normal letters at 320 pixels',
  );
  const scrolling = await fixturePage(`${style} .tag { height: 30px; overflow: auto; }`, body);
  await expect(textFitProblems(scrolling)).resolves.toEqual([]);
  const closed = await fixturePage(`${style} .tag { height: 0; }`, body);
  await expect(textFitProblems(closed)).resolves.toEqual([]);
});
