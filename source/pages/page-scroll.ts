import type { Page } from '@playwright/test';
import { EndlessPageError } from '#source/errors/endless-page-error';

const MAXIMUM_ROUND_COUNT = 100;
const MAXIMUM_SCREEN_COUNT = 100;
const NEEDED_STILL_ROUND_COUNT = 3;
const PAGE_SELECTOR = ':root';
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
  throw new EndlessPageError(MAXIMUM_SCREEN_COUNT);
}

export async function settle(page: Page, selector = PAGE_SELECTOR): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  let stillRoundCount = 0;
  for (
    let roundCount = 0;
    stillRoundCount < NEEDED_STILL_ROUND_COUNT && roundCount < MAXIMUM_ROUND_COUNT;
    roundCount += 1
  ) {
    const hadMotion = await page.evaluate(finishMotion, { limitInMilliseconds: 5000, selector });
    stillRoundCount = hadMotion ? 0 : stillRoundCount + 1;
  }
}

async function finishMotion({ limitInMilliseconds, selector }: MotionWait): Promise<boolean> {
  const subject = document.querySelector(selector) ?? document.documentElement;
  const place = (): string => JSON.stringify(subject.getBoundingClientRect());
  const canReach = (target: Element | null): boolean => {
    if (target == null || target.contains(subject) || subject.contains(target)) {
      return true;
    }
    const own = subject.getBoundingClientRect();
    const other = target.getBoundingClientRect();
    return (
      other.left < own.right &&
      other.right > own.left &&
      other.top < own.bottom &&
      other.bottom > own.top
    );
  };
  const firstPlace = place();
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
  const endings: Promise<unknown>[] = [];
  for (const { effect, finished, playState } of document.getAnimations()) {
    if (
      playState !== 'running' ||
      effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY ||
      !canReach(effect instanceof KeyframeEffect ? effect.target : null)
    ) {
      continue;
    }
    endings.push(finished);
  }
  const limit = new Promise((resolve) => {
    globalThis.setTimeout(resolve, limitInMilliseconds);
  });
  await Promise.race([Promise.allSettled(endings), limit]);
  return endings.length > 0 || place() !== firstPlace;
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

type MotionWait = { limitInMilliseconds: number; selector: string };
