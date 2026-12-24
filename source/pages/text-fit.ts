import type { Page } from '@playwright/test';
import { enlargeLetters } from '#source/pages/letter-size';
import { settle } from '#source/pages/page-scroll';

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
      problems.push(...(await fitProblems(page, 'body', `${name} at ${String(width)} pixels`)));
    }
  }
  return problems;
}

export async function dialogTextFitProblems(
  page: Page,
  dialog: string,
): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  const [{ width: smallestWidth }] = screens;
  const viewport = page.viewportSize();
  for (const { name, ratio } of letterSizes) {
    await page.setViewportSize({ height: 740, width: smallestWidth });
    await enlargeLetters(page, ratio);
    for (const { width } of screens) {
      await page.setViewportSize({ height: 740, width });
      await settle(page);
      problems.push(...(await fitProblems(page, dialog, `${name} at ${String(width)} pixels`)));
    }
  }
  if (viewport != null) {
    await page.setViewportSize(viewport);
  }
  return problems;
}

async function fitProblems(
  page: Page,
  container: string,
  place: string,
): Promise<ReadonlyArray<string>> {
  await page.evaluate(markEdgeBoxes, container);
  const texts = await page.evaluate(textsOutOfTheirBox, { container, toleranceInPixels: 1 });
  return texts.map((text) => `"${text}" leaves its box with ${place}`);
}

function markEdgeBoxes(container: string): void {
  for (const box of document.querySelectorAll(`${container}, ${container} *`)) {
    const { backgroundColor, backgroundImage, display, overflowX } = getComputedStyle(box);
    const hasEdge =
      overflowX !== 'visible' ||
      backgroundImage !== 'none' ||
      !/(?:, | \/ )0\)$/u.test(backgroundColor);
    box.toggleAttribute('data-toolkit-edge', hasEdge && display !== 'inline');
  }
}

function textsOutOfTheirBox({ container, toleranceInPixels }: TextSearch): ReadonlyArray<string> {
  const root = document.querySelector<HTMLElement>(container);
  if (root == null) {
    return [];
  }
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
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() != null) {
    const { currentNode: node } = walker;
    const text = (node.textContent ?? '').trim();
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = node.parentElement?.closest<HTMLElement>('[data-toolkit-edge]') ?? root;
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

type TextSearch = { container: string; toleranceInPixels: number };
