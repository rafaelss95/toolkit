import type { Page } from '@playwright/test';

export async function skipLinkProblems(page: Page): Promise<ReadonlyArray<string>> {
  await page.keyboard.press('Tab');
  const problem = await page.evaluate(firstStopProblem);
  if (problem != null) {
    return [problem];
  }
  await page.keyboard.press('Enter');
  const hasArrived = await page.evaluate(() => {
    const target = document.querySelector(':target');
    return target != null && target.contains(document.activeElement);
  });
  return hasArrived
    ? []
    : ['moves no focus with the skip link, give its target an id and a tabindex of -1'];
}

function firstStopProblem(): string | null {
  const stop = document.activeElement;
  if (stop?.matches('a[href^="#"]') !== true) {
    return 'does not offer a skip link on the first Tab';
  }
  const { height, left, top, width } = stop.getBoundingClientRect();
  const sideCount = 2;
  const hit = document.elementFromPoint(left + width / sideCount, top + height / sideCount);
  return stop.contains(hit) ? null : 'hides the skip link while it has the focus';
}
