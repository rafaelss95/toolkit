import { expect, test } from 'vitest';
import { brokenLinkProblems } from '#source/pages/broken-links';
import { emptyPage, fixtureDocument } from '#tests/pages/fixture-page';
import { fixtureSite } from '#tests/pages/fixture-site';

async function linkProblems(links: string): Promise<ReadonlyArray<string>> {
  const address = await fixtureSite({
    '/': { body: fixtureDocument('', `<main id="content">${links}</main>`), type: 'text/html' },
    '/fruits/': {
      body: fixtureDocument(
        '',
        '<h2 id=\'grapes\'>Grapes</h2><h2 id=pears>Pears</h2><h2\n  id="a%b"\n>Half</h2>',
      ),
      type: 'text/html',
    },
  });
  const page = await emptyPage();
  await page.goto(address, { waitUntil: 'load' });
  return brokenLinkProblems(page);
}

test('a link to a page, to a part of it, and to another site passes', async () => {
  await expect(
    linkProblems(
      '<a href="/fruits/">Fruits</a><a href="/fruits/#grapes">Grapes</a><a href="/fruits/#pears">Pears</a><a href="/fruits/#a%b">Half</a><a href="#content">Content</a><a href="https://example.com/nothing">Example</a><a href="mailto:shop@example.com">Write</a>',
    ),
  ).resolves.toStrictEqual([]);
});

test('a link to nothing is found', async () => {
  await expect(
    linkProblems(
      '<a href="/plums/">Plums</a><a aria-label="Melons" href="/fruits/#melons">Go</a><a href="#answers">Answers</a>',
    ),
  ).resolves.toStrictEqual([
    'the link "Plums" leads to /plums/, which does not exist',
    'the link "Melons" leads to #melons of /fruits/, which has no such id',
    'the link "Answers" leads to #answers of /, which has no such id',
  ]);
});

test('a link to a part that a script wrote on the page passes', async () => {
  await expect(
    linkProblems(
      `<a href="#late">Late</a><a href="#maçã">Apple</a><script>for (const name of ['late', 'maçã']) { const part = document.createElement('p'); part.id = name; document.querySelector('main').append(part); }</script>`,
    ),
  ).resolves.toStrictEqual([]);
});
