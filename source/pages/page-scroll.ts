import type { Page } from '@playwright/test';
import { EndlessPageError } from '#source/errors/endless-page-error';

const MAXIMUM_ROUND_COUNT = 100;
const MAXIMUM_SCREEN_COUNT = 100;
const MOTION_LIMIT_IN_MILLISECONDS = 5000;
const NEEDED_STILL_ROUND_COUNT = 3;
export const SCREEN_STEP_RATIO = 0.8;
export const SCROLLER_SELECTOR = '[data-toolkit-scroller]';

export async function visitEveryScreen(page: Page, visit: () => Promise<void>): Promise<void> {
  await settle(page);
  await page.evaluate(scrollMain, 0);
  for (let screenCount = 0; screenCount < MAXIMUM_SCREEN_COUNT; screenCount += 1) {
    await settle(page);
    await visit();
    const hasMoved = await page.evaluate(scrollMain, SCREEN_STEP_RATIO);
    if (!hasMoved) {
      return;
    }
  }
  throw new EndlessPageError(MAXIMUM_SCREEN_COUNT);
}

export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  let stillRoundCount = 0;
  for (
    let roundCount = 0;
    stillRoundCount < NEEDED_STILL_ROUND_COUNT && roundCount < MAXIMUM_ROUND_COUNT;
    roundCount += 1
  ) {
    const hadMotion = await page.evaluate(finishMotion, MOTION_LIMIT_IN_MILLISECONDS);
    stillRoundCount = hadMotion ? 0 : stillRoundCount + 1;
  }
}

async function finishMotion(limitInMilliseconds: number): Promise<boolean> {
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
  const endings: Promise<unknown>[] = [];
  for (const animation of document.getAnimations()) {
    if (
      animation.playState !== 'running' ||
      animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY
    ) {
      continue;
    }
    endings.push(animation.finished);
  }
  const limit = new Promise((resolve) => {
    globalThis.setTimeout(resolve, limitInMilliseconds);
  });
  await Promise.race([Promise.allSettled(endings), limit]);
  return endings.length > 0;
}

export function scrollMain(stepRatio: number): boolean {
  const main = document.querySelector('main') ?? document.body;
  let scroller: Element | null = main;
  while (
    scroller != null &&
    (scroller.scrollHeight <= scroller.clientHeight ||
      !/auto|scroll/u.test(getComputedStyle(scroller).overflowY))
  ) {
    scroller = scroller.parentElement;
  }
  const target = scroller ?? document.scrollingElement ?? document.documentElement;
  for (const element of document.querySelectorAll('[data-toolkit-scroller]')) {
    element.toggleAttribute('data-toolkit-scroller', false);
  }
  target.toggleAttribute('data-toolkit-scroller', true);
  const before = target.scrollTop;
  const top = stepRatio === 0 ? 0 : before + target.clientHeight * stepRatio;
  target.scrollTo({ behavior: 'instant', top });
  return target.scrollTop !== before;
}
