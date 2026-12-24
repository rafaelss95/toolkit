import type { Page } from '@playwright/test';
import type { ControlPoint } from '#source/pages/control-points';
import { controlPoints } from '#source/pages/control-points';
import { settle } from '#source/pages/page-scroll';

export const CONTROL_SELECTOR = 'a[href], button, summary, [role="button"], [role="tab"]';
const minimumArea = { heightInPixels: 44, widthInPixels: 24 } as const;

export function dialogTouchAreaProblems(
  page: Page,
  dialog: string,
): Promise<ReadonlyArray<string>> {
  return problemsInside(page, dialog);
}

export function touchAreaProblems(page: Page): Promise<ReadonlyArray<string>> {
  return problemsInside(page, 'body');
}

async function problemsInside(page: Page, container: string): Promise<ReadonlyArray<string>> {
  await settle(page);
  const problems: string[] = [];
  for (const control of await page.locator(container).locator(CONTROL_SELECTOR).all()) {
    const { areas, name } = await control.evaluate(touchAreas, {
      minimum: minimumArea,
      starts: await controlPoints(control),
    });
    const [largest] = areas.toSorted((one, other) => shareOfMinimum(other) - shareOfMinimum(one));
    if (largest == null) {
      continue;
    }
    problems.push(
      ...[
        sideProblems(name, 'tall', largest.heightInPixels, minimumArea.heightInPixels),
        sideProblems(name, 'wide', largest.widthInPixels, minimumArea.widthInPixels),
      ].flat(),
    );
  }
  return problems;
}

function shareOfMinimum({ heightInPixels, widthInPixels }: AreaSize): number {
  return Math.min(
    heightInPixels / minimumArea.heightInPixels,
    widthInPixels / minimumArea.widthInPixels,
  );
}

function sideProblems(
  name: string,
  side: string,
  sizeInPixels: number,
  minimumInPixels: number,
): ReadonlyArray<string> {
  return sizeInPixels >= minimumInPixels - 1
    ? []
    : [
        `"${name}" answers a finger on an area ${String(sizeInPixels)} pixels ${side}, and it needs ${String(minimumInPixels)}`,
      ];
}

function touchAreas(control: Element, { minimum, starts }: AreaSearch): TouchAreas {
  const isInSentence = (): boolean =>
    getComputedStyle(control).display === 'inline' &&
    (control.parentElement?.textContent ?? '').trim() !== (control.textContent ?? '').trim();
  if (isInSentence()) {
    return { areas: [], name: '' };
  }
  const isHit = (leftInPixels: number, topInPixels: number): boolean => {
    const hit = document.elementFromPoint(leftInPixels, topInPixels);
    return hit != null && control.contains(hit);
  };
  const reach = (start: ControlPoint, horizontalStep: number, verticalStep: number): number => {
    let pointCount = 0;
    while (
      pointCount < minimum.heightInPixels &&
      isHit(
        start.leftInPixels + pointCount * horizontalStep,
        start.topInPixels + pointCount * verticalStep,
      )
    ) {
      pointCount += 1;
    }
    return pointCount;
  };
  const areas: AreaSize[] = [];
  for (const start of starts) {
    if (!isHit(start.leftInPixels, start.topInPixels)) {
      continue;
    }
    areas.push({
      heightInPixels: reach(start, 0, 1) + reach(start, 0, -1) - 1,
      widthInPixels: reach(start, 1, 0) + reach(start, -1, 0) - 1,
    });
  }
  const name = control.getAttribute('aria-label') ?? control.textContent ?? '';
  return { areas, name: name.replaceAll(/\s+/gu, ' ').trim() };
}

type AreaSearch = { minimum: AreaSize; starts: ReadonlyArray<ControlPoint> };

type AreaSize = { heightInPixels: number; widthInPixels: number };

type TouchAreas = { areas: ReadonlyArray<AreaSize>; name: string };
