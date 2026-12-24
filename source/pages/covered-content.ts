import type { Page } from '@playwright/test';
import { quotedText } from '#source/pages/quoted-text';

const NEEDED_POINT_COUNT = 2;
const POINT_STEP_IN_PIXELS = 8;

export async function coveredContentProblems(page: Page): Promise<ReadonlyArray<string>> {
  await page.evaluate(markFloating);
  await page.evaluate(openCoversToPoints);
  const lines = await page.evaluate(contentLines, POINT_STEP_IN_PIXELS);
  const namesByCover = new Map<string, Set<string>>();
  for (const [lineNumber, { points, text }] of lines.entries()) {
    const found = await page.evaluate(coversOf, { lineNumber, points });
    const [cover] = found;
    if (cover == null || found.length < NEEDED_POINT_COUNT) {
      continue;
    }
    namesByCover.set(cover, (namesByCover.get(cover) ?? new Set()).add(quotedText(text)));
  }
  return Array.from(
    namesByCover,
    ([cover, names]) =>
      `keeps ${[...names].join(', ')} under ${cover} at its end, where no scroll brings it out, leave room below the content for what is fixed there`,
  );
}

function contentLines(stepInPixels: number): ReadonlyArray<ContentLine> {
  const sideCount = 2;
  const lines: ContentLine[] = [];
  for (const element of document.querySelectorAll<HTMLElement>('body *')) {
    const hasText = [...element.childNodes].some(
      (node) => node instanceof Text && node.data.trim().length > 0,
    );
    if (
      !(hasText || element.matches('a[href], button, input, select, summary, textarea')) ||
      element.closest('[data-toolkit-fixed]') != null ||
      !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    const letters = document.createRange();
    letters.selectNodeContents(element);
    const points: ScreenPoint[] = [];
    for (const box of hasText ? letters.getClientRects() : element.getClientRects()) {
      const topInPixels = (box.top + box.bottom) / sideCount;
      let leftInPixels = box.left;
      while (leftInPixels < box.right) {
        points.push({ leftInPixels, topInPixels });
        leftInPixels += stepInPixels;
      }
    }
    const name = element.getAttribute('aria-label') ?? element.textContent;
    element.dataset.toolkitLine = String(lines.length);
    lines.push({ points, text: name.replaceAll(/\s+/gu, ' ').trim() });
  }
  return lines;
}

function coversOf({ lineNumber, points }: CoverSearch): ReadonlyArray<string> {
  const content = document.querySelector(`[data-toolkit-line="${String(lineNumber)}"]`);
  const covers: string[] = [];
  for (const { leftInPixels, topInPixels } of points) {
    const hasLetter = (layer: Element): boolean =>
      [...layer.childNodes].some((node) => {
        const letters = document.createRange();
        letters.selectNode(node);
        const boxes = node instanceof Text ? [...letters.getClientRects()] : [];
        return boxes.some(
          ({ bottom, left, right, top }) =>
            Math.min(leftInPixels - left, right - leftInPixels) >= 0 &&
            Math.min(topInPixels - top, bottom - topInPixels) >= 0,
        );
      });
    const stack = document.elementsFromPoint(leftInPixels, topInPixels);
    const contentIndex = stack.findIndex((layer) => content?.contains(layer) === true);
    const cover = stack.slice(0, Math.max(contentIndex, 0)).find((layer) => {
      const { backgroundColor, backgroundImage } = getComputedStyle(layer);
      const hasSurface =
        !/^rgba\(.* 0\)$/u.test(backgroundColor) || backgroundImage !== 'none' || hasLetter(layer);
      const holder = layer.closest('[data-toolkit-cover]');
      return (
        holder?.contains(content) === false &&
        (hasSurface || layer.matches('canvas, img, svg, svg *, video'))
      );
    });
    const holder = cover?.closest<HTMLElement>('[data-toolkit-cover]');
    if (holder == null) {
      continue;
    }
    covers.push(holder.dataset.toolkitCover ?? holder.localName);
  }
  return covers;
}

function markFloating(): void {
  const sideCount = 2;
  const main = document.querySelector('main');
  for (const element of document.querySelectorAll<HTMLElement>('body *')) {
    const { position } = getComputedStyle(element);
    if (
      !['fixed', 'sticky'].includes(position) ||
      element.contains(main) ||
      !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    element.toggleAttribute('data-toolkit-fixed', position === 'fixed');
    const { bottom, top } = element.getBoundingClientRect();
    const isNotice =
      element.matches('[role$="dialog"]') ||
      (element.querySelector('h1, h2, h3, h4') != null && element.querySelector('button') != null);
    if (isNotice || (top + bottom) / sideCount < innerHeight / sideCount) {
      continue;
    }
    const className = [...element.classList].find((name) => !name.startsWith('astro-'));
    element.dataset.toolkitCover = className == null ? element.localName : `.${className}`;
  }
}

function openCoversToPoints(): void {
  const sideCount = 2;
  for (const cover of document.querySelectorAll<HTMLElement>('[data-toolkit-cover]')) {
    const isScenery =
      getComputedStyle(cover).pointerEvents === 'none' &&
      cover.getBoundingClientRect().top <= innerHeight / sideCount;
    if (isScenery) {
      delete cover.dataset.toolkitCover;
      continue;
    }
    for (const layer of [[cover], [...cover.querySelectorAll<HTMLElement>('*')]].flat()) {
      layer.style.setProperty('pointer-events', 'auto', 'important');
    }
  }
}

type ContentLine = { points: ReadonlyArray<ScreenPoint>; text: string };

type CoverSearch = { lineNumber: number; points: ReadonlyArray<ScreenPoint> };

type ScreenPoint = { leftInPixels: number; topInPixels: number };
