import type { Page } from '@playwright/test';
import { EndlessPageError } from '#source/errors/endless-page-error';

const maximumRoundCount = 100;
const maximumScreenCount = 100;
const motionLimitInMilliseconds = 5000;
const neededStillRoundCount = 3;
const screenStepRatio = 0.8;

export async function visitEveryScreen(page: Page, visit: () => Promise<void>): Promise<void> {
  await settle(page);
  await page.evaluate(scrollMain, 0);
  for (let screenCount = 0; screenCount < maximumScreenCount; screenCount += 1) {
    await settle(page);
    await visit();
    const hasMoved = await page.evaluate(scrollMain, screenStepRatio);
    if (!hasMoved) {
      return;
    }
  }
  throw new EndlessPageError(maximumScreenCount);
}

export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  let stillRoundCount = 0;
  for (
    let roundCount = 0;
    stillRoundCount < neededStillRoundCount && roundCount < maximumRoundCount;
    roundCount += 1
  ) {
    const hadMotion = await page.evaluate(finishMotion, motionLimitInMilliseconds);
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

function scrollMain(stepRatio: number): boolean {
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
  const before = target.scrollTop;
  const top = stepRatio === 0 ? 0 : before + target.clientHeight * stepRatio;
  target.scrollTo({ behavior: 'instant', top });
  return target.scrollTop !== before;
}
