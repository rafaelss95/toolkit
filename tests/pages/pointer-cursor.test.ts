import { expect, test } from 'vitest';
import { pointerCursorProblems } from '#source/pages/pointer-cursor';
import { fixturePage } from '#tests/pages/fixture-page';

const STYLE =
  'main { display: grid; gap: 20px; justify-items: start; padding: 40px; } button, select, summary, [type="checkbox"], [type="radio"] { cursor: pointer; }';

test('a layer without the hand over a card that has it is found', async () => {
  const page = await fixturePage(
    'main { padding: 40px; } .card { cursor: pointer; display: block; height: 80px; position: relative; width: 200px; } .choice { height: 100%; inset: 0; margin: 0; opacity: 0; position: absolute; width: 100%; }',
    '<main><label class="card"><input class="choice" type="checkbox">Add the grapes</label></main>',
  );
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([
    '<label> "Add the grapes" answers a click and shows cursor: default over <input class="choice">, give that part cursor: pointer',
  ]);
  await page.addStyleTag({ content: '.choice { cursor: pointer; }' });
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([]);
});

test('each kind of control needs the hand, and one stands for every other with its look', async () => {
  const page = await fixturePage(
    'main { display: grid; gap: 20px; padding: 40px; } .plain { cursor: default; } .switch { appearance: none; height: 20px; opacity: 0; width: 40px; }',
    [
      '<main>',
      '<a class="plain" href="/grapes">Grapes</a>',
      '<button class="astro-1 buy" type="button">Buy</button>',
      '<button class="buy astro-1" type="button">Buy again</button>',
      '<details><summary>Seeds</summary></details>',
      '<label for="fruit">Fruit</label><select id="fruit"><option>Pear</option></select>',
      '<input aria-label="Ripe" class="switch" type="checkbox">',
      '<div aria-label="Sort" role="button">Sort</div>',
      '</main>',
    ].join(''),
  );
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([
    '<a> "Grapes" answers a click and shows cursor: default over <a class="plain">, give that part cursor: pointer',
    '<button> "Buy" answers a click and shows cursor: default over <button class="buy">, give that part cursor: pointer',
    '<summary> "Seeds" answers a click and shows cursor: auto over <summary>, give that part cursor: pointer',
    '<select> "Fruit" answers a click and shows cursor: default over <select>, give that part cursor: pointer',
    '<input> "Ripe" answers a click and shows cursor: default over <input class="switch">, give that part cursor: pointer',
    '<div> "Sort" answers a click and shows cursor: auto over <div>, give that part cursor: pointer',
  ]);
});

test('a hand that the style sheet sets while the mouse is over the control counts', async () => {
  const page = await fixturePage(
    'main { padding: 40px; } button:hover { cursor: pointer; }',
    '<main><button type="button">Buy</button><button class="other" type="button">Sell</button></main>',
  );
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([]);
});

test('a control inside the label of its own is checked, and a choice is checked with its label', async () => {
  const page = await fixturePage(
    'main { display: grid; gap: 20px; justify-items: start; padding: 40px; } .plain { cursor: default; } .choice, .choice input { cursor: pointer; }',
    [
      '<main><label>Fruit <select class="plain"><option>Pear</option></select></label>',
      '<label class="choice"><input type="checkbox"> I read the <a class="plain" href="/rules">rules</a></label></main>',
    ].join(''),
  );
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/^<select> .* shows cursor: default over <select class="plain">, /u),
    expect.stringMatching(/^<a> "rules" .* shows cursor: default over <a class="plain">, /u),
  ]);
});

test('the mouse goes to a place where it touches the control, not to its covered middle', async () => {
  const page = await fixturePage(
    'main { padding: 40px; } .holder { display: block; height: 80px; position: relative; width: 200px; } button { height: 80px; width: 200px; } button:hover { cursor: pointer; } .note { height: 10px; left: 90px; position: absolute; top: 35px; width: 20px; }',
    '<main><div class="holder"><button type="button">Buy</button><i class="note"></i></div></main>',
  );
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([]);
});

test('a drawing with a role inside a control is a part of it', async () => {
  const page = await fixturePage(
    `${STYLE} .art { cursor: default; display: block; height: 60px; width: 60px; }`,
    '<main><button type="button"><span aria-label="Grapes" class="art" role="img"></span></button></main>',
  );
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/ shows cursor: default over <span class="art">, /u),
  ]);
});

test('each part is measured with the mouse over it', async () => {
  const page = await fixturePage(
    `${STYLE} button { padding: 0; } i { cursor: default; display: inline-block; height: 60px; width: 100px; } i:hover { cursor: pointer; }`,
    '<main><button type="button"><i></i><i class="end"></i></button></main>',
  );
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([]);
});

test('a part inside a control counts, and a link over two lines is measured on its text', async () => {
  const page = await fixturePage(
    `${STYLE} .buy { padding: 0; } .price { cursor: default; display: block; height: 40px; width: 80px; } p { width: 120px; }`,
    '<main><button class="buy" type="button"><span class="price">12</span></button><p>Read about the <a href="/grapes">grapes of the garden</a></p></main>',
  );
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([
    '<button> "12" answers a click and shows cursor: default over <span class="price">, give that part cursor: pointer',
  ]);
});

test('a text field, a cursor chosen on purpose, and a control that answers nothing are left out', async () => {
  const page = await fixturePage(
    `${STYLE} .off { cursor: not-allowed; } .still { cursor: default; } .zoom { cursor: zoom-in; } .drag { cursor: grab; } .compare { cursor: ew-resize; } .brush { cursor: url("brush.png"), auto; } .hidden { opacity: 0; } .away { left: -500px; position: absolute; } .outside { cursor: default; opacity: 0; position: absolute; }`,
    [
      '<main>',
      '<label>Name <input type="text"></label>',
      '<label><input name="fruit" type="radio"> Another <input type="text"></label>',
      '<label class="off"><input class="off" disabled type="checkbox"> Sold out</label>',
      '<button class="off" disabled type="button">Sold out</button>',
      '<a aria-current="page" class="still" href="/">Home</a>',
      '<button aria-selected="true" class="still" role="tab" type="button">Pears</button>',
      '<button class="zoom" type="button">Zoom</button>',
      '<button class="drag" type="button">Drag</button>',
      '<button class="compare" type="button">Compare</button>',
      '<button class="brush" type="button">Paint</button>',
      '<button class="hidden still" type="button">Hidden</button>',
      '<button class="away still" type="button">Away</button>',
      '<input aria-label="Outside" class="outside" type="checkbox">',
      '</main>',
    ].join(''),
  );
  await page.addStyleTag({
    content: 'label { cursor: pointer; } label [type="text"] { cursor: text; }',
  });
  await expect(pointerCursorProblems(page)).resolves.toStrictEqual([]);
});
