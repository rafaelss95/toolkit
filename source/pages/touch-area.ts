import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const CONTROL_SELECTOR = 'a[href], button, summary, [role="button"], [role="tab"]';
const minimumArea = { heightInPixels: 44, widthInPixels: 24 } as const;
const startShares = [{ share: 0.5 }, { share: 0.25 }, { share: 0.75 }] as const;

export async function touchAreaProblems(page: Page): Promise<ReadonlyArray<string>> {
  await settle(page);
  const problems: string[] = [];
  for (const control of await page.locator(CONTROL_SELECTOR).all()) {
    const area = await control.evaluate(touchArea, {
      limitInPixels: minimumArea.heightInPixels,
      starts: startShares,
    });
    if (area == null) {
      continue;
    }
    problems.push(
      ...[
        sideProblems(area.name, 'tall', area.heightInPixels, minimumArea.heightInPixels),
        sideProblems(area.name, 'wide', area.widthInPixels, minimumArea.widthInPixels),
      ].flat(),
    );
  }
  return problems;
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

function touchArea(control: Element, { limitInPixels, starts }: AreaSearch): TouchArea | null {
  const isInSentence =
    getComputedStyle(control).display === 'inline' &&
    (control.parentElement?.textContent ?? '').trim() !== (control.textContent ?? '').trim();
  if (
    isInSentence ||
    !control.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  ) {
    return null;
  }
  control.scrollIntoView({ behavior: 'instant', block: 'center' });
  const { height, left, top, width } = control.getBoundingClientRect();
  const isHit = (leftInPixels: number, topInPixels: number): boolean => {
    const hit = document.elementFromPoint(leftInPixels, topInPixels);
    return hit != null && control.contains(hit);
  };
  const hits: DOMPoint[] = [];
  for (const { share: topShare } of starts) {
    for (const { share: leftShare } of starts) {
      const point = new DOMPoint(
        Math.floor(left + width * leftShare),
        Math.floor(top + height * topShare),
      );
      if (!isHit(point.x, point.y)) {
        continue;
      }
      hits.push(point);
    }
  }
  if (hits.length === 0) {
    return null;
  }
  const reach = (start: DOMPoint, horizontalStep: number, verticalStep: number): number => {
    let pointCount = 0;
    while (
      pointCount < limitInPixels &&
      isHit(start.x + pointCount * horizontalStep, start.y + pointCount * verticalStep)
    ) {
      pointCount += 1;
    }
    return pointCount;
  };
  const name = control.getAttribute('aria-label') ?? control.textContent ?? '';
  return {
    heightInPixels: Math.max(...hits.map((hit) => reach(hit, 0, 1) + reach(hit, 0, -1) - 1)),
    name: name.replaceAll(/\s+/gu, ' ').trim(),
    widthInPixels: Math.max(...hits.map((hit) => reach(hit, 1, 0) + reach(hit, -1, 0) - 1)),
  };
}

type AreaSearch = { limitInPixels: number; starts: ReadonlyArray<StartShare> };

type StartShare = { share: number };

type TouchArea = { heightInPixels: number; name: string; widthInPixels: number };
