import type { Page } from '@playwright/test';
import { SCREEN_STEP_RATIO, scrollMain } from '#source/pages/page-scroll';

const MAXIMUM_SCREEN_COUNT = 100;
const roundLimits = { maximumRoundCount: 100, neededStillRoundCount: 3 } as const;

export async function passEveryScreen(page: Page): Promise<void> {
  await page.evaluate(scrollMain, 0);
  await skipMotion(page);
  for (let screenCount = 0; screenCount < MAXIMUM_SCREEN_COUNT; screenCount += 1) {
    const hasMoved = await page.evaluate(scrollMain, SCREEN_STEP_RATIO);
    if (!hasMoved) {
      return;
    }
    await skipMotion(page);
  }
}

export function skipMotion(page: Page): Promise<void> {
  return page.evaluate(endMotion, roundLimits);
}

async function endMotion({ maximumRoundCount, neededStillRoundCount }: RoundLimits): Promise<void> {
  let stillRoundCount = 0;
  for (
    let roundCount = 0;
    roundCount < maximumRoundCount && stillRoundCount < neededStillRoundCount;
    roundCount += 1
  ) {
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
    stillRoundCount += 1;
    for (const animation of document.getAnimations()) {
      if (
        animation.playState !== 'running' ||
        animation.timeline !== document.timeline ||
        animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY
      ) {
        continue;
      }
      animation.finish();
      stillRoundCount = 0;
    }
  }
}

type RoundLimits = { maximumRoundCount: number; neededStillRoundCount: number };
