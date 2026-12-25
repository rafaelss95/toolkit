import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const screens = [
  { width: 320 },
  { width: 360 },
  { width: 390 },
  { width: 430 },
  { width: 600 },
  { width: 768 },
  { width: 820 },
  { width: 1024 },
  { width: 1252 },
  { width: 1386 },
  { width: 1440 },
  { width: 1920 },
] as const;

export async function sidewaysScrollProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  for (const { width } of screens) {
    await page.setViewportSize({ height: 800, width });
    if ((await page.evaluate(extraPageWidth)) <= 0) {
      continue;
    }
    await settle(page);
    const extraWidth = await page.evaluate(extraPageWidth);
    if (extraWidth <= 0) {
      continue;
    }
    problems.push(
      `scrolls sideways by ${String(extraWidth)} pixels at ${String(width)} pixels wide`,
    );
  }
  return problems;
}

function extraPageWidth(): number {
  const scrollers: Element[] = [document.documentElement];
  let ancestor = document.querySelector('main')?.parentElement ?? null;
  while (ancestor != null) {
    if (/auto|scroll/u.test(getComputedStyle(ancestor).overflowX)) {
      scrollers.push(ancestor);
    }
    ancestor = ancestor.parentElement;
  }
  return Math.max(...scrollers.map(({ clientWidth, scrollWidth }) => scrollWidth - clientWidth));
}
