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
  await expect(iconAlignmentProblems(aligned)).resolves.toEqual([]);
});

test('an icon centered on its text is found', async () => {
  const page = await fixturePage('p { align-items: center; display: flex; }', ICON_BODY);
  await expect(iconAlignmentProblems(page)).resolves.toEqual([
    expect.stringMatching(/^the icon beside "Download" ends [\d.]+ pixels below the line/u),
  ]);
});

test('an icon alone and a hidden text are left out', async () => {
  const page = await fixturePage(
    '[data-part] { display: none; }',
    `${ICON_BODY}<svg width="24" height="24"></svg>`,
  );
  await expect(iconAlignmentProblems(page)).resolves.toEqual([]);
});
