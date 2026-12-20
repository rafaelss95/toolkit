import { expect, test } from 'vitest';
import { largeLettersProblems } from '#source/pages/large-letters';
import { fixturePage } from '#tests/pages/fixture-page';

const ROW_STYLE =
  '.row { display: flex; font: 16px/1.5 monospace; gap: 8px; white-space: nowrap; }';

test('a page that wraps and a row that scrolls keep every control within reach', async () => {
  const page = await fixturePage(
    `${ROW_STYLE} .wrapping { flex-wrap: wrap; } .scrolling { overflow-x: auto; } .hidden { clip-path: inset(50%); position: fixed; left: -500px; }`,
    '<a class="hidden" href="#top">Skip</a><main><div class="row wrapping"><a href="#one">Ripe grapes</a><a href="#two">Sweet plums</a></div><div class="row scrolling"><a href="#one">Ripe grapes</a><a href="#two">Sweet plums</a><a href="#three">Green pears</a></div></main>',
  );
  await expect(largeLettersProblems(page)).resolves.toEqual([]);
});

test('a control that leaves the screen and a bar that gets too full are found', async () => {
  const page = await fixturePage(
    `${ROW_STYLE} .bar { bottom: 0; left: 0; overflow: hidden; position: fixed; width: 100%; }`,
    '<main><div class="row"><a href="#one">Ripe grapes</a><button>Sweet plums</button></div></main><div class="row bar">All the fruit for 29 coins</div>',
  );
  await expect(largeLettersProblems(page)).resolves.toEqual([
    '"Sweet plums" leaves the screen with letters twice as large at 360 pixels',
    '"All the fruit for 29 coins" leaves the screen with letters twice as large at 360 pixels',
  ]);
});
