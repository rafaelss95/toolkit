import type { Page } from '@playwright/test';
import type { PagePart, PagePoint } from '#source/pages/page-point';
import type { NamedPart } from '#source/pages/part-label';
import { partLabel, shortText } from '#source/pages/part-label';

export function edgePoints(part: PagePart): Promise<ReadonlyArray<EdgePoint>> {
  return part.evaluate(reachableEdges);
}

export async function hoverState(part: PagePart): Promise<HoverState> {
  const { edges, layoutHeightInPixels, layoutWidthInPixels, ...name } =
    await part.evaluate(readPart);
  const neighbors: Record<string, Neighbor> = {};
  for (const { edges: neighborEdges, key, text } of await part.evaluate(readNeighbors)) {
    neighbors[key] = { edges: neighborEdges, name: shortText(text) };
  }
  return { edges, label: partLabel(name), layoutHeightInPixels, layoutWidthInPixels, neighbors };
}

export function lostEdges(
  part: PagePart,
  points: ReadonlyArray<EdgePoint>,
): Promise<ReadonlyArray<string>> {
  return part.evaluate(edgesOutside, points);
}

export async function hoverParts(
  page: Page,
  selectors: ReadonlyArray<string>,
): Promise<ReadonlyArray<PagePart>> {
  await page.evaluate(markNeighbors);
  await page.evaluate(markLooks, selectors);
  return page.$$('[data-toolkit-hover="new"]');
}

function edgesOutside(part: Element, points: ReadonlyArray<EdgePoint>): ReadonlyArray<string> {
  const edges: string[] = [];
  for (const { edge, leftInPixels, topInPixels } of points) {
    if (part.contains(document.elementFromPoint(leftInPixels, topInPixels))) {
      continue;
    }
    edges.push(edge);
  }
  return edges;
}

function markLooks(selectors: ReadonlyArray<string>): void {
  const lookOf = (part: Element): string | null => {
    const matched = selectors.filter((selector) => part.matches(selector));
    return matched.length === 0
      ? null
      : [part.tagName, ...[...part.classList].toSorted(), matched.join(', ')].join(' ');
  };
  const looks = new Set<string | null>([null]);
  for (const part of document.querySelectorAll<HTMLElement>('[data-toolkit-hover]')) {
    looks.add(lookOf(part));
    part.dataset.toolkitHover = 'tested';
  }
  for (const part of document.querySelectorAll<HTMLElement>('body *')) {
    const look = lookOf(part);
    if (
      looks.has(look) ||
      !part.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    looks.add(look);
    part.dataset.toolkitHover = 'new';
  }
}

function markNeighbors(): void {
  const controlSelector = 'a, button, input, select, summary, textarea';
  for (const [index, part] of document.querySelectorAll<HTMLElement>('body *').entries()) {
    const hasText = [...part.childNodes].some(
      (node) => node instanceof Text && node.data.trim().length > 0,
    );
    if (hasText || part.matches(controlSelector)) {
      part.dataset.toolkitNeighbor = String(index);
    }
  }
}

function reachableEdges(part: Element): ReadonlyArray<EdgePoint> {
  const sideCount = 2;
  const { bottom, height, left, right, top, width } = part.getBoundingClientRect();
  const centerLeft = left + width / sideCount;
  const centerTop = top + height / sideCount;
  const walks = [
    { edge: 'bottom', leftInPixels: centerLeft, leftStep: 0, topInPixels: bottom - 1, topStep: -1 },
    { edge: 'left', leftInPixels: left + 1, leftStep: 1, topInPixels: centerTop, topStep: 0 },
    { edge: 'right', leftInPixels: right - 1, leftStep: -1, topInPixels: centerTop, topStep: 0 },
    { edge: 'top', leftInPixels: centerLeft, leftStep: 0, topInPixels: top + 1, topStep: 1 },
  ];
  const points: EdgePoint[] = [];
  part.toggleAttribute('data-toolkit-passed', false);
  for (const { edge, leftInPixels, leftStep, topInPixels, topStep } of walks) {
    const stepCount = (leftStep === 0 ? height : width) / sideCount;
    for (let step = 0; step < stepCount; step += 1) {
      const pointLeft = leftInPixels + leftStep * step;
      const pointTop = topInPixels + topStep * step;
      if (part.contains(document.elementFromPoint(pointLeft, pointTop))) {
        points.push({ edge, leftInPixels: pointLeft, topInPixels: pointTop });
        break;
      }
    }
  }
  part.toggleAttribute('data-toolkit-passed', true);
  return points;
}

function readNeighbors(part: Element): ReadonlyArray<NeighborBox> {
  const controlSelector = 'a, button, input, select, summary, textarea';
  const boxes: NeighborBox[] = [];
  const addBox = (key: string, text: string, box: DOMRect): void => {
    const { bottom, height, left, right, top, width } = box;
    const shownInPixels = Math.min(bottom, innerHeight - top, innerWidth - left, right);
    if (Math.min(height, width) > 1 && shownInPixels > 0) {
      boxes.push({ edges: [bottom, left, right, top], key, text });
    }
  };
  for (const neighbor of document.querySelectorAll<HTMLElement>('[data-toolkit-neighbor]')) {
    if (
      part.contains(neighbor) ||
      !neighbor.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    const { ariaLabel, childNodes, dataset, textContent } = neighbor;
    const { transform, translate } = getComputedStyle(neighbor);
    const key = [dataset.toolkitNeighbor, transform, translate].join('/');
    if (neighbor.matches(controlSelector) && !neighbor.contains(part)) {
      addBox(key, ariaLabel ?? textContent, neighbor.getBoundingClientRect());
    }
    const texts = [...childNodes].filter((node) => node instanceof Text);
    for (const [index, text] of texts.entries()) {
      const range = document.createRange();
      range.selectNode(text);
      addBox(`${key}/${String(index)}`, text.data, range.getBoundingClientRect());
    }
  }
  return boxes;
}

function readPart(part: HTMLElement): MeasuredPart {
  const { bottom, left, right, top } = part.getBoundingClientRect();
  return {
    classNames: [...part.classList],
    edges: [bottom, left, right, top],
    layoutHeightInPixels: part.offsetHeight,
    layoutWidthInPixels: part.offsetWidth,
    localName: part.localName,
    text: part.ariaLabel ?? part.textContent,
  };
}

type EdgeName = { edge: string };

export type EdgePoint = EdgeName & PagePoint;

export type HoverState = MeasuredBox & Surroundings;

type MeasuredBox = {
  edges: ReadonlyArray<number>;
  layoutHeightInPixels: number;
  layoutWidthInPixels: number;
};

type MeasuredPart = MeasuredBox & NamedPart;

export type Neighbor = { edges: ReadonlyArray<number>; name: string };

type NeighborBox = { edges: ReadonlyArray<number>; key: string; text: string };

type Surroundings = { label: string; neighbors: Readonly<Record<string, Neighbor>> };
