import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const CONTROL_SELECTOR = 'a[href], button, summary, [role="button"], [role="tab"]';
const minimumArea = { heightInPixels: 44, widthInPixels: 24 } as const;
const shares = [{ share: 0.5 }, { share: 0.25 }, { share: 0.75 }] as const;
const startShares = shares.flatMap(({ share: topShare }) =>
  shares.map(({ share: leftShare }) => ({ leftShare, topShare })),
);

export async function touchAreaProblems(page: Page): Promise<ReadonlyArray<string>> {
  await settle(page);
  const problems: string[] = [];
  for (const control of await page.locator(CONTROL_SELECTOR).all()) {
    const area = await control.evaluate(touchArea, { minimum: minimumArea, starts: startShares });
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

function touchArea(control: Element, { minimum, starts }: AreaSearch): TouchArea | null {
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
  const shareOfMinimum = ({ heightInPixels, widthInPixels }: AreaSize): number =>
    Math.min(heightInPixels / minimum.heightInPixels, widthInPixels / minimum.widthInPixels);
  const reach = (start: DOMPoint, horizontalStep: number, verticalStep: number): number => {
    let pointCount = 0;
    while (
      pointCount < minimum.heightInPixels &&
      isHit(start.x + pointCount * horizontalStep, start.y + pointCount * verticalStep)
    ) {
      pointCount += 1;
    }
    return pointCount;
  };
  const areas: AreaSize[] = [];
  for (const { leftShare, topShare } of starts) {
    const start = new DOMPoint(
      Math.floor(left + width * leftShare),
      Math.floor(top + height * topShare),
    );
    if (!isHit(start.x, start.y)) {
      continue;
    }
    areas.push({
      heightInPixels: reach(start, 0, 1) + reach(start, 0, -1) - 1,
      widthInPixels: reach(start, 1, 0) + reach(start, -1, 0) - 1,
    });
  }
  const [largest = null] = areas.toSorted(
    (one, other) => shareOfMinimum(other) - shareOfMinimum(one),
  );
  const name = control.getAttribute('aria-label') ?? control.textContent ?? '';
  return largest == null ? null : { ...largest, name: name.replaceAll(/\s+/gu, ' ').trim() };
}

type AreaSearch = { minimum: AreaSize; starts: ReadonlyArray<StartShare> };

type AreaSize = { heightInPixels: number; widthInPixels: number };

type StartShare = { leftShare: number; topShare: number };

type TouchArea = { heightInPixels: number; name: string; widthInPixels: number };
