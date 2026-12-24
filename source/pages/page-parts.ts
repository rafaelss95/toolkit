import type { Page } from '@playwright/test';
import type { PageBox } from '#source/pages/drawing-box';
import { drawingBoxes } from '#source/pages/drawing-box';

const CONTROL_SELECTOR =
  'a[href], button, input:not([type="checkbox"], [type="radio"], [type="range"]), select, summary, [role="button"], [role="tab"]';
const PINNED_POSITION_PATTERN = /absolute|fixed/u;
const STRAIGHT_PATTERN = /^(?:none|matrix\([^,]+, 0, .+\))$/u;
const TRANSPARENT_COLOR_PATTERN = /^rgba\(.+, 0\)$| \/ 0\)$/u;
const styleProperties = [
  'align-content',
  'align-items',
  'background-clip',
  'background-color',
  'background-image',
  'border-bottom-color',
  'border-bottom-width',
  'border-left-width',
  'border-right-width',
  'border-top-color',
  'border-top-width',
  'box-shadow',
  'display',
  'flex-direction',
  'justify-content',
  'justify-items',
  'overflow-x',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'padding-top',
  'position',
  'rotate',
  'text-align',
  'transform',
] as const;

export async function readParts(page: Page): Promise<ReadonlyArray<PagePart>> {
  const drawings = await page.evaluate(drawingBoxes);
  const letters = await page.evaluate(measureLetters);
  const ghosts = await page.evaluate(ghostContents);
  const partsByIndex = new Map<number, PagePart>();
  for (const measured of await page.evaluate(measureParts, {
    controlSelector: CONTROL_SELECTOR,
    properties: styleProperties,
  })) {
    const parent = partsByIndex.get(measured.parentIndex) ?? null;
    const part = {
      ...measured,
      children: [],
      drawing: drawings[measured.drawingIndex] ?? null,
      hasGhostContent: ghosts[measured.index] ?? false,
      letterBoxes: letters[measured.index] ?? [],
      parent,
    };
    parent?.children.push(part);
    partsByIndex.set(measured.index, part);
  }
  return [...partsByIndex.values()];
}

export function familyOf(part: PagePart): ReadonlyArray<PagePart> {
  return [part, part.children.flatMap((child) => familyOf(child))].flat();
}

export function hasSurface(part: PagePart): boolean {
  const hasFill =
    styleOf(part, 'background-clip') !== 'text' &&
    (styleOf(part, 'background-image') !== 'none' || isPainted(styleOf(part, 'background-color')));
  const hasFrame = (['bottom', 'top'] as const).every(
    (side) =>
      styleOf(part, `border-${side}-width`) !== '0px' &&
      isPainted(styleOf(part, `border-${side}-color`)),
  );
  return hasFill || hasFrame || styleOf(part, 'box-shadow') !== 'none';
}

export function isBeside(one: PageBox, other: PageBox): boolean {
  return one.right <= other.left + 1 || other.right <= one.left + 1;
}

export function isPinned(part: PagePart): boolean {
  return PINNED_POSITION_PATTERN.test(styleOf(part, 'position'));
}

export function isTilted(part: PagePart): boolean {
  return styleOf(part, 'rotate') !== 'none' || !STRAIGHT_PATTERN.test(styleOf(part, 'transform'));
}

export function lettersByBlock(part: PagePart): ReadonlyMap<PagePart, ReadonlyArray<LetterBox>> {
  const boxesByBlock = new Map<PagePart, ReadonlyArray<LetterBox>>();
  for (const letters of familyOf(part)) {
    if (letters.letterBoxes.length === 0) {
      continue;
    }
    let block = letters;
    while (block !== part && styleOf(block, 'display') === 'inline') {
      block = block.parent ?? part;
    }
    boxesByBlock.set(block, [boxesByBlock.get(block) ?? [], letters.letterBoxes].flat());
  }
  return boxesByBlock;
}

export function unionBox(boxes: ReadonlyArray<PageBox>): PageBox {
  return {
    bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
    left: Math.min(...boxes.map(({ left }) => left)),
    right: Math.max(...boxes.map(({ right }) => right)),
    top: Math.min(...boxes.map(({ top }) => top)),
  };
}

export function styleOf(part: PagePart, property: StyleProperty): string {
  return part.style[property] ?? '';
}

function ghostContents(): ReadonlyArray<boolean> {
  const pinnedPattern = /absolute|fixed/u;
  return Array.from(document.querySelectorAll('body, body *'), (element) => {
    if (element.closest('svg') != null) {
      return false;
    }
    const hasHiddenChild = [...element.children].some(
      (child) =>
        !child.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
        child.getBoundingClientRect().height > 1 &&
        !pinnedPattern.test(getComputedStyle(child).position),
    );
    const hasGeneratedContent = ['::after', '::before'].some((name) => {
      const { content, position } = getComputedStyle(element, name);
      return !/^(?:none|normal)$/u.test(content) && !pinnedPattern.test(position);
    });
    return hasHiddenChild || hasGeneratedContent;
  });
}

function isPainted(color: string): boolean {
  return !TRANSPARENT_COLOR_PATTERN.test(color);
}

function measureLetters(): ReadonlyArray<ReadonlyArray<LetterBox>> {
  const context = new OffscreenCanvas(1, 1).getContext('2d');
  const inkOf = (letters: Element): Ink => {
    if (context == null) {
      return { capitalRatio: 0, lineRatio: 1 };
    }
    context.font = getComputedStyle(letters).font;
    const { actualBoundingBoxAscent, fontBoundingBoxAscent, fontBoundingBoxDescent } =
      context.measureText('H');
    const height = fontBoundingBoxAscent + fontBoundingBoxDescent;
    return {
      capitalRatio: (fontBoundingBoxAscent - actualBoundingBoxAscent) / height,
      lineRatio: fontBoundingBoxAscent / height,
    };
  };
  return Array.from(document.querySelectorAll('body, body *'), (element) => {
    const boxes: LetterBox[] = [];
    for (const node of element.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || (node.textContent ?? '').trim().length === 0) {
        continue;
      }
      const { capitalRatio, lineRatio } = inkOf(element);
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const { bottom, height, left, right, top } of range.getClientRects()) {
        const [capital, line] = [top + height * capitalRatio, top + height * lineRatio];
        boxes.push({ bottom, capital, left, line, right, top });
      }
    }
    return boxes;
  });
}

function measureParts({ controlSelector, properties }: PartSearch): ReadonlyArray<MeasuredPart> {
  const nameLengthInCharacters = 40;
  const elements = [...document.querySelectorAll<HTMLElement>('body, body *')];
  const drawings = elements.filter((element) => element.matches('svg'));
  const indexes = new Map<Element | null, number>(
    elements.map((element, index) => [element, index]),
  );
  const parts: MeasuredPart[] = [];
  const parentIndexOf = (element: Element): number => {
    let { parentElement: parent } = element;
    while (parent != null && getComputedStyle(parent).display === 'contents') {
      parent = parent.parentElement;
    }
    return indexes.get(parent) ?? -1;
  };
  for (const [index, element] of elements.entries()) {
    const isHidden = !element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    if (isHidden || element.parentElement?.closest('svg') != null) {
      continue;
    }
    const style = getComputedStyle(element);
    const { bottom, left, right, top } = element.getBoundingClientRect();
    const { part } = element.dataset;
    const text = [
      element.ariaLabel,
      element.textContent,
      element.getAttribute('class'),
      element.localName,
    ].find((name) => (name ?? '').trim().length > 0);
    parts.push({
      box: { bottom, left, right, top },
      drawingIndex: drawings.indexOf(element),
      index,
      isControl: element.matches(controlSelector),
      isDecoration: element.closest('[aria-hidden="true"]') != null,
      isNamed: part != null,
      look: [element.localName, part ?? '', ...[...element.classList].toSorted()].join('.'),
      name: (text ?? '').replaceAll(/\s+/gu, ' ').trim().slice(0, nameLengthInCharacters),
      parentIndex: parentIndexOf(element),
      style: Object.fromEntries(
        properties.map((property) => [property, style.getPropertyValue(property)]),
      ),
      tag: element.localName,
    });
  }
  return parts;
}

type Ink = { capitalRatio: number; lineRatio: number };

export type LetterBox = LetterLine & PageBox;

type LetterLine = { capital: number; line: number };

type MeasuredPart = PartLook & PartPlace;

export type PagePart = PartLook & PartTree;

type PartLook = {
  box: PageBox;
  isControl: boolean;
  isDecoration: boolean;
  isNamed: boolean;
  look: string;
  name: string;
  style: Readonly<Record<string, string>>;
  tag: string;
};

type PartPlace = { drawingIndex: number; index: number; parentIndex: number };

type PartSearch = { controlSelector: string; properties: ReadonlyArray<StyleProperty> };

type PartTree = {
  children: PagePart[];
  drawing: PageBox | null;
  hasGhostContent: boolean;
  letterBoxes: ReadonlyArray<LetterBox>;
  parent: PagePart | null;
};

type StyleProperty = (typeof styleProperties)[number];
