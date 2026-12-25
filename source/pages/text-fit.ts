import type { Page } from '@playwright/test';
import { enlargeLetters, reloadAtWidth } from '#source/pages/letter-size';
import { settle } from '#source/pages/page-scroll';

const letterSizes = [
  { name: 'normal letters', ratio: 1 },
  { name: 'letters 1.3 times as large', ratio: 1.3 },
] as const;
const phoneScreens = [{ width: 320 }, { width: 360 }, { width: 390 }] as const;
const screens = [phoneScreens, { width: 768 }].flat();

export async function textFitProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  for (const { width } of screens) {
    await reloadAtWidth(page, width);
    for (const { name, ratio } of letterSizes) {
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
  const [{ width: smallestWidth }] = phoneScreens;
  const viewport = page.viewportSize();
  for (const { name, ratio } of letterSizes) {
    await page.setViewportSize({ height: 740, width: smallestWidth });
    await enlargeLetters(page, ratio);
    for (const { width } of phoneScreens) {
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
  const words = await page.evaluate(splitWords, { container, maximumLineCount: 2 });
  return [
    texts.map((text) => `"${text}" leaves its box with ${place}`),
    words.map(
      ({ lineCount, word }) =>
        `"${word}" is split into ${String(lineCount)} lines with ${place}, give it more room`,
    ),
  ].flat();
}

function markEdgeBoxes(container: string): void {
  for (const box of document.querySelectorAll(`${container}, ${container} *`)) {
    const { backgroundColor, backgroundImage, clipPath, display, overflowX, textOverflow } =
      getComputedStyle(box);
    const hasEdge =
      overflowX !== 'visible' ||
      backgroundImage !== 'none' ||
      !/(?:, | \/ )0\)$/u.test(backgroundColor);
    const isWholeInList =
      textOverflow === 'ellipsis' &&
      box.closest('[aria-haspopup="listbox"], [aria-haspopup="menu"], [role="combobox"]') != null;
    box.toggleAttribute('data-toolkit-cut', clipPath !== 'none' || isWholeInList);
    box.toggleAttribute('data-toolkit-edge', hasEdge && display !== 'inline');
  }
}

function splitWords({ container, maximumLineCount }: WordSearch): ReadonlyArray<SplitWord> {
  const words: SplitWord[] = [];
  const walker = document.createTreeWalker(
    document.querySelector(container) ?? document.body,
    NodeFilter.SHOW_TEXT,
  );
  while (walker.nextNode() != null) {
    const { currentNode: node } = walker;
    if (node.parentElement?.checkVisibility({ visibilityProperty: true }) !== true) {
      continue;
    }
    for (const { 0: word, index } of (node.textContent ?? '').matchAll(/\S+/gu)) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const lineCount = new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size;
      if (lineCount > maximumLineCount) {
        words.push({ lineCount, word });
      }
    }
  }
  return words;
}

function textsOutOfTheirBox({ container, toleranceInPixels }: TextSearch): ReadonlyArray<string> {
  const root = document.querySelector<HTMLElement>(container);
  if (root == null) {
    return [];
  }
  const halfRatio = 0.5;
  const scrollPattern = /auto|scroll/u;
  const isOutside = (range: Range, box: HTMLElement): boolean => {
    const letters = range.getBoundingClientRect();
    const edges = box.getBoundingClientRect();
    const [firstLine = letters] = range.getClientRects();
    const halfLineInPixels = firstLine.height * halfRatio;
    const { overflowX, overflowY } = getComputedStyle(box);
    const isCut =
      edges.height > 0 &&
      !scrollPattern.test(overflowY) &&
      (letters.top + halfLineInPixels < edges.top ||
        letters.bottom - halfLineInPixels > edges.bottom);
    const isWider =
      !scrollPattern.test(overflowX) &&
      (letters.left < edges.left - toleranceInPixels ||
        letters.right > edges.right + toleranceInPixels);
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
      box.matches('[data-toolkit-cut]')
    ) {
      continue;
    }
    if (isOutside(range, box)) {
      texts.push(text);
    }
  }
  return texts;
}

type SplitWord = { lineCount: number; word: string };

type TextSearch = { container: string; toleranceInPixels: number };

type WordSearch = { container: string; maximumLineCount: number };
