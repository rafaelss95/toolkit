import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const minimumArea = { heightInPixels: 44, widthInPixels: 24 } as const;

export async function touchAreaProblems(page: Page): Promise<ReadonlyArray<string>> {
  await settle(page);
  const areas = await page.evaluate(smallTouchAreas, minimumArea);
  return areas.flatMap(({ name, size: { heightInPixels, widthInPixels } }) =>
    [
      sideProblems(name, 'tall', heightInPixels, minimumArea.heightInPixels),
      sideProblems(name, 'wide', widthInPixels, minimumArea.widthInPixels),
    ].flat(),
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

function smallTouchAreas(minimum: AreaSize): ReadonlyArray<TouchArea> {
  const selector = 'a[href], button, summary, [role="button"], [role="tab"]';
  const sideCount = 2;
  const reachOf = (control: Element, horizontalStep: number, verticalStep: number): number => {
    const { height, left, top, width } = control.getBoundingClientRect();
    let pointCount = 0;
    while (pointCount < minimum.heightInPixels) {
      const hit = document.elementFromPoint(
        left + width / sideCount + pointCount * horizontalStep,
        top + height / sideCount + pointCount * verticalStep,
      );
      if (!control.contains(hit) || hit == null) {
        break;
      }
      pointCount += 1;
    }
    return pointCount;
  };
  const areas: TouchArea[] = [];
  for (const control of document.querySelectorAll(selector)) {
    const isInSentence =
      getComputedStyle(control).display === 'inline' &&
      (control.parentElement?.textContent ?? '').trim() !== (control.textContent ?? '').trim();
    if (
      isInSentence ||
      !control.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    control.scrollIntoView({ behavior: 'instant', block: 'center' });
    const widthInPixels = reachOf(control, 1, 0) + reachOf(control, -1, 0) - 1;
    const heightInPixels = reachOf(control, 0, 1) + reachOf(control, 0, -1) - 1;
    const isLarge =
      heightInPixels >= minimum.heightInPixels - 1 && widthInPixels >= minimum.widthInPixels - 1;
    if (isLarge || widthInPixels <= 0) {
      continue;
    }
    const name = control.getAttribute('aria-label') ?? control.textContent ?? '';
    areas.push({
      name: name.replaceAll(/\s+/gu, ' ').trim(),
      size: { heightInPixels, widthInPixels },
    });
  }
  return areas;
}

type AreaSize = { heightInPixels: number; widthInPixels: number };

type TouchArea = { name: string; size: AreaSize };
