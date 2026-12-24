import { expect, test } from 'vitest';
import {
  changedProperties,
  controlMotionProblems,
  reducedMotionProblems,
} from '#source/pages/control-motion';
import {
  emptyPage,
  FIXTURE_ADDRESS,
  fixtureDocument,
  fixturePage,
} from '#tests/pages/fixture-page';

const BUTTON_BODY = '<main><button class="buy" type="button">Buy</button></main>';
const LATE_PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" height="2000" width="100"></svg>';
const LATE_PICTURE_ADDRESS = 'http://localhost/late.svg';
const LATE_PICTURE_DOCUMENT = fixtureDocument(
  'div { height: 9000px; } img { display: block; }',
  `<main><div></div><img alt="" loading="lazy" src="${LATE_PICTURE_ADDRESS}"><button type="button">Buy</button><div></div></main>`,
);
const MOVING_STYLE =
  'main { padding: 40px; } .buy:hover { background: gold; translate: 0 -2px; } .buy:active { translate: 0 2px; }';
const SMOOTH_STYLE = `${MOVING_STYLE} .buy { transition: background-color 0.05s, translate 0.05s; }`;

test('a control that eases into its hover and its press has no problem', async () => {
  const page = await fixturePage(SMOOTH_STYLE, BUTTON_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toEqual([]);
});

test('a hover and a press without a transition are found', async () => {
  const page = await fixturePage(MOVING_STYLE, BUTTON_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toEqual([
    'the button "Buy" changes background-color, translate at once on hover, give it a transition',
    'the button "Buy" changes translate at once when pressed, give it a transition',
  ]);
});

test('the shares of a page check each of its controls once', async () => {
  const page = await fixturePage(
    'main { padding: 40px; } a, button { color: black; }',
    `${BUTTON_BODY}<a href="/">Home</a><a class="help" href="/help">Help</a>`,
    { hasReducedMotion: false },
  );
  const problems = await controlMotionProblems(page);
  const first = await controlMotionProblems(page, { count: 2, index: 0 });
  const second = await controlMotionProblems(page, { count: 2, index: 1 });
  expect([first.length, second.length]).not.toContain(0);
  expect([first, second].flat().toSorted()).toEqual(problems.toSorted());
});

test('a control that ignores a press is found, and one that moves by script is not', async () => {
  const still = await fixturePage(
    'main { padding: 40px; } a { color: black; }',
    '<main><a href="/">Home</a></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(still)).resolves.toEqual([
    'the link "Home" does not answer a press',
  ]);
  const scripted = await fixturePage(
    'main { padding: 40px; }',
    `${BUTTON_BODY}<script>document.querySelector('button').addEventListener('pointerdown', ({ currentTarget }) => currentTarget.animate([{ scale: 1 }, { scale: 0.9 }], 100));</script>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(scripted)).resolves.toEqual([]);
});

test('a decoration that never stops is not an answer to a press', async () => {
  const page = await fixturePage(
    'main { padding: 40px; } .buy { animation: shine 1s infinite; } @keyframes shine { to { outline-offset: 2px; } }',
    BUTTON_BODY,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toEqual([
    'the button "Buy" does not answer a press',
  ]);
});

test('the motion of a hover is not an answer to the press that follows', async () => {
  const page = await fixturePage(
    'main { padding: 40px; } .buy:hover { animation: shine 1s infinite; } @keyframes shine { to { outline-offset: 2px; } }',
    `${BUTTON_BODY}<script>document.querySelector('button').animate([{ outlineOffset: '1px' }], { duration: 100, fill: 'forwards' });</script>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toEqual([
    'the button "Buy" does not answer a press',
  ]);
});

test('one control stands for every other with the same look, and a covered one is left out', async () => {
  const page = await fixturePage(
    'main { padding: 40px; } .cover { inset: 0; position: fixed; }',
    '<main><button type="button">One</button><button type="button">Two</button></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toEqual([
    'the button "One" does not answer a press',
  ]);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div class="cover"></div>');
  });
  await expect(controlMotionProblems(page)).resolves.toEqual([]);
});

test('a control that a late picture pushes off the screen is checked too', async () => {
  const page = await emptyPage({ hasReducedMotion: false });
  await page.route(FIXTURE_ADDRESS, (route) =>
    route.fulfill({ body: LATE_PICTURE_DOCUMENT, contentType: 'text/html' }),
  );
  await page.route(LATE_PICTURE_ADDRESS, (route) =>
    route.fulfill({ body: LATE_PICTURE, contentType: 'image/svg+xml' }),
  );
  await page.goto(FIXTURE_ADDRESS);
  await expect(controlMotionProblems(page)).resolves.toEqual([
    'the button "Buy" does not answer a press',
  ]);
});

test('a picture that the browser does not load holds no control', { timeout: 10_000 }, async () => {
  const picture = `<img alt="" loading="lazy" src="${LATE_PICTURE_ADDRESS}">`;
  const page = await fixturePage(
    'a, button { color: black; } .closed { display: none; } .row { overflow: hidden; width: 100px; } .far { margin-left: 5000px; width: 10px; }',
    `<main><div class="closed">${picture}</div><div class="row"><div class="far">${picture}</div></div><button type="button">Buy</button><a href="/">Home</a><a class="help" href="/help">Help</a></main>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toEqual([
    'the button "Buy" does not answer a press',
    'the link "Home" does not answer a press',
    'the link "Help" does not answer a press',
  ]);
});

test('with reduced motion a control stays in place', async () => {
  const moving = await fixturePage(SMOOTH_STYLE, BUTTON_BODY);
  await expect(reducedMotionProblems(moving)).resolves.toEqual([
    'the button "Buy" moves under the pointer with reduced motion',
  ]);
  const still = await fixturePage(
    'main { padding: 40px; } .buy:hover { background: gold; }',
    BUTTON_BODY,
  );
  await expect(reducedMotionProblems(still)).resolves.toEqual([]);
});

test('a border that follows the color of the text is not a change of its own', () => {
  const before = { 'border-top-color': 'black', color: 'black', scale: 'none' };
  expect(
    changedProperties(before, { 'border-top-color': 'red', color: 'red', scale: 'none' }),
  ).toEqual(['color']);
  expect(changedProperties(before, { ...before, 'border-top-color': 'red' })).toEqual([
    'border-top-color',
  ]);
});
