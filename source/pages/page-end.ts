import type { Page } from '@playwright/test';
import type { PagePlaces } from '#source/pages/part-places';
import { coveredContentProblems } from '#source/pages/covered-content';
import { scrollMain, SCROLLER_SELECTOR } from '#source/pages/page-scroll';
import { markParts, readPlaces } from '#source/pages/part-places';
import { passEveryScreen, skipMotion } from '#source/pages/skip-motion';

const ARRIVAL_WHEEL_IN_PIXELS = 1_000_000;
const NEEDED_MOVE_COUNT = 2;
const PUSH_COUNT = 3;
const PUSH_WHEEL_IN_PIXELS = 200;
const SCREEN_BACK_RATIO = -1;
const STEADY_FRAME_COUNT = 6;
const TOLERANCE_IN_PIXELS = 1;

export async function pageEndProblems(page: Page): Promise<ReadonlyArray<string>> {
  await passEveryScreen(page);
  const pushed = await pushProblems(page);
  await page.locator(SCROLLER_SELECTOR).evaluate((scroller) => {
    scroller.scrollTo({ behavior: 'instant', top: scroller.scrollHeight });
  });
  await skipMotion(page);
  return [pushed, await coveredContentProblems(page)].flat();
}

export function pushedProblems(moments: ReadonlyArray<PagePlaces>): ReadonlyArray<string> {
  const [arrival, rest, ...pushes] = moments;
  if (arrival == null || rest == null) {
    return [];
  }
  const steps = pushes.map((push, index) => ({ after: push, before: pushes[index - 1] ?? rest }));
  const scrolledInPixels = Math.max(
    0,
    ...steps.map(({ after, before }) => Math.abs(after.scrollTop - before.scrollTop)),
  );
  if (scrolledInPixels > TOLERANCE_IN_PIXELS) {
    return [
      `moves by ${scrolledInPixels.toFixed(0)} pixels when a visitor keeps scrolling at its end, keep the room of what enters at the end from the start`,
    ];
  }
  const names = rest.parts.flatMap(({ name, top }, index) => {
    const isMoving = Math.abs(top - (arrival.parts[index]?.top ?? top)) > TOLERANCE_IN_PIXELS;
    const moves = steps.filter(({ after, before }) => {
      const [afterPart, beforePart] = [after.parts[index], before.parts[index]];
      return Math.abs((afterPart?.top ?? 0) - (beforePart?.top ?? 0)) > TOLERANCE_IN_PIXELS;
    });
    return isMoving || moves.length < NEEDED_MOVE_COUNT ? [] : [name];
  });
  return names.length === 0
    ? []
    : [
        `moves ${[...new Set(names)].join(', ')} each time a visitor keeps scrolling at its end, decide from the place where the scroll ends`,
      ];
}

async function pushProblems(page: Page): Promise<ReadonlyArray<string>> {
  await page.evaluate(scrollMain, SCREEN_BACK_RATIO);
  await skipMotion(page);
  await markParts(page, '[aria-hidden="true"]');
  const scroller = page.locator(SCROLLER_SELECTOR);
  const lengthInPixels = await scroller.evaluate(
    ({ clientHeight, scrollHeight }) => scrollHeight - clientHeight,
  );
  const point = await scroller.evaluate(wheelPoint);
  if (point == null || lengthInPixels <= TOLERANCE_IN_PIXELS) {
    return [];
  }
  await page.mouse.move(point.leftInPixels, point.topInPixels);
  const arrival = await placesAfterWheel(page, ARRIVAL_WHEEL_IN_PIXELS);
  if (arrival.scrollTop < lengthInPixels - TOLERANCE_IN_PIXELS) {
    return [];
  }
  const moments = [arrival, await readPlaces(page)];
  for (let pushCount = 0; pushCount < PUSH_COUNT; pushCount += 1) {
    moments.push(await placesAfterWheel(page, PUSH_WHEEL_IN_PIXELS));
  }
  return pushedProblems(moments);
}

async function placesAfterWheel(page: Page, distanceInPixels: number): Promise<PagePlaces> {
  await page.mouse.wheel(0, distanceInPixels);
  await page.locator(SCROLLER_SELECTOR).evaluate(waitForSteadyScroll, STEADY_FRAME_COUNT);
  return readPlaces(page);
}

async function waitForSteadyScroll(scroller: Element, neededFrameCount: number): Promise<void> {
  let steadyFrameCount = 0;
  let scrollTop = -1;
  while (steadyFrameCount < neededFrameCount) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
    steadyFrameCount = scroller.scrollTop === scrollTop ? steadyFrameCount + 1 : 0;
    ({ scrollTop } = scroller);
  }
}

function wheelPoint(scroller: Element): ScreenPoint | null {
  const shares = [{ share: 0.5 }, { share: 0.25 }, { share: 0.75 }] as const;
  const box = scroller.getBoundingClientRect();
  const top = Math.max(0, box.top);
  const height = Math.min(innerHeight, box.bottom) - top;
  for (const { share: topShare } of shares) {
    for (const { share: leftShare } of shares) {
      const leftInPixels = box.left + box.width * leftShare;
      const topInPixels = top + height * topShare;
      let element = document.elementFromPoint(leftInPixels, topInPixels);
      while (
        element != null &&
        element !== scroller &&
        !(
          element.scrollHeight > element.clientHeight &&
          /auto|scroll/u.test(getComputedStyle(element).overflowY)
        )
      ) {
        element = element.localName === 'iframe' ? null : element.parentElement;
      }
      if (element === scroller) {
        return { leftInPixels, topInPixels };
      }
    }
  }
  return null;
}

type ScreenPoint = { leftInPixels: number; topInPixels: number };
