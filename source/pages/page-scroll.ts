import type { Page } from '@playwright/test';

const MAXIMUM_SCREEN_COUNT = 60;
const NEEDED_STILL_FRAME_COUNT = 3;
const SCREEN_STEP_RATIO = 0.8;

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
}

export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  let stillFrameCount = 0;
  while (stillFrameCount < NEEDED_STILL_FRAME_COUNT) {
    const hadMotion = await page.evaluate(finishMotion);
    stillFrameCount = hadMotion ? 0 : stillFrameCount + 1;
  }
}

async function finishMotion(): Promise<boolean> {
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
    endings.push(animation.finished.catch(() => null));
  }
  await Promise.all(endings);
  return endings.length > 0;
}

function scrollMain(stepRatio: number): boolean {
  const main = document.querySelector('main') ?? document.body;
  let scroller: Element | null = main;
  while (scroller != null && !/auto|scroll/u.test(getComputedStyle(scroller).overflowY)) {
    scroller = scroller.parentElement;
  }
  const target = scroller ?? document.scrollingElement ?? document.documentElement;
  const before = target.scrollTop;
  const top = stepRatio === 0 ? 0 : before + target.clientHeight * stepRatio;
  target.scrollTo({ behavior: 'instant', top });
  return target.scrollTop !== before;
}
