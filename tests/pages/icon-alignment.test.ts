import { expect, test } from 'vitest';
import { iconAlignmentProblems } from '#source/pages/icon-alignment';
import { fixturePage } from '#tests/pages/fixture-page';

const ICON_BODY =
  '<main><p data-part="text-with-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2"><path d="M4 12h16M12 4v17" /></svg><span>Download</span></p></main>';

test('an icon ends on the line of the text beside it', async () => {
  const aligned = await fixturePage(
    'p { align-items: baseline; display: flex; } svg { translate: 0 2px; }',
    ICON_BODY,
  );
  await expect(iconAlignmentProblems(aligned)).resolves.toStrictEqual([]);
});

test('an icon centered on its text is found', async () => {
  const page = await fixturePage('p { align-items: center; display: flex; }', ICON_BODY);
  await expect(iconAlignmentProblems(page)).resolves.toStrictEqual([
    expect.stringMatching(/^the icon beside "Download" ends [\d.]+ pixels below the line/u),
  ]);
});

test('an icon alone and a hidden text are left out', async () => {
  const page = await fixturePage(
    '[data-part] { display: none; }',
    `${ICON_BODY}<svg width="24" height="24"></svg>`,
  );
  await expect(iconAlignmentProblems(page)).resolves.toStrictEqual([]);
});

test('a moved shape is measured where it shows, and a shape that paints nothing is left out', async () => {
  const style = 'p { align-items: baseline; display: flex; }';
  const moved = await fixturePage(
    style,
    iconBody(
      '<defs><path d="M0 0v90" /></defs><path d="M0 0h24v24h-24z" fill="none" /><g transform="translate(0 4)"><path d="M4 4h16v16h-16z" /></g>',
    ),
  );
  await expect(iconAlignmentProblems(moved)).resolves.toStrictEqual([]);
  const raised = await fixturePage(style, iconBody('<path d="M4 4h16v10h-16z" />'));
  await expect(iconAlignmentProblems(raised)).resolves.toStrictEqual([
    'the icon beside "Download" ends 10.0 pixels above the line of the text',
  ]);
  const empty = await fixturePage(style, iconBody(''));
  await expect(iconAlignmentProblems(empty)).resolves.toStrictEqual([]);
});

test('the icon that shows is measured, also one that paints a shape of another picture', async () => {
  const page = await fixturePage(
    'p { align-items: baseline; display: flex; } .off { visibility: hidden; }',
    '<main><svg height="0" width="0"><symbol id="box"><path d="M4 4h16v10h-16z" fill="black" /></symbol></svg><p data-part="text-with-icon"><svg class="off" width="24" height="24"><path d="M0 0h24v24h-24z" /></svg><svg fill="none" width="24" height="24"><use href="#box" /></svg><span>Download</span></p></main>',
  );
  await expect(iconAlignmentProblems(page)).resolves.toStrictEqual([
    'the icon beside "Download" ends 10.0 pixels above the line of the text',
  ]);
});

function iconBody(shapes: string): string {
  return `<main><p data-part="text-with-icon"><svg width="24" height="24" viewBox="0 0 24 24">${shapes}</svg><span>Download</span></p></main>`;
}
