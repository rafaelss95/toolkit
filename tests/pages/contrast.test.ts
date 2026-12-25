import { expect, test } from 'vitest';
import { contrastProblem } from '#source/pages/contrast';
import { fixturePage } from '#tests/pages/fixture-page';

const GRAY_GRADIENT = 'linear-gradient(rgb(140 140 140), rgb(142 142 142))';
const BAR_OVERLAP_IN_PIXELS = 16;

test('a large text needs less contrast than a small one', async () => {
  const page = await fixturePage(
    `p { background: ${GRAY_GRADIENT}; color: white; } .large { font-size: 30px; }`,
    '<main><p class="large">Grapes</p><p class="small">Ripe</p></main>',
  );
  await expect(contrastProblem(page, '.large')).resolves.toBeNull();
  await expect(contrastProblem(page, '.small')).resolves.toBe(
    '.small has 100% of its letters under a contrast of 4.5 with the picture behind them',
  );
});

test('the opacity of a parent makes the letters fainter', async () => {
  const page = await fixturePage(
    'main { background: linear-gradient(white, white); } div { opacity: 0.3; } p { color: black; }',
    '<main><div><p>Ripe</p></div></main>',
  );
  await expect(contrastProblem(page, 'p')).resolves.toContain('p has 100% of its letters');
});

test('only the part of the picture behind the letters counts', async () => {
  const page = await fixturePage(
    'p { background: linear-gradient(to right, black 50%, white 50%); color: white; width: 400px; }',
    '<main><p>Ripe</p></main>',
  );
  await expect(contrastProblem(page, 'p')).resolves.toBeNull();
});

test('an icon beside the letters does not count, and a drawing behind them does', async () => {
  const drawing =
    '<svg preserveAspectRatio="none" viewBox="0 0 10 10"><path d="M0 0h10v10H0z" fill="currentColor"/><path d="M5 1l4 4l-4 4l-4 -4z" fill="black"/></svg>';
  const style =
    'main { background: linear-gradient(white, white); } p { color: rgb(100 100 100); position: relative; z-index: 0; } svg { height: 20px; width: 20px; }';
  const beside = await fixturePage(style, `<main><p>${drawing} Ripe</p></main>`);
  await expect(contrastProblem(beside, 'p')).resolves.toBeNull();
  const wrapped = await fixturePage(
    `${style} p { width: 60px; }`,
    `<main><p>${drawing} Ripe grapes of the valley</p></main>`,
  );
  await expect(contrastProblem(wrapped, 'p')).resolves.toBeNull();
  const behind = await fixturePage(
    `${style} svg { height: 80px; left: -100px; position: absolute; top: -20px; width: 400px; z-index: -1; }`,
    `<main><p>${drawing} Ripe</p></main>`,
  );
  await expect(contrastProblem(behind, 'p')).resolves.toContain('of its letters');
  const band = await fixturePage(
    `${style} svg { bottom: 6px; height: 6px; left: 0; position: absolute; width: 400px; z-index: -1; }`,
    `<main><p><i>${drawing}</i> Ripe</p></main>`,
  );
  await expect(contrastProblem(band, 'p')).resolves.toContain('of its letters');
});

test('the faint edge of a letter counts only as much as it covers', async () => {
  const page = await fixturePage(
    'main { background: black; padding: 10.5px; } p { align-items: center; background: linear-gradient(silver, silver); border-radius: 9px; color: black; display: inline-flex; font-size: 9px; font-weight: 600; height: 18px; justify-content: center; line-height: 1; margin: 0; width: 18px; }',
    '<main><p>OW</p></main>',
  );
  await expect(contrastProblem(page, 'p')).resolves.toBeNull();
});

test('a bar that stays at the top and covers part of the letters does not count', async () => {
  const page = await fixturePage(
    'main { background: linear-gradient(white, white); height: 2000px; } p { color: rgb(100 100 100); margin: 0; } .bar { background: rgb(0 0 0 / 50%); height: 29.5px; position: sticky; top: 0; }',
    '<main><div class="bar"></div><p>Ripe grapes</p></main>',
  );
  await page.mouse.wheel(0, BAR_OVERLAP_IN_PIXELS);
  await expect(contrastProblem(page, 'p')).resolves.toBeNull();
});

test('the shadow of a floating notice does not count, and a fixed background does', async () => {
  const body = '<div class="fixed"></div><main><p>Ripe grapes</p></main>';
  const floating = await fixturePage(
    'main { background: linear-gradient(white, white); } p { color: rgb(100 100 100); padding: 20px; } .fixed { background: white; box-shadow: 0 0 60px 30px black; height: 60px; left: 120px; position: fixed; top: 10px; width: 200px; }',
    body,
  );
  await expect(contrastProblem(floating, 'p')).resolves.toBeNull();
  await floating.addStyleTag({ content: '.fixed { pointer-events: none; }' });
  await expect(contrastProblem(floating, 'p')).resolves.toBeNull();
  await floating.addStyleTag({
    content:
      '.fixed { pointer-events: auto; } .flakes { inset: 0; pointer-events: none; position: fixed; }',
  });
  await floating.evaluate(() => {
    const flakes = document.createElement('div');
    flakes.className = 'flakes';
    document.body.append(flakes);
  });
  await expect(contrastProblem(floating, 'p')).resolves.toBeNull();
  const behind = await fixturePage(
    'main { position: relative; } p { color: white; } .fixed { background: linear-gradient(white, silver); inset: 0; position: fixed; }',
    body,
  );
  await expect(contrastProblem(behind, 'p')).resolves.toContain('p has 100% of its letters');
});

test('a notice whose shape only covers the last lines of a text does not count', async () => {
  const page = await fixturePage(
    'main { background: linear-gradient(white, white); } p { color: rgb(100 100 100); line-height: 40px; width: 120px; } .fixed { background: rgb(0 0 0 / 60%); clip-path: polygon(0 60%, 100% 60%, 100% 100%, 0 100%); height: 120px; left: 8px; position: fixed; top: 16px; width: 120px; }',
    '<div class="fixed"></div><main><p>Ripe grapes fill the whole basket</p></main>',
  );
  await expect(contrastProblem(page, 'p')).resolves.toBeNull();
});

test('the letters of a field are measured against a fixed background', async () => {
  const page = await fixturePage(
    'main { position: relative; } input { background: none; border: 0; color: white; font-size: 16px; } .fixed { background: linear-gradient(black, black); inset: 0; position: fixed; }',
    '<div class="fixed"></div><main><input aria-label="Fruit" value="Ripe grapes" /></main>',
  );
  await expect(contrastProblem(page, 'input')).resolves.toBeNull();
});

test('a text that does not show is not measured', async () => {
  const page = await fixturePage(
    '.hidden { display: none; } .clear { color: transparent; }',
    '<main><p class="hidden">Ripe</p><p class="clear">Ripe</p></main>',
  );
  await expect(contrastProblem(page, '.hidden')).resolves.toBeNull();
  await expect(contrastProblem(page, '.clear')).resolves.toBeNull();
});
