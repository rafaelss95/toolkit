import { expect, test } from 'vitest';
import { changedProperties } from '#source/pages/control-look';
import { controlMotionProblems, reducedMotionProblems } from '#source/pages/control-motion';
import {
  emptyPage,
  FIXTURE_ADDRESS,
  fixtureDocument,
  realFramePage,
} from '#tests/pages/fixture-page';

const BUTTON_BODY = '<main><button class="buy" type="button">Buy</button></main>';
const CHOICE_STYLE =
  'main { padding: 40px; } label { display: block; position: relative; width: 200px; } input { appearance: none; inset: 0; margin: 0; opacity: 0; position: absolute; } .face { border: 2px solid silver; display: block; } label:hover .face { border-color: gold; } input:active + .face { scale: 0.9; } input:checked + .face { background: pink; }';
const CHOICES_BODY =
  '<main><label><input checked name="size" type="radio"><span class="face">Small</span></label><label><input name="size" type="radio"><span class="face">Large</span></label></main>';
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
  const page = await realFramePage(SMOOTH_STYLE, BUTTON_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
});

test('a hover and a press without a transition are found', async () => {
  const page = await realFramePage(MOVING_STYLE, BUTTON_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the button "Buy" changes background-color, translate at once on hover, give it a transition',
    'the button "Buy" changes translate at once when pressed, give it a transition',
  ]);
});

test('a control that ignores a press is found, and one that moves by script is not', async () => {
  const still = await realFramePage(
    'main { padding: 40px; } a { color: black; }',
    '<main><a href="/">Home</a></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(still)).resolves.toStrictEqual([
    'the link "Home" does not answer a press',
  ]);
  const scripted = await realFramePage(
    'main { padding: 40px; }',
    `${BUTTON_BODY}<script>document.querySelector('button').addEventListener('pointerdown', ({ currentTarget }) => currentTarget.animate([{ scale: 1 }, { scale: 0.9 }], 100));</script>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(scripted)).resolves.toStrictEqual([]);
});

test('a press that opens a menu is an answer, and the menu closes before the next control', async () => {
  const body = `<main><button aria-expanded="false" aria-haspopup="menu" type="button">Fruits</button><div hidden role="menu"></div></main><script>const button = document.querySelector('button'); const show = (isShown) => { button.ariaExpanded = String(isShown); document.querySelector('[role=menu]').hidden = !isShown; }; button.addEventListener('mousedown', () => show(true)); document.addEventListener('keydown', () => show(false));</script>`;
  const page = await realFramePage('main { padding: 40px; }', body, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
  await expect(page.locator('[role=menu]').isVisible()).resolves.toBe(false);
});

test('a decoration that never stops is not an answer to a press', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } .buy { animation: shine 1s infinite; } @keyframes shine { to { outline-offset: 2px; } }',
    BUTTON_BODY,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the button "Buy" does not answer a press',
  ]);
});

test('the motion of a hover is not an answer to the press that follows', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } .buy:hover { animation: shine 1s infinite; } @keyframes shine { to { outline-offset: 2px; } }',
    `${BUTTON_BODY}<script>document.querySelector('button').animate([{ outlineOffset: '1px' }], { duration: 100, fill: 'forwards' });</script>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the button "Buy" does not answer a press',
  ]);
});

test('one control stands for every other with the same look, and a covered one is left out', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } .cover { inset: 0; position: fixed; }',
    '<main><button type="button">One</button><button type="button">Two</button></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the button "One" does not answer a press',
  ]);
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<div class="cover"></div>');
  });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
});

test('a choice paints its face in a child, and each change of it needs a transition', async () => {
  const abrupt = await realFramePage(CHOICE_STYLE, CHOICES_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(abrupt)).resolves.toStrictEqual([
    'the choice "Large" changes border-top-color at once on hover, give it a transition',
    'the choice "Large" changes scale at once when pressed, give it a transition',
    'the choice "Large" changes background-color, scale at once when chosen, give it a transition',
  ]);
  const smooth = await realFramePage(
    `${CHOICE_STYLE} .face { transition: background-color 0.05s, border-color 0.05s, scale 0.05s; }`,
    CHOICES_BODY,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(smooth)).resolves.toStrictEqual([]);
});

test('a choice that trades the color of its text with its surface changes both at once', async () => {
  const style = `${CHOICE_STYLE} .face { background: white; color: maroon; transition: border-color 0.05s, scale 0.05s; } label:hover .face { background: seashell; } input:checked + .face { background: maroon; color: white; }`;
  const page = await realFramePage(style, CHOICES_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
});

test('a surface that a style draws trades its color with the text too', async () => {
  const style = `${CHOICE_STYLE} .face { color: maroon; position: relative; transition: border-color 0.05s, scale 0.05s; z-index: 0; } .face::before { background: white; content: ''; inset: 0; position: absolute; z-index: -1; } input:checked + .face { background: none; color: white; } input:checked + .face::before { background: maroon; }`;
  const page = await realFramePage(style, CHOICES_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
});

test('the text trades its color with the surface nearest to it', async () => {
  const style = `${CHOICE_STYLE} label { background: white; padding: 20px; transition: border-color 0.05s; } .face { color: maroon; position: relative; transition: border-color 0.05s, scale 0.05s; z-index: 0; } .face::after { background: white; content: ''; inset: 0; position: absolute; z-index: -1; } .face::before { background: silver; content: ''; height: 6px; position: absolute; right: 0; width: 6px; } label:has(:checked) { background: seashell; } input:checked + .face { background: none; color: white; } input:checked + .face::after { background: maroon; }`;
  const page = await realFramePage(style, CHOICES_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the choice "Large" changes background-color at once when chosen, give it a transition',
  ]);
});

test('a mark that a style draws beside a trade still needs a transition', async () => {
  const style = `${CHOICE_STYLE} .face { background: white; color: maroon; position: relative; transition: border-color 0.05s, scale 0.05s; } .face::before { background: silver; content: ''; height: 6px; position: absolute; right: 0; width: 6px; } input:checked + .face { background: maroon; color: white; } input:checked + .face::before { background: gold; }`;
  const page = await realFramePage(style, CHOICES_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the choice "Large" changes background-color at once when chosen, give it a transition',
  ]);
});

test('a button inside a choice answers by script like any other', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } label { display: block; padding: 40px; transition: opacity 0.05s; width: 200px; } label:active { opacity: 0.9; }',
    `<main><label><input type="checkbox">Kit<button class="more" type="button">More</button></label></main><script>document.querySelector('.more').addEventListener('pointerdown', ({ currentTarget }) => { currentTarget.animate([{ scale: 1 }, { scale: 0.9 }], 100); });</script>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
});

test('an unrelated color that jumps beside a trade is found', async () => {
  const style = `${CHOICE_STYLE} .face { background: white; color: maroon; transition: border-color 0.05s, scale 0.05s; } input:checked + .face { background: maroon; color: white; } label { transition: none; } label:hover { background: ivory; }`;
  const page = await realFramePage(style, CHOICES_BODY, { hasReducedMotion: false });
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the choice "Large" changes background-color at once on hover, give it a transition',
  ]);
});

test('a press that a script answers a moment later is an answer', async () => {
  const page = await realFramePage(
    'main { padding: 40px; }',
    `${BUTTON_BODY}<script>document.querySelector('button').addEventListener('pointerdown', ({ currentTarget }) => { requestAnimationFrame(() => { currentTarget.animate([{ scale: 1 }, { scale: 0.9 }], 100); }); });</script>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
});

test('a mark inside a choice may change its color at once while it moves', async () => {
  const markStyle =
    'main { padding: 40px; } label { display: block; position: relative; width: 200px; } input { appearance: none; inset: 0; margin: 0; opacity: 0; position: absolute; } b { background: white; display: block; } label:active b { background: pink; scale: 0.9; }';
  const body = '<main><label><input type="checkbox"><b>Child</b></label></main>';
  const moving = await realFramePage(`${markStyle} b { transition: scale 0.1s; }`, body, {
    hasReducedMotion: false,
  });
  await expect(controlMotionProblems(moving)).resolves.toStrictEqual([]);
  const still = await realFramePage(markStyle, body, { hasReducedMotion: false });
  await expect(controlMotionProblems(still)).resolves.toStrictEqual([
    'the choice "Child" changes background-color, scale at once when pressed, give it a transition',
    'the choice "Child" changes background-color, scale at once when chosen, give it a transition',
  ]);
});

test('a child that moves by itself inside a choice changes no answer', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } label { display: block; position: relative; width: 200px; } input { appearance: none; inset: 0; margin: 0; opacity: 0; position: absolute; } label:hover { box-shadow: 0 0 4px gold; } b { display: block; } b::before { animation: sway 0.3s infinite alternate; content: "*"; display: block; } @keyframes sway { to { transform: translateX(9px); } }',
    `<main><label><input type="checkbox"><b>Child</b></label></main>
    <script>
      const child = document.querySelector('b');
      let turn = 0;
      const move = () => {
        const from = child.style.transform || 'none';
        turn += 7;
        child.style.transform = \`rotate(\${turn}deg)\`;
        child.animate([{ transform: from }, { transform: child.style.transform }], 40).finished.then(move);
      };
      move();
    </script>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the choice "Child" changes box-shadow at once on hover, give it a transition',
    'the choice "Child" does not answer a press',
  ]);
});

test('a choice that ignores a press is found, and one that the browser draws is not', async () => {
  const ignoring = await realFramePage(
    'main { padding: 40px; } input { appearance: none; opacity: 0; position: absolute; }',
    CHOICES_BODY,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(ignoring)).resolves.toStrictEqual([
    'the choice "Large" does not answer a press',
  ]);
  const native = await realFramePage(
    'main { padding: 40px; }',
    '<main><input id="terms" type="checkbox"><label for="terms">Accept</label><label>Name <input></label></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(native)).resolves.toStrictEqual([]);
});

test('a choice that sends its form or holds a link does not leave the page', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } label { display: block; } a { transition: color 0.05s; } a:active { color: gold; }',
    '<main><form action="/grapes"><label><input onchange="this.form.submit()" type="checkbox">Send</label><label class="terms"><input type="checkbox"><a href="/terms">Terms</a></label></form></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
  expect(page.url()).toBe(FIXTURE_ADDRESS);
});

test('a choice painted in its input or in a mark of its own is measured there', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } input { appearance: none; border: 2px solid silver; height: 20px; margin: 0; transition: border-color 0.05s; width: 20px; } input::before { background: gold; content: ""; display: block; height: 10px; transition: opacity 0.05s; } input:active { border-color: gold; } input:checked { background: pink; } input:not(:checked)::before { opacity: 0; }',
    '<main><input id="terms" type="checkbox"><label for="terms">Accept</label></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the choice "Accept" changes background-color at once when chosen, give it a transition',
  ]);
});

test('a field that stands beside its label ends its motion before the next step', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } input { appearance: none; background: silver; height: 20px; transition: background-color 5s; width: 20px; } input:active, input:checked { background: gold; }',
    '<main><input id="terms" type="checkbox"><label for="terms">Accept</label></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
  const moments = await page.locator('input').evaluate((field) => field.getAnimations().length);
  expect(moments).toBe(0);
});

test('with reduced motion a control that goes back slowly does not move the next one', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } .grow { padding: 0; transition: padding 3s; } .grow:active { padding: 20px 0; } button { display: block; }',
    '<main><button class="grow" type="button">Buy</button><button type="button">Sell</button></main>',
  );
  await expect(reducedMotionProblems(page)).resolves.toStrictEqual([
    'the button "Buy" moves under the pointer with reduced motion',
  ]);
});

test('with reduced motion a field beside its label stays in place too', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } input { appearance: none; border: 1px solid; height: 20px; width: 20px; } input:active { scale: 0.8; }',
    '<main><input id="terms" type="checkbox"><label for="terms">Accept</label></main>',
  );
  await expect(reducedMotionProblems(page)).resolves.toStrictEqual([
    'the choice "Accept" moves under the pointer with reduced motion',
  ]);
});

test('a text that follows the color of its choice and a part nobody sees need no transition', async () => {
  const page = await realFramePage(
    'main { padding: 40px; } label { display: block; position: relative; transition: color 0.05s, scale 0.05s; } input { appearance: none; opacity: 0; position: absolute; } input:checked { background: gold; } label:hover { color: gold; } label:active { scale: 0.9; } .hint { opacity: 0; } label:active .hint { background: gold; } .mark { opacity: 0; transition: opacity 0.05s; } input:checked ~ .mark { background: gold; opacity: 1; }',
    '<main><label><input type="checkbox"><span>Accept <b>all</b></span><i class="hint">Hint</i><i class="mark">Mark</i></label></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([]);
});

test('a control that a choice hides is tested before the choice', async () => {
  const page = await realFramePage(
    `${CHOICE_STYLE} .face { transition: background-color 0.05s, border-color 0.05s, scale 0.05s; } main:has([value="shop"]:checked) a { display: none; } a { color: black; }`,
    '<main><label><input type="radio" value="shop"><span class="face">Shop</span></label><a href="/map">Map</a></main>',
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the link "Map" does not answer a press',
  ]);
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
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the button "Buy" does not answer a press',
  ]);
});

test('a picture that nobody scrolls to holds no control', { timeout: 10_000 }, async () => {
  const picture = `<img alt="" loading="lazy" src="${LATE_PICTURE_ADDRESS}">`;
  const page = await realFramePage(
    'a, button { color: black; } .closed { display: none; } .row { overflow: hidden; width: 100px; } .far { margin-left: 5000px; width: 10px; }',
    `<main><div class="closed">${picture}</div><div class="row"><div class="far">${picture}</div></div><button type="button">Buy</button><a href="/">Home</a><a class="help" href="/help">Help</a></main>`,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(page)).resolves.toStrictEqual([
    'the button "Buy" does not answer a press',
    'the link "Home" does not answer a press',
    'the link "Help" does not answer a press',
  ]);
});

test('the card that a link covers answers the press for the link', async () => {
  const body = '<main><div class="card"><a href="/">Home</a></div></main>';
  const style =
    'main { padding: 40px; } .card { height: 80px; position: relative; transition: scale 0.05s; } a { color: black; inset: 0; position: absolute; }';
  const answering = await realFramePage(`${style} .card:active { scale: 0.98; }`, body, {
    hasReducedMotion: false,
  });
  await expect(controlMotionProblems(answering)).resolves.toStrictEqual([]);
  const smaller = await realFramePage(
    `${style} .card:active { scale: 0.98; } a { inset: 0 50% 0 0; }`,
    body,
    { hasReducedMotion: false },
  );
  await expect(controlMotionProblems(smaller)).resolves.toStrictEqual([
    'the link "Home" does not answer a press',
  ]);
});

test('with reduced motion a control stays in place', async () => {
  const moving = await realFramePage(SMOOTH_STYLE, BUTTON_BODY);
  await expect(reducedMotionProblems(moving)).resolves.toStrictEqual([
    'the button "Buy" moves under the pointer with reduced motion',
  ]);
  const still = await realFramePage(
    'main { padding: 40px; } .buy:hover { background: gold; }',
    BUTTON_BODY,
  );
  await expect(reducedMotionProblems(still)).resolves.toStrictEqual([]);
  const choice = await realFramePage(CHOICE_STYLE, CHOICES_BODY);
  await expect(reducedMotionProblems(choice)).resolves.toStrictEqual([
    'the choice "Large" moves under the pointer with reduced motion',
  ]);
  const marked = await realFramePage(
    `${CHOICE_STYLE} input:active + .face { scale: none; } .hint { display: none; position: absolute; } label:hover .hint { display: block; }`,
    CHOICES_BODY.replaceAll('</label>', '<i class="hint">Hint</i></label>'),
  );
  await expect(reducedMotionProblems(marked)).resolves.toStrictEqual([]);
});

test('a border that follows the color of the text is not a change of its own', () => {
  const before = { 'border-top-color': 'black', color: 'black', scale: 'none' };
  expect(
    changedProperties(before, { 'border-top-color': 'red', color: 'red', scale: 'none' }),
  ).toStrictEqual(['color']);
  expect(changedProperties(before, { ...before, 'border-top-color': 'red' })).toStrictEqual([
    'border-top-color',
  ]);
});
