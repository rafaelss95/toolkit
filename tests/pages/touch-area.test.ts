import { expect, test } from 'vitest';
import { PageScreen } from '#source/pages/page-browser';
import { touchAreaProblems } from '#source/pages/touch-area';
import { fixturePage } from '#tests/pages/fixture-page';

const STYLE =
  'main { padding: 60px 20px; } button { border: 0; display: block; height: 44px; padding: 0; width: 80px; }';

test('a control as tall as a finger passes, and a short or narrow one is found', async () => {
  const page = await fixturePage(
    `${STYLE} .short { height: 30px; } .narrow { width: 16px; }`,
    '<main><button type="button">Buy</button><button class="short" type="button">Share</button><button class="narrow" type="button">i</button></main>',
    { screen: PageScreen.PHONE },
  );
  await expect(touchAreaProblems(page)).resolves.toStrictEqual([
    '"Share" answers a finger on an area 30 pixels tall, and it needs 44',
    '"i" answers a finger on an area 16 pixels wide, and it needs 24',
  ]);
});

test('what covers a control makes its area smaller, and what it adds makes it larger', async () => {
  const page = await fixturePage(
    `${STYLE} p { margin: -10px 0 0; position: relative; } .small { height: 20px; position: relative; } .small::after { content: ""; inset: -12px 0; position: absolute; }`,
    '<main><button type="button">Covered</button><p>Grapes</p><br><button class="small" type="button">Stretched</button></main>',
    { screen: PageScreen.PHONE },
  );
  await expect(touchAreaProblems(page)).resolves.toStrictEqual([
    '"Covered" answers a finger on an area 34 pixels tall, and it needs 44',
  ]);
});

test('a control whose center is covered is measured where it still answers', async () => {
  const page = await fixturePage(
    `${STYLE} .holder { position: relative; } .cover { background: gold; bottom: 0; height: 30px; left: 0; position: absolute; width: 80px; }`,
    '<main><div class="holder"><button type="button">Covered</button><span class="cover"></span></div></main>',
    { screen: PageScreen.PHONE },
  );
  await expect(touchAreaProblems(page)).resolves.toStrictEqual([
    '"Covered" answers a finger on an area 14 pixels tall, and it needs 44',
  ]);
});

test('a round control with a covered center is measured along its longest free line', async () => {
  const page = await fixturePage(
    `${STYLE} .holder { position: relative; } .round { border-radius: 50%; height: 100px; width: 100px; } .cover { background: gold; height: 100px; left: 40px; position: absolute; top: 0; width: 20px; }`,
    '<main><div class="holder"><button class="round" type="button">Round</button><span class="cover"></span></div></main>',
    { screen: PageScreen.PHONE },
  );
  await expect(touchAreaProblems(page)).resolves.toStrictEqual([]);
});

test('a tall strip and a wide strip of one control do not add up', async () => {
  const page = await fixturePage(
    `${STYLE} .strips { clip-path: path("M15 0h20v60h-20z M0 70h100v10h-100z"); height: 100px; width: 100px; }`,
    '<main><button class="strips" type="button">Strips</button></main>',
    { screen: PageScreen.PHONE },
  );
  await expect(touchAreaProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(
      /^"Strips" answers a finger on an area \d+ pixels wide, and it needs 24$/u,
    ),
  ]);
});

test('a link inside a sentence and a hidden control are left out', async () => {
  const page = await fixturePage(
    `${STYLE} .hidden { height: 10px; opacity: 0; }`,
    '<main><p>Read about <a href="/grapes">grapes</a> first.</p><button class="hidden" type="button">Hidden</button></main>',
    { screen: PageScreen.PHONE },
  );
  await expect(touchAreaProblems(page)).resolves.toStrictEqual([]);
});
