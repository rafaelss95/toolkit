import { expect, test } from 'vitest';
import { tooltipProblems } from '#source/pages/tooltips';
import { fixturePage } from '#tests/pages/fixture-page';

const ICON = '<svg height="10" viewBox="0 0 1 1" width="10"></svg>';

test('a button that shows only an icon has a tooltip', async () => {
  const page = await fixturePage(
    '.gone { display: none; }',
    `<main><button title="Close">${ICON}</button><button data-tooltip="Share">${ICON}</button><button>${ICON}<span role="tooltip">Print</span></button><button aria-describedby="hint">${ICON}</button><span id="hint" role="tooltip">Zoom</span><button>${ICON} Save</button><button class="gone">${ICON}</button><button>Send</button></main>`,
  );
  await expect(tooltipProblems(page)).resolves.toEqual([]);
});

test('a button without a tooltip is found by its label or by its class', async () => {
  const page = await fixturePage(
    '',
    `<main><button aria-label="Close">${ICON}</button><button aria-describedby="note" class="share">${ICON}</button><p id="note">Grapes</p></main>`,
  );
  await expect(tooltipProblems(page)).resolves.toEqual([
    'the button "Close" shows only an icon and has no tooltip',
    'the button "share" shows only an icon and has no tooltip',
  ]);
});
