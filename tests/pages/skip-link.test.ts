import { expect, test } from 'vitest';
import { skipLinkProblems } from '#source/pages/skip-link';
import { fixturePage } from '#tests/pages/fixture-page';

const HIDDEN_STYLE =
  '.skip { left: 0; position: absolute; top: 0; } .skip:not(:focus) { left: -999px; }';

test('the first Tab shows a link that takes the focus to the content', async () => {
  const page = await fixturePage(
    HIDDEN_STYLE,
    '<a class="skip" href="#content">Skip</a><a href="/">Home</a><main id="content" tabindex="-1"><p>Grapes</p></main>',
  );
  await expect(skipLinkProblems(page)).resolves.toStrictEqual([]);
});

test('a page without the link, with a hidden one, or with one that leads nowhere fails', async () => {
  const main = '<main id="content" tabindex="-1"><p>Grapes</p></main>';
  const missing = await fixturePage('', `<a href="/">Home</a>${main}`);
  await expect(skipLinkProblems(missing)).resolves.toStrictEqual([
    'does not offer a skip link on the first Tab',
  ]);
  const hidden = await fixturePage(
    '.skip { left: -999px; position: absolute; }',
    `<a class="skip" href="#content">Skip</a>${main}`,
  );
  await expect(skipLinkProblems(hidden)).resolves.toStrictEqual([
    'hides the skip link while it has the focus',
  ]);
  const lost = await fixturePage(
    HIDDEN_STYLE,
    '<a class="skip" href="#content">Skip</a><main id="content"><p>Grapes</p></main>',
  );
  await expect(skipLinkProblems(lost)).resolves.toStrictEqual([
    'moves no focus with the skip link, give its target an id and a tabindex of -1',
  ]);
});
