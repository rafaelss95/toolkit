import { expect, test } from 'vitest';
import { tooltipProblems } from '#source/pages/tooltips';
import { fixturePage } from '#tests/pages/fixture-page';

const icon = '<svg height="10" viewBox="0 0 1 1" width="10"></svg>';

test('a button that shows only an icon has a tooltip', async () => {
  const page = await fixturePage(
    '.gone { display: none; } .ribbon { clip-path: polygon(0 0, 100% 0, 90% 50%, 100% 100%, 0 100%); display: block; }',
    `<main><button title="Close">${icon}</button><button data-tooltip="Share">${icon}</button><button>${icon}<span role="tooltip">Print</span></button><button aria-describedby="note hint">${icon}</button><p id="note">Grapes</p><span id="hint" role="tooltip">Zoom</span><button>${icon} Save</button><button>${icon}<span class="ribbon">Buy</span></button><svg height="10" role="button" width="10"><title>Turn</title></svg><button class="gone">${icon}</button><button>Send</button></main>`,
  );
  await expect(tooltipProblems(page)).resolves.toEqual([]);
});

test('a button without a tooltip is found by its label or by its class', async () => {
  const page = await fixturePage(
    '.only-read { clip-path: inset(50%); height: 1px; overflow: hidden; position: absolute; width: 1px; }',
    `<main><button aria-label="Close">${icon}</button><button class="print" title="">${icon}<span class="only-read">Print</span></button><svg class="zoom" height="10" role="button" width="10"><rect height="1" width="1" /></svg><button aria-describedby="note" class="share">${icon}</button><p id="note">Grapes</p></main>`,
  );
  await expect(tooltipProblems(page)).resolves.toEqual([
    'the button "Close" shows only an icon and has no tooltip',
    'the button "print" shows only an icon and has no tooltip',
    'the button "zoom" shows only an icon and has no tooltip',
    'the button "share" shows only an icon and has no tooltip',
  ]);
});
