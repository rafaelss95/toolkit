import type { ElementHandle } from '@playwright/test';

export function reachableCenter(part: PagePart): Promise<PagePoint | null> {
  return part.evaluate(reachablePoint);
}

export function reachablePoint(part: Element): PagePoint | null {
  const sideCount = 2;
  const { height, left, top, width } = part.getBoundingClientRect();
  const leftInPixels = left + width / sideCount;
  const topInPixels = top + height / sideCount;
  const isReached = part.contains(document.elementFromPoint(leftInPixels, topInPixels));
  return isReached ? { leftInPixels, topInPixels } : null;
}

export type PagePart = ElementHandle<HTMLElement | SVGElement>;

export type PagePoint = { leftInPixels: number; topInPixels: number };
