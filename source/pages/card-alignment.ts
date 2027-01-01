import type { Page } from '@playwright/test';

const TOLERANCE_IN_PIXELS = 1;
export const cardScreens = [
  { width: 390 },
  { width: 640 },
  { width: 820 },
  { width: 1024 },
  { width: 1100 },
  { width: 1280 },
  { width: 1440 },
] as const;

export async function cardAlignmentProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  for (const { width } of cardScreens) {
    await page.setViewportSize({ height: 900, width });
    for (const problem of misalignedColumns(await page.evaluate(sectionBoxes))) {
      problems.push(`${problem} at ${String(width)} pixels`);
    }
  }
  return problems;
}

export function misalignedColumns({ cards, headings }: SectionBoxes): ReadonlyArray<string> {
  const columnHeadings = headings.filter(
    (heading) =>
      cards.some((card) => isSideBySide(heading, card)) &&
      cards.some((card) => isRightBelow(heading, card)),
  );
  const problems: string[] = [];
  for (const cluster of groups([cards, columnHeadings].flat(), isSideBySide)) {
    const [first, ...others] = groups(cluster, sharesColumn).map((column) => columnExtent(column));
    if (first == null) {
      continue;
    }
    for (const other of others) {
      const isAligned =
        Math.abs(first.top - other.top) <= TOLERANCE_IN_PIXELS &&
        Math.abs(first.bottom - other.bottom) <= TOLERANCE_IN_PIXELS;
      if (isAligned) {
        continue;
      }
      problems.push(`${columnText(first)} and ${columnText(other)} do not line up`);
    }
  }
  return problems;
}

function sectionBoxes(): SectionBoxes {
  const thresholds = { heightInPixels: 100, radiusInPixels: 12, widthInPixels: 140 };
  const sections = [...document.querySelectorAll('main section')];
  const candidates = [...document.querySelectorAll('main section *')].filter((element) => {
    if (!element.checkVisibility() || element.closest('[aria-hidden="true"]') != null) {
      return false;
    }
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const hasSurface =
      style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
      style.backgroundImage !== 'none' ||
      style.boxShadow !== 'none';
    return (
      hasSurface &&
      Number(style.borderTopLeftRadius.replace(/[a-z%].*$/u, '')) >= thresholds.radiusInPixels &&
      box.height >= thresholds.heightInPixels &&
      box.width >= thresholds.widthInPixels
    );
  });
  const measure = (element: Element): CardBox => {
    const { bottom, left, right, top } = element.getBoundingClientRect();
    const section = element.closest('section');
    const className = [...element.classList].find((name) => !name.startsWith('astro-'));
    return {
      bottom,
      label: className == null ? element.tagName.toLowerCase() : `.${className}`,
      left,
      right,
      sectionNumber: section == null ? -1 : sections.indexOf(section),
      top,
    };
  };
  return {
    cards: candidates.flatMap((card) =>
      candidates.some((other) => other !== card && other.contains(card)) ? [] : [measure(card)],
    ),
    headings: Array.from(
      document.querySelectorAll('main section [data-part="section-heading"]'),
      (heading) => measure(heading),
    ),
  };
}

function columnExtent(column: ReadonlyArray<CardBox>): ColumnExtent {
  return {
    bottom: Math.max(...column.map((box) => box.bottom)),
    labels: column.map((box) => box.label),
    top: Math.min(...column.map((box) => box.top)),
  };
}

function columnText({ bottom, labels, top }: ColumnExtent): string {
  return `${labels.join(' + ')} (${top.toFixed(0)} to ${bottom.toFixed(0)})`;
}

function groups(
  boxes: ReadonlyArray<CardBox>,
  isLinked: (one: CardBox, other: CardBox) => boolean,
): ReadonlyArray<ReadonlyArray<CardBox>> {
  let linkedGroups: ReadonlyArray<ReadonlyArray<CardBox>> = [];
  for (const box of boxes) {
    const linked = linkedGroups.filter((group) => group.some((member) => isLinked(member, box)));
    const separate = linkedGroups.filter((group) => !linked.includes(group));
    linkedGroups = [separate, [[linked.flat(), box].flat()]].flat();
  }
  return linkedGroups;
}

function isRightBelow(heading: CardBox, card: CardBox): boolean {
  return (
    heading.sectionNumber === card.sectionNumber &&
    sharesColumn(heading, card) &&
    card.top >= heading.bottom - TOLERANCE_IN_PIXELS
  );
}

function isSideBySide(one: CardBox, other: CardBox): boolean {
  const isApart =
    one.right <= other.left + TOLERANCE_IN_PIXELS || other.right <= one.left + TOLERANCE_IN_PIXELS;
  const overlap = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
  return one.sectionNumber === other.sectionNumber && isApart && overlap > TOLERANCE_IN_PIXELS;
}

function sharesColumn(one: CardBox, other: CardBox): boolean {
  return Math.min(one.right, other.right) - Math.max(one.left, other.left) > TOLERANCE_IN_PIXELS;
}

export type CardBox = {
  bottom: number;
  label: string;
  left: number;
  right: number;
  sectionNumber: number;
  top: number;
};

type ColumnExtent = { bottom: number; labels: ReadonlyArray<string>; top: number };

type SectionBoxes = { cards: ReadonlyArray<CardBox>; headings: ReadonlyArray<CardBox> };
