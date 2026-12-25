import { expect, test } from 'vitest';
import { dialogOpenerProblems } from '#source/pages/dialog-openers';
import { fixturePage } from '#tests/pages/fixture-page';

const OPENER_SCRIPT = [
  '<script>',
  "for (const button of document.querySelectorAll('[data-opens]')) {",
  "  button.addEventListener('click', () => {",
  "    const target = document.querySelector('[data-part=' + button.dataset.opens + ']');",
  "    button.closest('[role=menu]')?.setAttribute('hidden', '');",
  '    if (target instanceof HTMLDialogElement) { target.showModal(); } else { target.hidden = false; }',
  '  });',
  '}',
  '</script>',
].join('');

test('a menu item and a button that opens a dialog share the title of the dialog', async () => {
  const page = await fixturePage(
    '',
    [
      '<main>',
      '<button aria-haspopup="menu" data-opens="menu">Basket</button>',
      '<div data-part="menu" hidden role="menu">',
      '<button data-opens="archive" role="menuitem">Archive grapes</button>',
      '<button data-opens="zoom" hidden role="menuitem">Zoom</button>',
      '<button data-opens="plant" role="menuitem">Plant...</button>',
      '<button onclick="location.assign(\'/elsewhere/\')" role="menuitem">Leave</button>',
      '</div>',
      '<dialog data-part="archive"><h2>Archive grapes</h2></dialog>',
      '<div aria-labelledby="plant-title" data-part="plant" hidden role="dialog"><p id="plant-title">Plant</p></div>',
      '<button aria-haspopup="dialog" data-opens="sort">Sort</button>',
      '<dialog aria-label="Sort" data-part="sort"></dialog>',
      '<button data-opens="zoom">Zoom</button>',
      '<dialog data-part="zoom"><h2>Grapes</h2></dialog>',
      '<button aria-haspopup="menu" hidden>Hidden</button>',
      '<button aria-haspopup="listbox" data-opens="zoom">Fruits</button>',
      '<div role="menu"><button data-opens="zoom" role="menuitem">Always open</button></div>',
      '</main>',
      OPENER_SCRIPT,
    ].join(''),
  );
  await expect(dialogOpenerProblems(page)).resolves.toStrictEqual([]);
});

test('a menu item or a button that names another operation is found', async () => {
  const page = await fixturePage(
    '',
    [
      '<main>',
      '<button aria-haspopup="true" data-opens="menu">Basket</button>',
      '<div data-part="menu" hidden role="menu">',
      '<button data-opens="clear" role="menuitem">Remove</button>',
      '<button data-opens="pick" role="menuitem">Pick</button>',
      '</div>',
      '<div aria-label="Clear the basket" data-part="clear" hidden role="alertdialog"></div>',
      '<dialog data-part="pick"><h2>Pick the pears</h2></dialog>',
      '<button aria-haspopup="dialog" aria-label="Choose" data-opens="pick">C</button>',
      '</main>',
      OPENER_SCRIPT,
    ].join(''),
  );
  await expect(dialogOpenerProblems(page)).resolves.toStrictEqual([
    '"Remove" opens the dialog "Clear the basket", give both the same title',
    '"Pick" opens the dialog "Pick the pears", give both the same title',
    '"Choose" opens the dialog "Pick the pears", give both the same title',
  ]);
});

test('a row carries the title before its values, and an icon carries only the verb', async () => {
  const page = await fixturePage('', basketPage('Basket'));
  await expect(dialogOpenerProblems(page)).resolves.toStrictEqual([]);
  const other = await fixturePage('', basketPage('Harvest'));
  await expect(dialogOpenerProblems(other)).resolves.toStrictEqual([
    '"Basket $ 5" opens the dialog "Harvest", give both the same title',
    '"Basket" opens the dialog "Harvest of grapes", give both the same title',
  ]);
});

function basketPage(title: string): string {
  return [
    '<main>',
    '<button aria-haspopup="dialog" data-opens="price"><b>Basket</b> <i>$ 5</i></button>',
    `<dialog data-part="price"><h2>${title}</h2></dialog>`,
    '<button aria-haspopup="dialog" aria-label="Basket" data-opens="basket"><svg><title>Wicker</title></svg><i hidden>Full</i></button>',
    `<dialog data-part="basket"><h2>${title} of grapes</h2></dialog>`,
    '</main>',
    OPENER_SCRIPT,
  ].join('');
}
