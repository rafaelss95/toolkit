import type { Page } from '@playwright/test';
import { expect, test } from 'vitest';
import { returnPlaceProblems } from '#source/pages/return-place';
import { emptyPage, fixtureDocument } from '#tests/pages/fixture-page';
import { fixtureSite } from '#tests/pages/fixture-site';

const ADVICE = 'bring back the place of the page that was left';
const FRUIT_PAGE = '<main><a class="back" href="/">Home</a><h1>Fruit</h1></main>';
const ROUTER = [
  '<script>',
  'const places = {};',
  'const show = async (isKept) => {',
  '  const text = await (await fetch(location.pathname)).text();',
  "  const next = new DOMParser().parseFromString(text, 'text/html');",
  '  document.body.replaceWith(document.adoptNode(next.body));',
  "  document.querySelector('main').scrollTop = isKept ? (places[location.pathname] ?? 0) : 0;",
  '};',
  "document.addEventListener('click', (event) => {",
  "  const link = event.target.closest('a');",
  '  if (link == null) { return; }',
  '  event.preventDefault();',
  "  places[location.pathname] = document.querySelector('main').scrollTop;",
  "  history.pushState(null, '', link.href);",
  "  void show(link.matches('.back') && KEEPS_LINK);",
  '});',
  "addEventListener('popstate', () => { void show(KEEPS_BROWSER); });",
  '</script>',
].join('\n');
const STYLE =
  'html, body { height: 100%; } main { height: 100%; overflow-y: auto; } section { height: 1500px; padding-top: 100px; } section a { display: block; height: 60px; width: 200px; }';

test('a router that keeps the place of both ways back has no problem', async () => {
  const page = await gardenPage({ keepsBrowser: 'true', keepsLink: 'true' });
  const paths = new Set<string>();
  page.on('request', (request) => {
    paths.add(new URL(request.url()).pathname);
  });
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([]);
  expect([...paths]).toStrictEqual(['/pears/', '/', '/grapes/', '/apples/']);
});

test('the back button that forgets the place is found at each height', async () => {
  const page = await gardenPage({ keepsBrowser: 'false', keepsLink: 'true' });
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([
    `going back after a click on <a> "Pears" leaves it 2880 pixels from where it was, ${ADVICE}`,
    `going back after a click on <a> "Grapes" leaves it 1280 pixels from where it was, ${ADVICE}`,
  ]);
});

test('a page with one link tries it once', async () => {
  const page = await sitePage({
    '/': `<main><section></section><section><a href="/pears/">Pears</a></section></main>${routerScript('false', 'true')}`,
    '/pears/': FRUIT_PAGE,
  });
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([
    `going back after a click on <a> "Pears" leaves it 1280 pixels from where it was, ${ADVICE}`,
  ]);
});

test('a new page that keeps the scroll of the last one is found', async () => {
  const router = [
    '<script>',
    "const main = document.querySelector('main');",
    'const list = main.innerHTML;',
    "document.addEventListener('click', (event) => {",
    '  event.preventDefault();',
    "  history.pushState({ place: main.scrollTop }, '', '/pears/');",
    "  main.innerHTML = '<h1>Pears</h1><section></section><section></section>';",
    '});',
    "addEventListener('popstate', () => { main.innerHTML = list; });",
    '</script>',
  ].join('\n');
  const page = await sitePage({
    '/': `<main><section></section><section><a href="/pears/">Pears</a></section></main>${router}`,
  });
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([
    'a click on <a> "Pears" opens /pears/ past its title, start the new page at the top',
  ]);
});

test('a link that is gone after the back button is found', async () => {
  const page = await gardenPage({
    keepsBrowser:
      "false).then(() => document.querySelectorAll('section a').forEach((link) => link.remove())",
    keepsLink: 'true',
  });
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([
    `going back after a click on <a> "Pears" shows a page without it, ${ADVICE}`,
  ]);
});

test('the link of the page that leads back to the top is found', async () => {
  const page = await gardenPage({ keepsBrowser: 'true', keepsLink: 'false' });
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([
    `<a> "Home" of /pears/ leads back to a screen without <a> "Pears", which was clicked to get there, ${ADVICE}`,
    `<a> "Home" of /grapes/ leads back to a screen without <a> "Grapes", which was clicked to get there, ${ADVICE}`,
  ]);
});

test('an address with a section is tried too', async () => {
  const page = await gardenPage({
    keepsBrowser: "location.hash === ''",
    keepsLink: 'true',
    menu: '<a href="#fruits">Fruits</a>',
  });
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([
    `going back after a click on <a> "Pears" leaves it 2880 pixels from where it was, ${ADVICE}, also with #fruits in the address`,
  ]);
});

test('without a router only the link of the page is followed back', async () => {
  const links = '<section></section><section><a href="/pears/">Pears</a></section>';
  const lost = await sitePage({ '/': `<main>${links}</main>`, '/pears/': FRUIT_PAGE });
  await expect(returnPlaceProblems(lost)).resolves.toStrictEqual([
    `<a> "Home" of /pears/ leads back to a screen without <a> "Pears", which was clicked to get there, ${ADVICE}`,
  ]);
  const kept = await sitePage({
    '/': `<main>${links.replace('</section><section>', '</section><section id="fruits">')}</main>`,
    '/pears/': FRUIT_PAGE.replace('href="/"', 'href="/#fruits"'),
  });
  await expect(returnPlaceProblems(kept)).resolves.toStrictEqual([]);
  const other = await sitePage({
    '/': `<main id="fruits">${links}</main>`,
    '/pears/': '<main><h1>Pears</h1><a href="/#fruits">Order</a></main>',
  });
  await expect(returnPlaceProblems(other)).resolves.toStrictEqual([]);
});

test('a link that opens no page of the site here is left out', async () => {
  const page = await sitePage({
    '/': [
      '<header><a href="/pears/">Pears</a></header>',
      '<main><section></section><section id="fruits">',
      '<a href="#fruits">Fruits</a>',
      '<a href="/pears/" target="_blank">New tab</a>',
      '<a download href="/pears/">Download</a>',
      '<a href="/pears.pdf">Print</a>',
      '<a href="https://example.com/pears/">Elsewhere</a>',
      '<a href="/pears/" style="visibility: hidden">Hidden</a>',
      '</section></main>',
    ].join(''),
    '/pears/': FRUIT_PAGE,
  });
  const visitCount = await page.evaluate(() => history.length);
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([]);
  await expect(page.evaluate(() => history.length)).resolves.toBe(visitCount);
});

test('a link that opens a part of the page instead of its address is left out', async () => {
  const page = await sitePage({
    '/': '<main><section><a href="/pears/" onclick="event.preventDefault()">Pears</a></section></main>',
    '/pears/': FRUIT_PAGE,
  });
  await expect(returnPlaceProblems(page)).resolves.toStrictEqual([]);
});

function gardenPage({ keepsBrowser, keepsLink, menu = '' }: Garden): Promise<Page> {
  const sections = [
    '<section><a href="/apples/">Apples</a></section>',
    '<section id="fruits"><a href="/grapes/">Grapes</a></section>',
    '<section><a href="/pears/">Pears</a></section>',
  ].join('');
  return sitePage({
    '/': `<nav hidden>${menu}</nav><main>${sections}</main>${routerScript(keepsBrowser, keepsLink)}`,
    '/apples/': FRUIT_PAGE,
    '/grapes/': FRUIT_PAGE,
    '/pears/': FRUIT_PAGE,
  });
}

function routerScript(keepsBrowser: string, keepsLink: string): string {
  return ROUTER.replace('KEEPS_BROWSER', keepsBrowser).replace('KEEPS_LINK', keepsLink);
}

async function sitePage(bodies: Readonly<Record<string, string>>): Promise<Page> {
  const files: Parameters<typeof fixtureSite>[0] = Object.fromEntries(
    Object.entries(bodies).map(([path, body]) => [
      path,
      { body: fixtureDocument(STYLE, body), type: 'text/html' },
    ]),
  );
  const page = await emptyPage();
  await page.goto(await fixtureSite(files));
  return page;
}

type Garden = { keepsBrowser: string; keepsLink: string; menu?: string };
