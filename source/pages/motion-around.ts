import type { Page } from '@playwright/test';
import type { PagePart } from '#source/pages/page-point';

const roundLimits = { maximumRoundCount: 100, neededStillRoundCount: 2 } as const;

export async function showAround(part: PagePart): Promise<void> {
  await part.evaluate((element) => {
    element.scrollIntoView({ behavior: 'instant', block: 'center' });
  });
  await skipMotionAround(part);
}

export function skipMotionAround(part: PagePart): Promise<void> {
  return part.evaluate(endMotionAround, roundLimits);
}

export async function stopStyledMotion(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '*, ::before, ::after { animation: none !important; transition: none !important; }',
  });
}

async function endMotionAround(
  part: Element,
  { maximumRoundCount, neededStillRoundCount }: RoundLimits,
): Promise<void> {
  const isAround = ({ effect }: Animation): boolean => {
    const target = effect instanceof KeyframeEffect ? effect.target : null;
    return target != null && (part.contains(target) || target.contains(part));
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

type RoundLimits = { maximumRoundCount: number; neededStillRoundCount: number };
