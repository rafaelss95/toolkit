import { expect, test } from 'vitest';
import { textFitProblems } from '#source/pages/text-fit';
import { fixturePage, realFramePage } from '#tests/pages/fixture-page';

const TAG_STYLE = '.tag { background: silver; display: block; white-space: nowrap; }';

test('a text that wraps fits its box on every phone', async () => {
  const page = await fixturePage(
    '.tag { background: silver; }',
    '<main><p class="tag">Grapes picked this morning in the valley</p></main>',
  );
  await expect(textFitProblems(page)).resolves.toStrictEqual([]);
});

test('a text that only fits with normal letters is found', async () => {
  const roomy = await fixturePage(
    `${TAG_STYLE} .tag { font: 20px/1.5 monospace; width: 200px; }`,
    '<main><p class="tag">Ripe grapes</p></main>',
  );
  await expect(textFitProblems(roomy)).resolves.toStrictEqual([]);
  const tight = await fixturePage(
    `${TAG_STYLE} .tag { font: 20px/1.5 monospace; width: 140px; }`,
    '<main><p class="tag">Ripe grapes</p></main>',
  );
  await expect(textFitProblems(tight)).resolves.toStrictEqual([
    '"Ripe grapes" leaves its box with letters 1.3 times as large at 320 pixels',
    '"Ripe grapes" leaves its box with letters 1.3 times as large at 360 pixels',
    '"Ripe grapes" leaves its box with letters 1.3 times as large at 390 pixels',
    '"Ripe grapes" leaves its box with letters 1.3 times as large at 768 pixels',
  ]);
});

test('a text that a script writes after the load grows with the others', async () => {
  const script = [
    "const main = document.querySelector('main');",
    'let frameCount = 0;',
    'const draw = () => {',
    '  frameCount += 1;',
    '  if (frameCount < 40) { requestAnimationFrame(draw); return; }',
    '  main.innerHTML = \'<p class="tag">Ripe grapes</p>\';',
    "  main.ariaBusy = 'false';",
    '};',
    'draw();',
  ].join('\n');
  const page = await realFramePage(
    `${TAG_STYLE} .tag { font: 20px/1.5 monospace; width: 140px; }`,
    `<main aria-busy="true"></main><script>${script}</script>`,
  );
  await expect(textFitProblems(page)).resolves.toContain(
    '"Ripe grapes" leaves its box with letters 1.3 times as large at 320 pixels',
  );
});

test('a table that scrolls sideways in its frame passes, and one that is cut does not', async () => {
  const style =
    '.frame { background: silver; } td { font: 20px/1.5 monospace; min-width: 500px; white-space: nowrap; }';
  const table = '<table><tr><td>Grapes</td><td>Pears of the valley</td></tr></table>';
  const body = `<main><div class="frame">${table}</div></main>`;
  const scrolling = await fixturePage(`${style} .frame { overflow-x: auto; }`, body);
  await expect(textFitProblems(scrolling)).resolves.toStrictEqual([]);
  const cut = await fixturePage(`${style} .frame { overflow-x: hidden; }`, body);
  await expect(textFitProblems(cut)).resolves.toContain(
    '"Pears of the valley" leaves its box with normal letters at 320 pixels',
  );
});

test('a word that a narrow column splits into many lines is found', async () => {
  const style =
    'td { font: 20px/1.5 monospace; overflow-wrap: anywhere; } @media (width > 700px) { td { display: block; width: 68px; } }';
  const page = await fixturePage(
    style,
    '<main><table><tr><td>pears@valley.test and grapes</td></tr></table></main>',
  );
  await expect(textFitProblems(page)).resolves.toStrictEqual([
    '"pears@valley.test" is split into 4 lines with normal letters at 768 pixels, give it more room',
    '"pears@valley.test" is split into 5 lines with letters 1.3 times as large at 768 pixels, give it more room',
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
  await expect(textFitProblems(scrolling)).resolves.toStrictEqual([]);
  const closed = await fixturePage(`${style} .tag { height: 0; }`, body);
  await expect(textFitProblems(closed)).resolves.toStrictEqual([]);
});

test('a choice that ends in an ellipsis passes when its control opens the list that shows it', async () => {
  const style = `${TAG_STYLE} .tag { overflow: hidden; text-overflow: ellipsis; width: 60px; }`;
  const choice = '<span class="tag">Grapes of the valley</span>';
  const opener = await fixturePage(
    style,
    `<main><button aria-haspopup="menu" type="button">${choice}</button></main>`,
  );
  await expect(textFitProblems(opener)).resolves.toStrictEqual([]);
  const button = await fixturePage(style, `<main><button type="button">${choice}</button></main>`);
  await expect(textFitProblems(button)).resolves.toContain(
    '"Grapes of the valley" leaves its box with normal letters at 320 pixels',
  );
});
