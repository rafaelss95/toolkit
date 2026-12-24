import type { Page } from '@playwright/test';
import type { PageBox } from '#source/pages/drawing-box';
import { drawingBoxes } from '#source/pages/drawing-box';

const CONTROL_SELECTOR =
  'a[href], button, input:not([type="checkbox"], [type="radio"], [type="range"]), select, summary, [role="button"], [role="tab"]';
const PINNED_POSITION_PATTERN = /absolute|fixed/u;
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
  const letters = await page.evaluate(letterBoxes);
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

export function isPinned(part: PagePart): boolean {
  return PINNED_POSITION_PATTERN.test(styleOf(part, 'position'));
}

export function styleOf(part: PagePart, property: StyleProperty): string {
  return part.style[property] ?? '';
}

function isPainted(color: string): boolean {
  return !TRANSPARENT_COLOR_PATTERN.test(color);
}

function letterBoxes(): ReadonlyArray<ReadonlyArray<PageBox>> {
  return Array.from(document.querySelectorAll('body, body *'), (element) => {
    const boxes: PageBox[] = [];
    for (const node of element.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || (node.textContent ?? '').trim().length === 0) {
        continue;
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const { bottom, left, right, top } of range.getClientRects()) {
        boxes.push({ bottom, left, right, top });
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
    const text = element.ariaLabel ?? element.textContent ?? '';
    parts.push({
      box: { bottom, left, right, top },
      drawingIndex: drawings.indexOf(element),
      index,
      isControl: element.matches(controlSelector),
      isDecoration: element.closest('[aria-hidden="true"]') != null,
      isNamed: part != null,
      look: [element.localName, part ?? '', ...[...element.classList].toSorted()].join('.'),
      name: text.replaceAll(/\s+/gu, ' ').trim().slice(0, nameLengthInCharacters),
      parentIndex: parentIndexOf(element),
      style: Object.fromEntries(
        properties.map((property) => [property, style.getPropertyValue(property)]),
      ),
      tag: element.localName,
    });
  }
  return parts;
}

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
  letterBoxes: ReadonlyArray<PageBox>;
  parent: PagePart | null;
};

type StyleProperty = (typeof styleProperties)[number];
