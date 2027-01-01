import type { Page } from '@playwright/test';
import type { PageBox } from '#source/pages/drawing-box';
import type { LetterBox, PagePart } from '#source/pages/page-parts';
import { numberFrom } from '#helpers/parsed-number.js';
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
import { scrollMain, settle } from '#source/pages/page-scroll';

const AREA_TAG_PATTERN = /^(?:aside|footer|header|nav|section)$/u;
const CENTER_PATTERN = /center|space-around|space-evenly/u;
const DEFAULT_ALIGNMENT_PATTERN = /legacy|normal|stretch/u;
const DRAWING_TOLERANCE_RATIO = 0.05;
const END_PATTERN = /baseline|end/u;
const LAYOUT_DISPLAY_PATTERN = /flex|grid/u;
const LOOSE_DISPLAY_PATTERN = /^(?:inline$|table)/u;
const MAXIMUM_BOX_RATIO = 0.5;
const MAXIMUM_SURFACE_HEIGHT_IN_PIXELS = 110;
const MINIMUM_GAP_IN_PIXELS = 8;
const PICTURE_TAG_PATTERN = /^(?:canvas|iframe|img|input|picture|select|svg|textarea|video)$/u;
const SIDE_COUNT = 2;
const TOLERANCE_IN_PIXELS = 2;
const scrolls = [{ screenCount: 0 }, { screenCount: 1 }, { screenCount: 1000 }] as const;

export async function centeredContentProblems(page: Page): Promise<ReadonlyArray<string>> {
  const maximumBoxHeight = (page.viewportSize()?.height ?? 0) * MAXIMUM_BOX_RATIO;
  const problems = new Map<string, ReadonlyArray<string>>();
  for (const { screenCount } of scrolls) {
    await page.evaluate(scrollMain, screenCount);
    await settle(page);
    for (const part of await readParts(page)) {
      if (problems.has(part.look) || isLoose(part)) {
        continue;
      }
      const found = isSmallSurface(part)
        ? offCenterProblems(part)
        : lowGapProblems(part, maximumBoxHeight);
      if (found.length > 0) {
        problems.set(part.look, found);
      }
    }
  }
  return [...problems.values()].flat();
}

function asideProblems(
  part: PagePart,
  boxes: ReadonlyArray<PageBox>,
  tolerance: number,
): ReadonlyArray<string> {
  const { left, right } = roomsOf(part, boxes);
  const contents = (['left', 'right'] as const).map((side) => {
    const end = pixelsOf(part, `padding-${side}`) + 1;
    return boxes.filter((box) => roomsOf(part, [box])[side] > end);
  });
  const distances = [boxes, ...contents].flatMap((sideBoxes) => {
    const rooms = sideBoxes.length === 0 ? null : roomsOf(part, sideBoxes);
    return rooms == null ? [] : [rooms.left - rooms.right];
  });
  return Math.min(...distances) <= tolerance && Math.max(...distances) >= -tolerance
    ? []
    : [
        `${nameOf(part)} has ${left.toFixed(1)} pixels on the left of its content and ${right.toFixed(1)} on the right, center the content`,
      ];
}

function contentBoxes(part: PagePart, reading: ContentReading): ReadonlyArray<PageBox> {
  const { isAcross, isDrawing, layer } = reading;
  const boxes = part.children.flatMap((child) => {
    if (isPinned(child)) {
      return [];
    }
    if (isDrawing && child.drawing != null) {
      return [child.drawing];
    }
    return isSolid(child) || (isAcross && (isSpread(child) || isWrapped(child)))
      ? [child.box]
      : contentBoxes(child, reading);
  });
  return [part.letterBoxes.map((letters) => letters[layer]), boxes]
    .flat()
    .filter(({ bottom, left, right, top }) => bottom - top > 1 && right - left > 1);
}

function hasColumns({ children }: PagePart): boolean {
  return children.some((child) =>
    children.some((other) => other !== child && isBeside(child.box, other.box)),
  );
}

function hasEqualPaddings(part: PagePart, one: keyof PageBox, other: keyof PageBox): boolean {
  return Math.abs(pixelsOf(part, `padding-${one}`) - pixelsOf(part, `padding-${other}`)) < 1;
}

function hasOnlyDrawings(part: PagePart): boolean {
  return (
    part.letterBoxes.length === 0 &&
    part.children.every(
      (child) =>
        isPinned(child) || child.drawing != null || (!isSolid(child) && hasOnlyDrawings(child)),
    )
  );
}

function insideOf(part: PagePart): PageBox {
  const { bottom, left, right, top } = part.box;
  return {
    bottom: bottom - pixelsOf(part, 'border-bottom-width'),
    left: left + pixelsOf(part, 'border-left-width'),
    right: right - pixelsOf(part, 'border-right-width'),
    top: top + pixelsOf(part, 'border-top-width'),
  };
}

function isCenteredAcross(part: PagePart): boolean {
  if (!hasEqualPaddings(part, 'left', 'right')) {
    return false;
  }
  const display = styleOf(part, 'display');
  if (!LAYOUT_DISPLAY_PATTERN.test(display)) {
    const isLine = part.children.every((child) => styleOf(child, 'display').startsWith('inline'));
    return isLine && styleOf(part, 'text-align') === 'center';
  }
  if (isColumn(part)) {
    return isStackCentered(part, 'align-items');
  }
  return (
    CENTER_PATTERN.test(styleOf(part, 'justify-content')) ||
    (display.includes('grid') && !hasColumns(part) && isStackCentered(part, 'justify-items'))
  );
}

function isCenteredDown(part: PagePart): boolean {
  const alignments = isColumn(part)
    ? [styleOf(part, 'justify-content')]
    : [styleOf(part, 'align-content'), styleOf(part, 'align-items')];
  const isAtEnd = alignments.some((alignment) => END_PATTERN.test(alignment));
  if (isAtEnd || !hasEqualPaddings(part, 'bottom', 'top')) {
    return false;
  }
  const isDeclared = alignments.some((alignment) => CENTER_PATTERN.test(alignment));
  const contents = part.children.filter((child) => !isPinned(child));
  const isHeldByChild = contents.length === 1 && contents.every((child) => isCenteredDown(child));
  return isDeclared || isHeldByChild || pixelsOf(part, 'padding-top') > 0;
}

function isColumn(part: PagePart): boolean {
  return (
    styleOf(part, 'display').includes('flex') &&
    styleOf(part, 'flex-direction').startsWith('column')
  );
}

function isInRow({ box, look, parent }: PagePart): boolean {
  const hasTwin = (parent?.children ?? []).some(
    (sibling) =>
      sibling.look === look &&
      Math.abs(sibling.box.bottom - box.bottom) < 1 &&
      Math.abs(sibling.box.top - box.top) < 1 &&
      isBeside(sibling.box, box),
  );
  return hasTwin || (parent != null && isInRow(parent));
}

function isLoose(part: PagePart): boolean {
  let holder: PagePart | null = part;
  while (holder != null && !isTilted(holder)) {
    holder = holder.parent;
  }
  return (
    holder != null ||
    LOOSE_DISPLAY_PATTERN.test(styleOf(part, 'display')) ||
    part.tag === 'fieldset' ||
    PICTURE_TAG_PATTERN.test(part.tag)
  );
}

function isOnCard(part: PagePart): boolean {
  let hasCard = false;
  let holder: PagePart | null = part;
  while (holder != null && holder.tag !== 'main' && !isPinned(holder)) {
    hasCard ||= hasSurface(holder) && !AREA_TAG_PATTERN.test(holder.tag);
    holder = holder.parent;
  }
  return hasCard && holder?.tag === 'main';
}

function isSmallSurface(part: PagePart): boolean {
  const { bottom, top } = part.box;
  return (
    bottom - top <= MAXIMUM_SURFACE_HEIGHT_IN_PIXELS &&
    (hasSurface(part) || (part.isControl && hasOnlyDrawings(part)))
  );
}

function isSolid(part: PagePart): boolean {
  return PICTURE_TAG_PATTERN.test(part.tag) || hasSurface(part);
}

function isSpread(part: PagePart): boolean {
  return (
    styleOf(part, 'justify-content').startsWith('space-') ||
    (styleOf(part, 'display').includes('grid') && hasColumns(part))
  );
}

function isStackCentered(part: PagePart, property: Parameters<typeof styleOf>[1]): boolean {
  const alignment = styleOf(part, property);
  return (
    alignment.includes('center') ||
    (styleOf(part, 'text-align') === 'center' && DEFAULT_ALIGNMENT_PATTERN.test(alignment))
  );
}

function isStretchedBox(part: PagePart, maximumHeight: number): boolean {
  const { bottom, top } = part.box;
  const isPadded = pixelsOf(part, 'padding-top') > 0 && isCenteredDown(part);
  const hasStickyChild = part.children.some((child) => styleOf(child, 'position') === 'sticky');
  const isPlaced = hasStickyChild || part.hasGhostContent || isInRow(part);
  return bottom - top <= maximumHeight && isPadded && !isPlaced && isOnCard(part);
}

function isWrapped(part: PagePart): boolean {
  return lineCountOf(lettersByBlock(part).get(part) ?? []) > 1;
}

function levelProblems(
  part: PagePart,
  contents: ReadonlyArray<ReadonlyArray<PageBox>>,
  tolerance: number,
): ReadonlyArray<string> {
  const rooms = contents.map((boxes) => roomsOf(part, boxes));
  const shown = rooms.at(-1);
  return shown == null || rooms.some(({ bottom, top }) => Math.abs(bottom - top) <= tolerance)
    ? []
    : [
        `${nameOf(part)} has ${shown.top.toFixed(1)} pixels above its content and ${shown.bottom.toFixed(1)} below, center the content`,
      ];
}

function lowGapProblems(part: PagePart, maximumHeight: number): ReadonlyArray<string> {
  const children = part.children.flatMap((child) => (isPinned(child) ? [] : [child.box]));
  const boxes = [part.letterBoxes.map(({ line }) => line), children].flat();
  if (!isStretchedBox(part, maximumHeight) || boxes.length === 0) {
    return [];
  }
  const { bottom, top } = roomsOf(part, boxes);
  return top < 0 || bottom - top <= MINIMUM_GAP_IN_PIXELS
    ? []
    : [
        `${nameOf(part)} leaves ${top.toFixed(0)} pixels above its content and ${bottom.toFixed(0)} below, center the content or let the box end with it`,
      ];
}

function nameOf({ name, tag }: PagePart): string {
  return `<${tag}> "${name}"`;
}

function offCenterProblems(part: PagePart): ReadonlyArray<string> {
  const isDrawing = hasOnlyDrawings(part);
  const reading = { isAcross: false, isDrawing, layer: 'glyphs' } as const;
  const boxes = contentBoxes(part, reading);
  const tolerance = isDrawing
    ? Math.max(TOLERANCE_IN_PIXELS, (part.box.bottom - part.box.top) * DRAWING_TOLERANCE_RATIO)
    : TOLERANCE_IN_PIXELS;
  if (
    boxes.length === 0 ||
    familyOf(part).some(({ hasGhostContent }) => hasGhostContent) ||
    Math.min(...Object.values(roomsOf(part, boxes))) < -tolerance
  ) {
    return [];
  }
  const cells = contentBoxes(part, { ...reading, isAcross: true });
  const contents = [contentBoxes(part, { ...reading, layer: 'line' }), boxes];
  const texts = [...lettersByBlock(part).values()];
  const isStretched =
    isInRow(part) && (texts.length > 1 || texts.some((letters) => lineCountOf(letters) > 1));
  return [
    isCenteredDown(part) && !isStretched ? levelProblems(part, contents, tolerance) : [],
    isCenteredAcross(part)
      ? [asideProblems(part, cells, tolerance), offAxisProblems(part)].flat()
      : [],
  ].flat();
}

function offAxisProblems(part: PagePart): ReadonlyArray<string> {
  const lines = Array.from(lettersByBlock(part).values(), (letters) =>
    unionBox(letters.map(({ glyphs }) => glyphs)),
  );
  const centers = lines.map(({ left, right }) => (left + right) / SIDE_COUNT);
  const widths = lines.map(({ left, right }) => right - left);
  if (
    lines.length < SIDE_COUNT ||
    spread(centers) > TOLERANCE_IN_PIXELS ||
    spread(widths) <= MINIMUM_GAP_IN_PIXELS
  ) {
    return [];
  }
  const { left, right } = roomsOf(part, lines);
  const distance = Math.abs(left - right) / SIDE_COUNT;
  return distance <= TOLERANCE_IN_PIXELS
    ? []
    : [
        `${nameOf(part)} centers its lines on each other ${distance.toFixed(0)} pixels to the ${left > right ? 'right' : 'left'} of its middle, pin what stands beside them to one side`,
      ];
}

function pixelsOf(part: PagePart, property: Parameters<typeof styleOf>[1]): number {
  return numberFrom(styleOf(part, property).replace('px', ''));
}

function roomsOf(part: PagePart, boxes: ReadonlyArray<PageBox>): PageBox {
  const inside = insideOf(part);
  const content = unionBox(boxes);
  return {
    bottom: inside.bottom - content.bottom,
    left: content.left - inside.left,
    right: inside.right - content.right,
    top: content.top - inside.top,
  };
}

function spread(sizes: ReadonlyArray<number>): number {
  return Math.max(...sizes) - Math.min(...sizes);
}

type ContentReading = { isAcross: boolean; isDrawing: boolean; layer: keyof LetterBox };
