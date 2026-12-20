import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const TOLERANCE_IN_PIXELS = 1;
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
      await page.evaluate(enlargeLetters, ratio);
      await settle(page);
      for (const text of await page.evaluate(textsOutOfTheirBox, TOLERANCE_IN_PIXELS)) {
        problems.push(`"${text}" leaves its box with ${name} at ${String(width)} pixels`);
      }
    }
  }
  return problems;
}

function enlargeLetters(ratio: number): void {
  if (ratio === 1) {
    return;
  }
  const elements = document.querySelectorAll<HTMLElement>('body, body :not(svg, svg *)');
  const sizes = Array.from(elements, (element) => getComputedStyle(element).fontSize);
  for (const [index, element] of elements.entries()) {
    const size = `calc(${sizes[index] ?? '1rem'} * ${String(ratio)})`;
    element.style.setProperty('font-size', size, 'important');
  }
}

function textsOutOfTheirBox(toleranceInPixels: number): ReadonlyArray<string> {
  const halfRatio = 0.5;
  const texts: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() != null) {
    const { currentNode: node } = walker;
    const text = node.textContent?.trim() ?? '';
    const range = document.createRange();
    range.selectNodeContents(node);
    const letters = range.getBoundingClientRect();
    const [firstLine = letters] = range.getClientRects();
    const halfLineInPixels = firstLine.height * halfRatio;
    let box = node.parentElement;
    while (box != null && box !== document.body) {
      const { backgroundColor, backgroundImage, display, overflowX } = getComputedStyle(box);
      const hasEdge =
        overflowX !== 'visible' ||
        backgroundImage !== 'none' ||
        !/(?:, | \/ )0\)$/u.test(backgroundColor);
      if (hasEdge && display !== 'inline') {
        break;
      }
      box = box.parentElement;
    }
    const edges = box?.getBoundingClientRect();
    const isHidden = box != null && getComputedStyle(box).clipPath !== 'none';
    if (text.length === 0 || letters.width === 0 || edges == null || isHidden) {
      continue;
    }
    const isCut =
      edges.height > 0 &&
      !/auto|scroll/u.test(getComputedStyle(box ?? document.body).overflowY) &&
      (letters.top + halfLineInPixels < edges.top ||
        letters.bottom - halfLineInPixels > edges.bottom);
    if (
      isCut ||
      letters.left < edges.left - toleranceInPixels ||
      letters.right > edges.right + toleranceInPixels
    ) {
      texts.push(text);
    }
  }
  return texts;
}
