import type { Page } from '@playwright/test';
import { enlargeLetters } from '#source/pages/letter-size';
import { settle } from '#source/pages/page-scroll';

const allowedOverflowInPixels = 1;
const letterSizes = [
  { name: 'normal letters', ratio: 1 },
  { name: 'letters 1.3 times as large', ratio: 1.3 },
] as const;
const screens = [{ width: 320 }, { width: 360 }, { width: 390 }] as const;

export async function textFitProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  for (const { width } of screens) {
    await page.setViewportSize({ height: 740, width });
    for (const { name, ratio } of letterSizes) {
      await page.reload();
      await enlargeLetters(page, ratio);
      await settle(page);
      await page.evaluate(markEdgeBoxes);
      for (const text of await page.evaluate(textsOutOfTheirBox, allowedOverflowInPixels)) {
        problems.push(`"${text}" leaves its box with ${name} at ${String(width)} pixels`);
      }
    }
  }
  return problems;
}

function markEdgeBoxes(): void {
  for (const box of document.querySelectorAll<HTMLElement>('body *')) {
    const { backgroundColor, backgroundImage, display, overflowX } = getComputedStyle(box);
    const hasEdge =
      overflowX !== 'visible' ||
      backgroundImage !== 'none' ||
      !/(?:, | \/ )0\)$/u.test(backgroundColor);
    if (hasEdge && display !== 'inline') {
      box.dataset.toolkitEdge = '';
    }
  }
}

function textsOutOfTheirBox(toleranceInPixels: number): ReadonlyArray<string> {
  const halfRatio = 0.5;
  const isOutside = (range: Range, box: HTMLElement): boolean => {
    const letters = range.getBoundingClientRect();
    const edges = box.getBoundingClientRect();
    const [firstLine = letters] = range.getClientRects();
    const halfLineInPixels = firstLine.height * halfRatio;
    const isCut =
      edges.height > 0 &&
      !/auto|scroll/u.test(getComputedStyle(box).overflowY) &&
      (letters.top + halfLineInPixels < edges.top ||
        letters.bottom - halfLineInPixels > edges.bottom);
    const isWider =
      letters.left < edges.left - toleranceInPixels ||
      letters.right > edges.right + toleranceInPixels;
    return isCut || isWider;
  };
  const texts: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() != null) {
    const { currentNode: node } = walker;
    const text = node.textContent?.trim() ?? '';
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = node.parentElement?.closest<HTMLElement>('[data-toolkit-edge]') ?? document.body;
    if (
      text.length === 0 ||
      range.getBoundingClientRect().width === 0 ||
      getComputedStyle(box).clipPath !== 'none'
    ) {
      continue;
    }
    if (isOutside(range, box)) {
      texts.push(text);
    }
  }
  return texts;
}
