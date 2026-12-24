import type { Page } from '@playwright/test';
import { EndlessPageError } from '#source/errors/endless-page-error';

const decorationKeys = [
  'clipPath',
  'composite',
  'computedOffset',
  'easing',
  'filter',
  'offset',
  'opacity',
  'rotate',
  'scale',
  'transform',
  'translate',
] as const;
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
    await page.evaluate(nextFrames);
    const hadMotion = await page.evaluate(finishMotion, {
      allowedKeys: decorationKeys,
      limitInMilliseconds: 5000,
      selector,
    });
    stillRoundCount = hadMotion ? 0 : stillRoundCount + 1;
  }
}

async function finishMotion(wait: MotionWait): Promise<boolean> {
  const { allowedKeys, limitInMilliseconds, selector } = wait;
  const subject = document.querySelector(selector) ?? document.documentElement;
  const isAway = (element: Element): boolean => {
    const { bottom, left, right, top } = subject.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const isBeside = box.left >= right || box.right <= left;
    return isBeside || box.top >= bottom || box.bottom <= top;
  };
  const isLoose = (element: Element): boolean => {
    let part: Element | null = element;
    while (part != null && !part.contains(subject)) {
      const { overflowY, position } = getComputedStyle(part);
      const isScroller = part !== element && /auto|scroll/u.test(overflowY);
      if (isScroller || /fixed|sticky/u.test(position)) {
        return !isScroller;
      }
      part = part.parentElement;
    }
    return false;
  };
  const isDecoration = (effect: AnimationEffect | null): boolean => {
    if (!(effect instanceof KeyframeEffect) || effect.target == null) {
      return false;
    }
    const { pseudoElement, target } = effect;
    const keys = effect.getKeyframes().flatMap((frame) => Object.keys(frame));
    const parts = [target, ...target.querySelectorAll('*')];
    return (
      pseudoElement == null &&
      keys.every((key) => allowedKeys.includes(key)) &&
      !target.contains(subject) &&
      parts.every((part) => isAway(part) && !isLoose(part))
    );
  };
  const endings = document.getAnimations().flatMap(({ effect, finished, playState }) => {
    const isEndless = effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY;
    return playState !== 'running' || isEndless || isDecoration(effect) ? [] : [finished];
  });
  const limit = new Promise((resolve) => {
    globalThis.setTimeout(resolve, limitInMilliseconds);
  });
  await Promise.race([Promise.allSettled(endings), limit]);
  return endings.length > 0;
}

async function nextFrames(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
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

type MotionWait = {
  allowedKeys: ReadonlyArray<string>;
  limitInMilliseconds: number;
  selector: string;
};
