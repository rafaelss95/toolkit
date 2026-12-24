import type { Page } from '@playwright/test';
import { scrollMain, SCROLLER_SELECTOR } from '#source/pages/page-scroll';
import { skipMotion } from '#source/pages/skip-motion';

const FREE_ROOM_IN_PIXELS = 24;
const TO_THE_END_RATIO = 1000;
const screens = [
  { height: 900, width: 1440 },
  { height: 1400, width: 1440 },
] as const;

export async function emptyScrollProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  for (const screen of screens) {
    await page.setViewportSize(screen);
    await skipMotion(page);
    await page.evaluate(scrollMain, 0);
    await skipMotion(page);
    const scroller = page.locator(SCROLLER_SELECTOR);
    const { contentEndInPixels, scrollInPixels } = await scroller.evaluate(contentRoom);
    if (scrollInPixels <= 1) {
      continue;
    }
    const freeInPixels = Math.min(await scroller.evaluate(freeHeight), await endFreeHeight(page));
    if (contentEndInPixels + FREE_ROOM_IN_PIXELS > freeInPixels) {
      continue;
    }
    problems.push(
      `scrolls by ${scrollInPixels.toFixed(0)} pixels at ${String(screen.width)} by ${String(screen.height)} though its content ends at ${contentEndInPixels.toFixed(0)} and the screen is free until ${freeInPixels.toFixed(0)}, take away the empty room at its end`,
    );
  }
  return problems;
}

async function endFreeHeight(page: Page): Promise<number> {
  await page.evaluate(scrollMain, TO_THE_END_RATIO);
  await skipMotion(page);
  return page.locator(SCROLLER_SELECTOR).evaluate(freeHeight);
}

function contentRoom(scroller: Element): ContentRoom {
  const main = document.querySelector('main');
  const drawnSelector =
    'a[href], button, canvas, embed, iframe, img, input, object, select, svg, textarea, video';
  const contents = [...scroller.querySelectorAll('*')].filter((element) => {
    const { backgroundColor, backgroundImage, borderWidth, boxShadow } = getComputedStyle(element);
    const hasSurface =
      !/^rgba\(.* 0\)$/u.test(backgroundColor) ||
      `${backgroundImage} ${boxShadow}` !== 'none none' ||
      borderWidth !== '0px';
    const hasText = [...element.childNodes].some(
      (node) => node instanceof Text && node.data.trim().length > 0,
    );
    const hasDrawnSide = ['::after', '::before'].some(
      (side) => !['none', 'normal'].includes(getComputedStyle(element, side).content),
    );
    const isDrawn = element.shadowRoot != null || element.matches(drawnSelector);
    return hasSurface || hasText || hasDrawnSide || isDrawn;
  });
  let contentEndInPixels = 0;
  for (const element of contents) {
    let holder: Element | null = element;
    while (holder != null && holder !== scroller && getComputedStyle(holder).position !== 'fixed') {
      holder = holder.parentElement;
    }
    if (holder !== scroller || element.contains(main) || !element.checkVisibility()) {
      continue;
    }
    contentEndInPixels = Math.max(contentEndInPixels, element.getBoundingClientRect().bottom);
  }
  return { contentEndInPixels, scrollInPixels: scroller.scrollHeight - scroller.clientHeight };
}

function freeHeight(scroller: Element): number {
  const sideCount = 2;
  const main = document.querySelector('main');
  const letters = document.createRange();
  const lines: DOMRect[] = [];
  for (const element of scroller.querySelectorAll(':not(:has(*))')) {
    letters.selectNodeContents(element);
    lines.push(...letters.getClientRects());
  }
  let freeInPixels = Math.min(innerHeight, scroller.getBoundingClientRect().bottom);
  for (const element of document.querySelectorAll('body *')) {
    const { bottom, left, right, top, width } = element.getBoundingClientRect();
    const isLow = top > innerHeight / sideCount;
    const isInTheWay =
      width > innerWidth / sideCount ||
      lines.some(
        (line) =>
          Math.min(line.right - left, right - line.left, line.bottom - top, bottom - line.top) > 0,
      );
    if (
      !(isLow && isInTheWay) ||
      element.contains(main) ||
      getComputedStyle(element).position !== 'fixed' ||
      !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    freeInPixels = Math.min(freeInPixels, top);
  }
  return freeInPixels;
}

type ContentRoom = { contentEndInPixels: number; scrollInPixels: number };
