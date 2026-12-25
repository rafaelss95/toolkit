import type { Page, Request } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';
import { settle } from '#source/pages/page-scroll';

const ANSWER_DELAY_IN_MILLISECONDS = 600;
const ANSWER_LIMIT_IN_MILLISECONDS = 5000;
const IS_OVER = 'over';
const MAXIMUM_SHIFT_SCORE = 0.05;
const SCORE_DIGIT_COUNT = 2;
const dataRequestTypes = new Set(['fetch', 'xhr']);

export async function steadyLoadProblems(
  page: Page,
  address: string,
): Promise<ReadonlyArray<string>> {
  await page.addInitScript(watchFloatingParts);
  await page.addInitScript(watchShifts);
  const lateRequests: Request[] = [];
  await page.route('**/*', async (route) => {
    if (dataRequestTypes.has(route.request().resourceType())) {
      lateRequests.push(route.request());
      await delay(ANSWER_DELAY_IN_MILLISECONDS);
    }
    await route.fallback();
  });
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
  const limit = delay(ANSWER_LIMIT_IN_MILLISECONDS, IS_OVER, { ref: false });
  for (const request of lateRequests) {
    const answer = await Promise.race([limit, request.response()]);
    if (answer === IS_OVER) {
      break;
    }
    await settle(page);
  }
  const { leavingNames, movedNames, shiftScore } = await page.evaluate(firstLoadReport);
  const problems = leavingNames.map(
    (name) =>
      `shows ${name} while it loads and then takes it away, decide from the place where things end`,
  );
  if (shiftScore > MAXIMUM_SHIFT_SCORE) {
    problems.push(
      `jumps while it loads, by ${shiftScore.toFixed(SCORE_DIGIT_COUNT)} of the screen, and moves ${movedNames.join(', ')}, keep the room of what comes late`,
    );
  }
  return problems;
}

function firstLoadReport(): LoadReport {
  const {
    toolkitLeaving = '',
    toolkitMoved = '',
    toolkitShift = '0',
  } = document.documentElement.dataset;
  return {
    leavingNames: toolkitLeaving.split(' ').filter((name) => name.length > 0),
    movedNames: toolkitMoved.split(' ').filter((name) => name.length > 0),
    shiftScore: Number(toolkitShift),
  };
}

function watchFloatingParts(): void {
  const edgeInPixels = 4;
  const sideCount = 2;
  const floating = new Set<Element>();
  const collectFloating = (): void => {
    const points = [edgeInPixels, innerWidth / sideCount, innerWidth - edgeInPixels].flatMap(
      (left) =>
        [edgeInPixels, innerHeight / sideCount, innerHeight - edgeInPixels].map((top) => ({
          left,
          top,
        })),
    );
    for (const { left, top } of points) {
      let element = document.elementFromPoint(left, top);
      while (element != null && getComputedStyle(element).position !== 'fixed') {
        element = element.parentElement;
      }
      if (element != null) {
        floating.add(element);
      }
    }
  };
  const leavingNames = (): ReadonlyArray<string> => {
    const names: string[] = [];
    for (const element of floating) {
      const { bottom, height, top } = element.getBoundingClientRect();
      if (pageTools.isVisible(element) && height > 0 && bottom > 0 && top < innerHeight) {
        continue;
      }
      names.push(element.classList.item(0) ?? element.localName);
    }
    return names;
  };
  const step = (): void => {
    collectFloating();
    document.documentElement.dataset.toolkitLeaving = leavingNames().join(' ');
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function watchShifts(): void {
  const movedNames = new Set<string>();
  let shiftScore = 0;
  const addShift = (entry: PerformanceEntry): void => {
    shiftScore += 'value' in entry && typeof entry.value === 'number' ? entry.value : 0;
  };
  const addMovedNames = (entry: PerformanceEntry): void => {
    const sources: ReadonlyArray<unknown> =
      'sources' in entry && Array.isArray(entry.sources) ? entry.sources : [];
    for (const source of sources) {
      const node =
        typeof source === 'object' && source != null && 'node' in source ? source.node : null;
      if (node instanceof Element) {
        movedNames.add(node.classList.item(0) ?? node.localName);
      }
    }
  };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      addShift(entry);
      addMovedNames(entry);
    }
    const { dataset } = document.documentElement;
    dataset.toolkitMoved = [...movedNames].join(' ');
    dataset.toolkitShift = String(shiftScore);
  }).observe({ buffered: true, type: 'layout-shift' });
}

type LoadReport = {
  leavingNames: ReadonlyArray<string>;
  movedNames: ReadonlyArray<string>;
  shiftScore: number;
};
