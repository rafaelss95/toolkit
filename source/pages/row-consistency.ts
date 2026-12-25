import type { Page } from '@playwright/test';
import type { PageBox } from '#source/pages/drawing-box';
import type { PagePart } from '#source/pages/page-parts';
import { cardScreens } from '#source/pages/card-alignment';
import {
  familyOf,
  hasSurface,
  isBeside,
  isPinned,
  isTilted,
  lettersByBlock,
  lineCountOf,
  readParts,
  styleOf,
  unionBox,
} from '#source/pages/page-parts';
import { settle } from '#source/pages/page-scroll';

const LAYOUT_DISPLAY_PATTERN = /flex|grid/u;
const LIST_TAG_PATTERN = /^(?:dd|dt|li)$/u;
const LONE_PLACE = '0/0';
const MAXIMUM_CARD_COUNT = 12;
const MAXIMUM_SHORT_LINE_COUNT = 4;
const QUOTE_TAG_PATTERN = /^(?:blockquote|q)$/u;
const RECORD_LIST_TAG = 'dl';
const SIDE_COUNT = 2;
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
    if (!LAYOUT_DISPLAY_PATTERN.test(styleOf(layout, 'display'))) {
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
      const comparesLines =
        !isScrolled &&
        !isInGallery(cards, children) &&
        !isRecordRow(layout, cards) &&
        lines.length > 0;
      problems.push(...(comparesLines ? lines : shifts.slice(0, 1)));
    }
  }
  return problems;
}

function extremes<T>(
  items: ReadonlyArray<T>,
  sizeOf: (item: T) => number,
): ReadonlyArray<Extremes<T>> {
  const [lowest, ...others] = items.toSorted((one, other) => sizeOf(one) - sizeOf(other));
  const highest = others.at(-1);
  return highest == null || lowest == null ? [] : [{ highest, lowest }];
}

function holdsCards(column: PagePart): boolean {
  const columnWidth = column.box.right - column.box.left;
  return familyOf(column).some(
    (part) =>
      part.tag === 'li' &&
      part !== column &&
      hasSurface(part) &&
      part.box.right - part.box.left > columnWidth / SIDE_COUNT,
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

function isInGallery(cards: ReadonlyArray<PagePart>, siblings: ReadonlyArray<PagePart>): boolean {
  const looks = new Set(cards.map(({ look }) => look));
  return siblings.filter(({ look }) => looks.has(look)).length > MAXIMUM_CARD_COUNT;
}

function isLevel(one: PagePart, other: PagePart): boolean {
  const overlap = Math.min(one.box.bottom, other.box.bottom) - Math.max(one.box.top, other.box.top);
  const shorter = Math.min(one.box.bottom - one.box.top, other.box.bottom - other.box.top);
  return overlap > shorter / SIDE_COUNT;
}

function isLone(text: PagePart, { bottom, top }: PageBox, card: PagePart): boolean {
  return familyOf(card).every((part) => {
    const isBesideText =
      part.box.bottom > top + TOLERANCE_IN_PIXELS && part.box.top < bottom - TOLERANCE_IN_PIXELS;
    const isSurface = hasSurface(part) && familyOf(part).includes(text);
    return isBesideText && !isSurface;
  });
}

function isRecordRow(layout: PagePart, cards: ReadonlyArray<PagePart>): boolean {
  return layout.tag === RECORD_LIST_TAG || cards.some((card) => holdsCards(card));
}

function isTwin(one: PagePart, other: PagePart): boolean {
  const [oneWidth, otherWidth] = [one.box.right - one.box.left, other.box.right - other.box.left];
  return (
    one.look === other.look &&
    Math.abs(one.box.top - other.box.top) <= TOLERANCE_IN_PIXELS &&
    Math.abs(oneWidth - otherWidth) <= TOLERANCE_IN_PIXELS
  );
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
    const place = stackPlaceOf(part);
    const isInList = LIST_TAG_PATTERN.test(part.tag) && place !== LONE_PLACE;
    if (isInList || isPinned(part) || isTilted(part) || QUOTE_TAG_PATTERN.test(part.tag)) {
      return null;
    }
    if (!isNamed) {
      steps.push([part.look, place].join(' '));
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

function stackPlaceOf({ box, look, parent }: PagePart): string {
  const siblings = (parent?.children ?? []).filter((sibling) => sibling.look === look);
  const aboveCount = siblings.filter((sibling) => sibling.box.bottom <= box.top).length;
  const belowCount = siblings.filter((sibling) => sibling.box.top >= box.bottom).length;
  return `${String(aboveCount)}/${String(belowCount)}`;
}

function textsOf(card: PagePart): ReadonlyMap<string, CardText> {
  const texts = new Map<string, CardText>();
  if (isTilted(card)) {
    return texts;
  }
  for (const [block, letters] of lettersByBlock(card)) {
    const box = unionBox(letters.map(({ line }) => line));
    const path = block.isDecoration ? null : pathOf(block, card);
    if (path == null || texts.has(path) || isLone(block, box, card)) {
      continue;
    }
    const [{ cardName } = { cardName: block.name }] = texts.values();
    texts.set(path, { box, cardName, lineCount: lineCountOf(letters), name: block.name });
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
