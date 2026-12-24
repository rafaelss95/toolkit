import type { Page } from '@playwright/test';
import type { PagePart } from '#source/pages/page-point';
import { skipMotionAround } from '#source/pages/skip-motion';

export async function showAround(part: PagePart): Promise<void> {
  await part.evaluate(scrollToCenter);
  await skipMotionAround(part);
}

export async function stopStyledMotion(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '*, ::before, ::after { animation: none !important; transition: none !important; }',
  });
}

function scrollToCenter(part: Element): void {
  const boxes: ScrolledBox[] = [];
  for (let box = part.parentElement; box != null; box = box.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(box);
    boxes.push({ box, left: box.scrollLeft, overflowX, overflowY, top: box.scrollTop });
  }
  part.scrollIntoView({ behavior: 'instant', block: 'center' });
  for (const { box, left, overflowX, overflowY, top } of boxes) {
    box.scrollTo({
      behavior: 'instant',
      left: overflowX === 'hidden' ? left : box.scrollLeft,
      top: overflowY === 'hidden' ? top : box.scrollTop,
    });
  }
}

type ScrolledBox = {
  box: Element;
  left: number;
  overflowX: string;
  overflowY: string;
  top: number;
};
