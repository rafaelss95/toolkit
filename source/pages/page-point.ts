import type { Locator } from '@playwright/test';

export function reachableCenter(part: Locator): Promise<PagePoint | null> {
  return part.evaluate(centerOf);
}

function centerOf(part: Element): PagePoint | null {
  const sideCount = 2;
  const { height, left, top, width } = part.getBoundingClientRect();
  const leftInPixels = left + width / sideCount;
  const topInPixels = top + height / sideCount;
  const isReached = part.contains(document.elementFromPoint(leftInPixels, topInPixels));
  return isReached ? { leftInPixels, topInPixels } : null;
}

export type PagePoint = { leftInPixels: number; topInPixels: number };
