import type { Page } from '@playwright/test';

const roundLimits = { maximumRoundCount: 100, neededStillRoundCount: 2 } as const;

export async function showAround(page: Page, selector: string): Promise<void> {
  await page.locator(selector).evaluate((part) => {
    part.scrollIntoView({ behavior: 'instant', block: 'center' });
  });
  await skipMotionAround(page, selector);
}

export function skipMotionAround(page: Page, selector: string): Promise<void> {
  return page.evaluate(endMotionAround, { ...roundLimits, selector });
}

async function endMotionAround({
  maximumRoundCount,
  neededStillRoundCount,
  selector,
}: MotionSearch): Promise<void> {
  const part = document.querySelector(selector);
  const isAround = ({ effect }: Animation): boolean => {
    const target = effect instanceof KeyframeEffect ? effect.target : null;
    return target != null && part != null && (part.contains(target) || target.contains(part));
  };
  let stillRoundCount = 0;
  for (
    let roundCount = 0;
    stillRoundCount < neededStillRoundCount && roundCount < maximumRoundCount;
    roundCount += 1
  ) {
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
    const motions = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === 'running' &&
          animation.timeline === document.timeline &&
          animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY &&
          isAround(animation),
      );
    for (const motion of motions) {
      motion.finish();
    }
    stillRoundCount = motions.length > 0 ? 0 : stillRoundCount + 1;
  }
}

type MotionSearch = { maximumRoundCount: number; neededStillRoundCount: number; selector: string };
