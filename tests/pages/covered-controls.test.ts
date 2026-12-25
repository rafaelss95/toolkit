import { expect, test } from 'vitest';
import { coveredControlProblems } from '#source/pages/covered-controls';
import { fixturePage } from '#tests/pages/fixture-page';

const STYLE =
  'main { padding: 40px; } .holder { display: block; height: 60px; position: relative; width: 200px; } .holder > :first-child { box-sizing: border-box; height: 60px; width: 200px; } .cover { inset: 0; position: absolute; }';

function tradingNotice(answer: string): string {
  return [
    '<main><button type="button">Buy</button><div class="space"></div><button type="button">Sell</button></main>',
    `<div class="notice"><button onclick="${answer}" type="button">Yes</button><button type="button">No</button></div>`,
    '<div class="last notice"><button onclick="this.parentElement.hidden = true" type="button">Close</button></div>',
  ].join('');
}

test('a control under another element is found, and the element is named', async () => {
  const page = await fixturePage(
    STYLE,
    '<main><div class="holder"><button type="button">Buy</button><span class="astro-1 cover"></span></div><button type="button">Free</button></main>',
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    'no click reaches <button> "Buy", <span class="cover"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
  await page.addStyleTag({ content: '.cover { pointer-events: none; }' });
  await expect(coveredControlProblems(page)).resolves.toEqual([]);
});

test('a field under its card is found, and one partly covered still answers', async () => {
  const page = await fixturePage(
    `${STYLE} .card::after { content: ""; inset: 0; position: absolute; } .half { height: 20px; }`,
    '<main><div class="card holder"><input aria-label="Name" type="text"></div><div class="holder"><button type="button">Buy</button><span class="cover half"></span></div></main>',
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    'no click reaches <input> "Name", <div class="card"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
});

test('a layer without a class takes the name of the box that holds it, unless the control is in it', async () => {
  const page = await fixturePage(
    `${STYLE} i { inset: 0; position: absolute; }`,
    '<main class="shop"><div class="holder"><button type="button">Buy</button><i></i></div><div class="holder"><button type="button">Sell</button><div class="cover"><i></i></div></div></main>',
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    'no click reaches <button> "Buy", <i> lies on top of it, move one of them or give the one on top pointer-events: none',
    'no click reaches <button> "Sell", <div class="cover"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
});

test('a layer that does the same as what it covers has no problem', async () => {
  const page = await fixturePage(
    `${STYLE} .choice { margin: 0; opacity: 0; }`,
    [
      '<main>',
      '<div class="holder"><a href="/grapes">Grapes</a><a class="cover" href="/grapes"></a></div>',
      '<label class="holder"><input class="choice" type="checkbox"><span class="cover">Ripe</span></label>',
      '</main>',
    ].join(''),
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([]);
});

test('what no click is meant to reach yet is left out', async () => {
  const page = await fixturePage(
    `${STYLE} .slides { height: 60px; position: relative; } .slide { background: gold; inset: 0; position: absolute; } .track { display: flex; overflow: clip; } .track button { margin-left: 140px; min-width: 100px; } .clipped { clip-path: inset(50%); position: absolute; } .edge { inset: 0 0 0 100px; position: absolute; } .faq { opacity: 0; }`,
    [
      '<main>',
      '<dialog><button type="button">Closed</button></dialog>',
      '<div class="holder"><button disabled type="button">Sold out</button><span class="cover"></span></div>',
      '<div class="holder"><button class="faq" type="button">Answer</button><span class="cover"></span></div>',
      '<div class="slides"><div class="slide"><button type="button">One</button></div><div class="current slide"><button type="button">Two</button></div></div>',
      '<div class="holder"><div class="track"><button type="button">Peek</button></div><i class="edge"></i></div>',
      '<div class="holder"><a class="clipped" href="#main">Skip</a><span class="cover"></span></div>',
      '</main>',
    ].join(''),
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([]);
});

test('cards of one list that overlap are not slides', async () => {
  const page = await fixturePage(
    'main { padding: 40px; } .card { background: gold; height: 100px; position: relative; width: 200px; } .card + .card { margin-top: -60px; } button { bottom: 0; height: 40px; position: absolute; }',
    '<main><div class="card"><button type="button">One</button></div><div class="card"><button type="button">Two</button></div></main>',
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    'no click reaches <button> "One", <div class="card"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
});

test('a notice that leaves with an answer has no problem, and a bar that stays has', async () => {
  const notice = [
    '<main><button type="button">Buy</button></main>',
    '<div class="notice"><a href="/more">More</a>',
    '<button onclick="location.assign(\'/more\')" type="button">Details</button>',
    '<button onclick="this.parentElement.hidden = this.dataset.stays == null" type="button">Accept</button></div>',
  ].join('');
  const style =
    'main { padding: 10px; } .notice:not([hidden]) { background: gold; display: flex; gap: 200px; height: 80px; inset: 0 0 auto; padding-left: 200px; position: fixed; }';
  const leaving = await fixturePage(style, notice);
  await expect(coveredControlProblems(leaving)).resolves.toEqual([]);
  await expect(leaving.locator('.notice').isVisible()).resolves.toBe(false);
  const staying = await fixturePage(
    style,
    notice.replaceAll('type="button">Accept', 'data-stays type="button">Accept'),
  );
  await expect(coveredControlProblems(staying)).resolves.toEqual([
    'no click reaches <button> "Buy", <div class="notice"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
});

test('the message names what still covers the control once the notices are answered', async () => {
  const page = await fixturePage(
    `${STYLE} .cover, .notice { background: gold; } .notice { height: 200px; inset: 0 0 auto; position: fixed; }`,
    '<main><div class="holder"><button type="button">Buy</button><span class="cover"></span></div></main><div class="notice"><button onclick="this.parentElement.remove()" type="button">Accept</button></div>',
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    'no click reaches <button> "Buy", <span class="cover"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
});

test('a control taller than the screen is found, and one line of a link is enough to reach it', async () => {
  const page = await fixturePage(
    `${STYLE} .tall, .tall > :first-child { height: 2000px; } .note { width: 150px; } .note a { position: relative; } .note i { background: gold; display: block; height: 24px; left: 0; position: absolute; top: 0; width: 150px; }`,
    [
      '<main><div class="holder tall"><button type="button">Buy</button><span class="cover"></span></div>',
      '<p class="holder note"><a href="/grapes">Grapes of the valley and pears</a><i></i></p></main>',
    ].join(''),
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    'no click reaches <button> "Buy", <span class="cover"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
});

test('a covered link is found though another line of it is clipped, and a form answers a notice', async () => {
  const page = await fixturePage(
    `${STYLE} .clip { height: 24px; overflow: clip; position: relative; width: 150px; } .clip i { background: gold; inset: 0; position: absolute; } .notice { background: gold; bottom: 0; height: 100px; left: 0; position: fixed; width: 100%; } .low { bottom: 20px; left: 40px; position: absolute; }`,
    [
      '<main><p class="clip"><a href="/grapes">Grapes of the valley and pears</a><i></i></p><button class="low" type="button">Buy</button></main>',
      '<div class="notice"><form method="dialog"><button type="submit">Yes</button></form></div>',
      '<script>document.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); document.querySelector(".notice").hidden = true; });</script>',
    ].join(''),
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    expect.stringMatching(/^no click reaches <a> "Grapes of the valley and pears", /u),
  ]);
});

test('a link that still answers on a clipped line is reached', async () => {
  const page = await fixturePage(
    `${STYLE} .clip { height: 40px; overflow: clip; position: relative; width: 150px; } .clip i { background: gold; height: 24px; left: 0; position: absolute; top: 0; width: 150px; }`,
    '<main><p class="clip"><a href="/grapes">Grapes of the valley and pears</a><i></i></p></main>',
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([]);
});

test('an answer that loads the page again or that is a drawing does not stop the check', async () => {
  const page = await fixturePage(
    `${STYLE} .notice { background: gold; height: 100px; inset: 0 0 auto; position: fixed; } .low { margin-top: 200px; }`,
    [
      '<main><button type="button">Buy</button><div class="holder low"><button type="button">Free</button><span class="cover"></span></div></main>',
      '<div class="notice"><form><button type="submit">Yes</button></form>',
      '<svg height="20" onclick="this.parentElement.hidden = true" role="button" width="20"><rect height="20" width="20" /></svg></div>',
    ].join(''),
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    expect.stringMatching(/^no click reaches <button> "Free", <span class="cover"> /u),
  ]);
});

test('a notice that is gone once its answer loads the page again covers nothing', async () => {
  const page = await fixturePage(
    `${STYLE} .notice { background: gold; height: 200px; inset: 0 0 auto; position: fixed; }`,
    '<main><button type="button">Buy</button></main><div class="notice"><button onclick="location.reload()" type="button">Accept</button></div>',
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([]);
  await expect(page.locator('.notice').isVisible()).resolves.toBe(false);
});

test('a notice that trades its buttons is answered to the end, and so is the next one', async () => {
  const style = `${STYLE} .notice { background: gold; height: 100px; inset: 0 0 auto; position: fixed; } .last { height: 300px; inset: 300px 0 auto; } .space { height: 350px; }`;
  const traded = await fixturePage(style, tradingNotice("this.parentElement.innerHTML = 'Saved'"));
  await expect(coveredControlProblems(traded)).resolves.toEqual([
    'no click reaches <button> "Buy", <div class="notice"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
  const gone = await fixturePage(style, tradingNotice("this.parentElement.outerHTML = ''"));
  await expect(coveredControlProblems(gone)).resolves.toEqual([]);
});

test('a notice whose answer is a link with the role of a button leaves too', async () => {
  const page = await fixturePage(
    `${STYLE} .notice { background: gold; height: 200px; inset: 0 0 auto; position: fixed; }`,
    '<main><button type="button">Buy</button></main><div class="notice"><a onclick="this.parentElement.remove()" role="button" tabindex="0">Accept</a></div>',
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([]);
  await expect(page.locator('.notice').count()).resolves.toBe(0);
});

test('a notice that takes its own controls away does not mix up the others', async () => {
  const page = await fixturePage(
    `${STYLE} .notice { background: gold; height: 80px; inset: 0 0 auto; position: fixed; } .notice .holder { height: 40px; }`,
    [
      '<div class="notice"><div class="holder"><a href="/more">More</a><i class="cover"></i></div>',
      '<button onclick="this.parentElement.remove()" type="button">Accept</button></div>',
      '<main><button type="button">Buy</button><div class="holder"><button type="button">Free</button><span class="cover"></span></div></main>',
    ].join(''),
  );
  await expect(coveredControlProblems(page)).resolves.toEqual([
    'no click reaches <button> "Free", <span class="cover"> lies on top of it, move one of them or give the one on top pointer-events: none',
  ]);
});
