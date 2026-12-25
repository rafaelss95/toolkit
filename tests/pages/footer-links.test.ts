import { expect, test } from 'vitest';
import { footerLinkProblems } from '#source/pages/footer-links';
import { fixturePage } from '#tests/pages/fixture-page';

async function footerProblems(footer: string): Promise<ReadonlyArray<string>> {
  return footerLinkProblems(await fixturePage('', `<footer>${footer}</footer>`));
}

test('a footer starts with the home page and follows the alphabet', async () => {
  await expect(
    footerProblems(
      '<ul><li><a href="/">Start</a></li><li><a href="/#answers">Answers</a></li><li><a href="/privacy/">Privacy</a></li></ul><nav><a href="/menu/">Menu</a></nav><ul><li><a href="/fruits/">Fruits</a><ul><li><a href="/grapes/">Grapes</a></li><li><a href="/pears/">Pears</a></li></ul></li><li><a href="/help/">Help</a></li></ul><nav><a href="https://example.com/">Example</a><a href="https://example.org/">Other</a></nav>',
    ),
  ).resolves.toStrictEqual([]);
});

test('a list of links in another order is found', async () => {
  await expect(
    footerProblems(
      '<ul><li><a href="/contact/">Contact</a></li><li><a href="/">Start</a></li><li><a href="/answers/">Answers</a></li></ul><nav><a href="/pears/">Pears</a><a href="/grapes/">Grapes</a></nav>',
    ),
  ).resolves.toStrictEqual([
    'the footer lists Contact, Start, Answers, put the link to the home page first and the others in alphabetical order: Start, Answers, Contact',
    'the footer lists Pears, Grapes, put the link to the home page first and the others in alphabetical order: Grapes, Pears',
  ]);
});
