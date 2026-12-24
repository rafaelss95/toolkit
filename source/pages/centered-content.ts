import type { Page } from '@playwright/test';
import type { PageBox } from '#source/pages/drawing-box';
import type { LetterBox, PagePart } from '#source/pages/page-parts';
import {
  familyOf,
  hasSurface,
  isBeside,
  isPinned,
  isTilted,
  lettersByBlock,
  readParts,
  styleOf,
  unionBox,
} from '#source/pages/page-parts';
import { scrollMain, settle } from '#source/pages/page-scroll';

const AREA_TAG_PATTERN = /^(?:article|aside|body|footer|header|main|nav|section)$/u;
const CENTER_PATTERN = /center|space-around|space-evenly/u;
const DEFAULT_ALIGNMENT_PATTERN = /legacy|normal|stretch/u;
const DRAWING_TOLERANCE_RATIO = 0.05;
const END_PATTERN = /baseline|end/u;
const LAYOUT_DISPLAY_PATTERN = /flex|grid/u;
const LOOSE_DISPLAY_PATTERN = /^(?:inline$|table)/u;
const MAXIMUM_BOX_RATIO = 0.5;
const MINIMUM_GAP_IN_PIXELS = 8;
const PICTURE_TAG_PATTERN = /^(?:canvas|iframe|img|input|picture|select|svg|textarea|video)$/u;
const SIDE_COUNT = 2;
const TOLERANCE_IN_PIXELS = 2;
const scrolls = [{ screenCount: 0 }, { screenCount: 1 }, { screenCount: 1000 }] as const;
const smallSurface = { heightInPixels: 110, sizeInPixels: 16 } as const;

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
  const isCentered = [boxes, ...contents].some((content) => {
    const rooms = content.length === 0 ? null : roomsOf(part, content);
    return rooms != null && Math.abs(rooms.left - rooms.right) <= tolerance;
  });
  return isCentered
    ? []
    : [
        `${nameOf(part)} has ${left.toFixed(1)} pixels on the left of its content and ${right.toFixed(1)} on the right, center the content`,
      ];
}

function capitalBox({ capital, left, line, right }: LetterBox): PageBox {
  return { bottom: line, left, right, top: capital };
}

function contentBoxes(part: PagePart, reading: ContentReading): ReadonlyArray<PageBox> {
  const { isAcross, isCapital, isDrawing } = reading;
  const boxes = part.children.flatMap((child) => {
    if (isPinned(child)) {
      return [];
    }
    if (isDrawing && child.drawing != null) {
      return [child.drawing];
    }
    return isSolid(child) || (isAcross && isSpread(child))
      ? [child.box]
      : contentBoxes(child, reading);
  });
  return [part.letterBoxes.map((letters) => (isCapital ? capitalBox(letters) : letters)), boxes]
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

function isInMain(part: PagePart): boolean {
  let holder: PagePart | null = part;
  while (holder != null && holder.tag !== 'main' && !isPinned(holder)) {
    holder = holder.parent;
  }
  return holder?.tag === 'main';
}

function isInRow({ box, look, parent }: PagePart): boolean {
  return (parent?.children ?? []).some(
    (sibling) =>
      sibling.look === look &&
      sibling.box.bottom > box.top &&
      sibling.box.top < box.bottom &&
      isBeside(sibling.box, box),
  );
}

function isLoneInMain(part: PagePart): boolean {
  return isInMain(part) && !isInRow(part);
}

function isLoose(part: PagePart): boolean {
  let holder: PagePart | null = part;
  while (holder != null && !isTilted(holder)) {
    holder = holder.parent;
  }
  return (
    holder != null ||
    LOOSE_DISPLAY_PATTERN.test(styleOf(part, 'display')) ||
    PICTURE_TAG_PATTERN.test(part.tag)
  );
}

function isSmallSurface(part: PagePart): boolean {
  const { bottom, left, right, top } = part.box;
  const height = bottom - top;
  const isSmall =
    height <= smallSurface.heightInPixels &&
    Math.min(height, right - left) >= smallSurface.sizeInPixels;
  return isSmall && (hasSurface(part) || (part.isControl && hasOnlyDrawings(part)));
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
  const isArea = AREA_TAG_PATTERN.test(part.tag) || bottom - top > maximumHeight;
  const isPadded = pixelsOf(part, 'padding-top') > 0 && isCenteredDown(part);
  return isPadded && !isArea && !part.hasGhostContent && isLoneInMain(part);
}

function levelProblems(
  part: PagePart,
  contents: ReadonlyArray<ReadonlyArray<PageBox>>,
  tolerance: number,
): ReadonlyArray<string> {
  const rooms = contents.map((boxes) => roomsOf(part, boxes));
  const lowest = rooms.at(-1);
  return lowest == null || rooms.some(({ bottom, top }) => Math.abs(bottom - top) <= tolerance)
    ? []
    : [
        `${nameOf(part)} has ${lowest.top.toFixed(1)} pixels above its content and ${lowest.bottom.toFixed(1)} below, center the content`,
      ];
}

function lowGapProblems(part: PagePart, maximumHeight: number): ReadonlyArray<string> {
  const children = part.children.flatMap((child) => (isPinned(child) ? [] : [child.box]));
  const boxes = [part.letterBoxes, children].flat();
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
  const reading = { isAcross: false, isCapital: false, isDrawing };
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
  const capitals = contentBoxes(part, { ...reading, isCapital: true });
  const isStretched = isInRow(part) && lettersByBlock(part).size > 1;
  const cells = contentBoxes(part, { ...reading, isAcross: true });
  return [
    isCenteredDown(part) && !isStretched ? levelProblems(part, [boxes, capitals], tolerance) : [],
    isCenteredAcross(part)
      ? [asideProblems(part, cells, tolerance), offAxisProblems(part)].flat()
      : [],
  ].flat();
}

function offAxisProblems(part: PagePart): ReadonlyArray<string> {
  const lines: PageBox[] = [];
  for (const [block, letters] of lettersByBlock(part)) {
    if (isPinned(block)) {
      continue;
    }
    lines.push(unionBox(letters.map((box) => capitalBox(box))));
  }
  const isStack = lines.every((line, index) => line.top >= (lines[index - 1]?.bottom ?? line.top));
  const centers = lines.map(({ left, right }) => (left + right) / SIDE_COUNT);
  const widths = lines.map(({ left, right }) => right - left);
  if (
    lines.length < SIDE_COUNT ||
    !isStack ||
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
  return Number(styleOf(part, property).replace('px', ''));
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

type ContentReading = { isAcross: boolean; isCapital: boolean; isDrawing: boolean };
