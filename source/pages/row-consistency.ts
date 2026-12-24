import type { Page } from '@playwright/test';
import type { PageBox } from '#source/pages/drawing-box';
import type { PagePart } from '#source/pages/page-parts';
import { cardScreens } from '#source/pages/card-alignment';
import { familyOf, hasSurface, isPinned, readParts, styleOf } from '#source/pages/page-parts';
import { settle } from '#source/pages/page-scroll';

const LAYOUT_DISPLAY_PATTERN = /flex|grid/u;
const MAXIMUM_SHORT_LINE_COUNT = 4;
const QUOTE_TAG_PATTERN = /^(?:blockquote|q)$/u;
const SIDE_COUNT = 2;
const STRAIGHT_PATTERN = /^(?:none|matrix\([^,]+, 0, .+\))$/u;
const TOLERANCE_IN_PIXELS = 1;
const screens = [[{ width: 360 }], cardScreens].flat();

export async function rowConsistencyProblems(page: Page): Promise<ReadonlyArray<string>> {
  const widthsByProblem = new Map<string, ReadonlyArray<number>>();
  for (const { width } of screens) {
    await page.setViewportSize({ height: 900, width });
    await settle(page);
    for (const problem of new Set(unevenRows(await readParts(page), width))) {
      widthsByProblem.set(problem, [widthsByProblem.get(problem) ?? [], width].flat());
    }
  }
  return Array.from(
    widthsByProblem,
    ([problem, widths]) => `${problem}, at ${widths.join(', ')} pixels`,
  );
}

function unevenRows(parts: ReadonlyArray<PagePart>, screenWidth: number): ReadonlyArray<string> {
  const mainParts = new Set(parts.flatMap((part) => (part.tag === 'main' ? familyOf(part) : [])));
  const problems: string[] = [];
  for (const layout of parts) {
    if (!LAYOUT_DISPLAY_PATTERN.test(styleOf(layout, 'display')) || layout.isDecoration) {
      continue;
    }
    const children = layout.children.filter((child) => !isPinned(child));
    const controls = children.filter((child) => child.isControl && hasSurface(child));
    problems.push(...rowsOf(controls, isLevel).flatMap((row) => unevenControls(row)));
    if (!mainParts.has(layout)) {
      continue;
    }
    for (const cards of rowsOf(children, isTwin)) {
      const wholeCards = cards.filter((card) => !isCut(card, screenWidth));
      const { lines, shifts } = unevenTexts(wholeCards);
      const isScrolled = wholeCards.length < cards.length;
      problems.push(...(isScrolled || lines.length === 0 ? shifts.slice(0, 1) : lines));
    }
  }
  return problems;
}

function blockOf(letters: PagePart, card: PagePart): PagePart {
  let block = letters;
  while (block !== card && styleOf(block, 'display') === 'inline') {
    block = block.parent ?? card;
  }
  return block;
}

function extremes<T>(
  items: ReadonlyArray<T>,
  sizeOf: (item: T) => number,
): ReadonlyArray<Extremes<T>> {
  const [lowest, ...others] = items.toSorted((one, other) => sizeOf(one) - sizeOf(other));
  const highest = others.at(-1);
  return highest == null || lowest == null ? [] : [{ highest, lowest }];
}

function isBeside(one: PageBox, other: PageBox): boolean {
  return (
    one.right <= other.left + TOLERANCE_IN_PIXELS || other.right <= one.left + TOLERANCE_IN_PIXELS
  );
}

function isCut({ box: { left, right }, parent }: PagePart, screenWidth: number): boolean {
  let isOutside = left < -TOLERANCE_IN_PIXELS || right > screenWidth + TOLERANCE_IN_PIXELS;
  for (let holder = parent; holder != null && !isOutside; holder = holder.parent) {
    isOutside =
      styleOf(holder, 'overflow-x') !== 'visible' &&
      (left < holder.box.left - TOLERANCE_IN_PIXELS ||
        right > holder.box.right + TOLERANCE_IN_PIXELS);
  }
  return isOutside;
}

function isLevel(one: PagePart, other: PagePart): boolean {
  const overlap = Math.min(one.box.bottom, other.box.bottom) - Math.max(one.box.top, other.box.top);
  const shorter = Math.min(one.box.bottom - one.box.top, other.box.bottom - other.box.top);
  return overlap > shorter / SIDE_COUNT;
}

function isStacked({ box, look, parent }: PagePart): boolean {
  return (parent?.children ?? []).some(
    (sibling) =>
      sibling.look === look && (sibling.box.top >= box.bottom || sibling.box.bottom <= box.top),
  );
}

function isTilted(part: PagePart): boolean {
  return styleOf(part, 'rotate') !== 'none' || !STRAIGHT_PATTERN.test(styleOf(part, 'transform'));
}

function isTwin(one: PagePart, other: PagePart): boolean {
  return one.look === other.look && Math.abs(one.box.top - other.box.top) <= TOLERANCE_IN_PIXELS;
}

function lineCountOf(boxes: ReadonlyArray<PageBox>): number {
  let lineBottom = Number.NEGATIVE_INFINITY;
  let lineCount = 0;
  for (const { bottom, top } of boxes.toSorted((one, other) => one.top - other.top)) {
    if ((bottom + top) / SIDE_COUNT < lineBottom) {
      continue;
    }
    lineBottom = bottom;
    lineCount += 1;
  }
  return lineCount;
}

function lineProblems(texts: ReadonlyArray<CardText>): ReadonlyArray<string> {
  return extremes(texts, ({ lineCount }) => lineCount).flatMap(({ highest, lowest }) =>
    highest.lineCount === lowest.lineCount || highest.lineCount > MAXIMUM_SHORT_LINE_COUNT
      ? []
      : [
          `"${highest.name}" takes ${String(highest.lineCount)} lines and "${lowest.name}" beside it takes ${String(lowest.lineCount)}, give the texts of a row the same number of lines`,
        ],
  );
}

function pathOf(text: PagePart, card: PagePart): string | null {
  const steps: string[] = [];
  let isNamed = false;
  for (let part: PagePart | null = text; part != null && part !== card; { parent: part } = part) {
    if (isPinned(part) || isStacked(part) || isTilted(part) || QUOTE_TAG_PATTERN.test(part.tag)) {
      return null;
    }
    if (!isNamed) {
      steps.push(part.look);
    }
    isNamed ||= part.isNamed;
  }
  return steps.join(' < ');
}

function rowsOf(
  parts: ReadonlyArray<PagePart>,
  isMatch: (one: PagePart, other: PagePart) => boolean,
): ReadonlyArray<ReadonlyArray<PagePart>> {
  const rows: PagePart[][] = [];
  for (const part of parts) {
    const row = rows.find((members) =>
      members.every((member) => isMatch(member, part) && isBeside(member.box, part.box)),
    );
    if (row == null) {
      rows.push([part]);
    } else {
      row.push(part);
    }
  }
  return rows;
}

function shiftProblems(texts: ReadonlyArray<CardText>): ReadonlyArray<string> {
  const isAligned = [
    ({ bottom }: PageBox): number => bottom,
    ({ top }: PageBox): number => top,
    ({ bottom, top }: PageBox): number => (bottom + top) / SIDE_COUNT,
  ].some((edgeOf) => {
    const edges = texts.map(({ box }) => edgeOf(box));
    return Math.max(...edges) - Math.min(...edges) <= TOLERANCE_IN_PIXELS;
  });
  return isAligned
    ? []
    : extremes(texts, ({ box }) => box.top).map(({ highest, lowest }) => {
        const distance = (highest.box.top - lowest.box.top).toFixed(0);
        return `"${highest.name}" in "${highest.cardName}" sits ${distance} pixels lower than "${lowest.name}" in "${lowest.cardName}" beside it, pin it to the same place in every card`;
      });
}

function textsOf(card: PagePart): ReadonlyMap<string, CardText> {
  const boxesByBlock = new Map<PagePart, ReadonlyArray<PageBox>>();
  for (const part of familyOf(card)) {
    if (part.letterBoxes.length === 0 || part.isDecoration) {
      continue;
    }
    const block = blockOf(part, card);
    boxesByBlock.set(block, [boxesByBlock.get(block) ?? [], part.letterBoxes].flat());
  }
  const texts = new Map<string, CardText>();
  for (const [block, boxes] of boxesByBlock) {
    const path = pathOf(block, card);
    if (path == null || texts.has(path)) {
      continue;
    }
    const [{ cardName } = { cardName: block.name }] = texts.values();
    texts.set(path, {
      box: {
        bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
        left: Math.min(...boxes.map(({ left }) => left)),
        right: Math.max(...boxes.map(({ right }) => right)),
        top: Math.min(...boxes.map(({ top }) => top)),
      },
      cardName,
      lineCount: lineCountOf(boxes),
      name: block.name,
    });
  }
  return texts;
}

function unevenTexts(cards: ReadonlyArray<PagePart>): UnevenTexts {
  const cardTexts = cards.map((card) => textsOf(card));
  const lines: string[] = [];
  const shifts: string[] = [];
  for (const path of new Set(cardTexts.flatMap((texts) => [...texts.keys()]))) {
    const texts = cardTexts.flatMap((card) => card.get(path) ?? []);
    lines.push(...lineProblems(texts));
    shifts.push(...shiftProblems(texts));
  }
  return { lines, shifts };
}

function unevenControls(controls: ReadonlyArray<PagePart>): ReadonlyArray<string> {
  return extremes(controls, ({ box }) => box.bottom - box.top).flatMap(({ highest, lowest }) => {
    const highestSize = highest.box.bottom - highest.box.top;
    const lowestSize = lowest.box.bottom - lowest.box.top;
    return highestSize - lowestSize <= TOLERANCE_IN_PIXELS
      ? []
      : [
          `"${highest.name}" is ${highestSize.toFixed(0)} pixels tall and "${lowest.name}" beside it is ${lowestSize.toFixed(0)}, give the controls of a row the same height`,
        ];
  });
}

type CardText = { box: PageBox; cardName: string; lineCount: number; name: string };

type Extremes<T> = { highest: T; lowest: T };

type UnevenTexts = { lines: ReadonlyArray<string>; shifts: ReadonlyArray<string> };
