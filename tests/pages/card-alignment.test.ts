import { expect, test } from 'vitest';
import type { CardBox } from '#source/pages/card-alignment';
import { cardAlignmentProblems, misalignedColumns } from '#source/pages/card-alignment';
import { fixturePage } from '#tests/pages/fixture-page';

const CARD_STYLE =
  'section { display: flex; gap: 16px; padding: 8px; } .card { background: silver; border-radius: 16px; box-sizing: border-box; flex: 1 0 150px; padding: 16px; }';

test('cards side by side line up at every width', async () => {
  const aligned = await fixturePage(CARD_STYLE, twoCards('same'));
  await expect(cardAlignmentProblems(aligned)).resolves.toStrictEqual([]);
  const shifted = await fixturePage(
    `${CARD_STYLE} @media (min-width: 1300px) { .lower { margin-top: 12px; } }`,
    twoCards('lower'),
  );
  await expect(cardAlignmentProblems(shifted)).resolves.toStrictEqual([
    '.card (8 to 208) and .card (20 to 220) do not line up at 1440 pixels',
  ]);
});

test('a decorative card and a small badge never count', async () => {
  const page = await fixturePage(
    CARD_STYLE,
    '<main><section><div class="card" style="height: 200px"></div><div aria-hidden="true"><div class="card" style="height: 150px"></div></div><span class="card" style="flex: none; height: 40px"></span></section></main>',
  );
  await expect(cardAlignmentProblems(page)).resolves.toStrictEqual([]);
});

test('a stack of cards and the heading above it count as one column', () => {
  const single = box({ bottom: 300, label: '.single', left: 0, right: 100, top: 0 });
  const heading = box({ bottom: 80, label: '.heading', left: 120, right: 220, top: 0 });
  const upper = box({ bottom: 180, label: '.upper', left: 120, right: 220, top: 100 });
  const lower = box({ bottom: 300, label: '.lower', left: 120, right: 220, top: 200 });
  expect(misalignedColumns({ cards: [single, upper, lower], headings: [heading] })).toStrictEqual(
    [],
  );
  expect(misalignedColumns({ cards: [single, upper, lower], headings: [] })).toStrictEqual([
    '.single (0 to 300) and .upper + .lower (100 to 300) do not line up',
  ]);
  const elsewhere = { ...lower, bottom: 400, sectionNumber: 1 };
  expect(misalignedColumns({ cards: [single, elsewhere], headings: [] })).toStrictEqual([]);
});

function twoCards(className: string): string {
  return `<main><section><div class="card" style="height: 200px"></div><div class="card ${className}" style="height: 200px"></div></section></main>`;
}

function box(changes: Omit<CardBox, 'sectionNumber'>): CardBox {
  return { sectionNumber: 0, ...changes };
}
