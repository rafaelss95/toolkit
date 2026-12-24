import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const LIMIT_IN_MILLISECONDS = 5000;

export async function waitForShownPictures(page: Page): Promise<void> {
  await page.evaluate(loadShownPictures, LIMIT_IN_MILLISECONDS);
  await settle(page);
}

async function loadShownPictures(limitInMilliseconds: number): Promise<void> {
  const pictures = [...document.images].filter(({ complete }) => !complete);
  const loads = pictures.map(
    (picture) =>
      new Promise((resolve) => {
        const observer = new IntersectionObserver(([entry]) => {
          observer.unobserve(picture);
          if (entry?.isIntersecting !== true || picture.complete) {
            resolve(null);
          }
        });
        observer.observe(picture);
        picture.addEventListener('load', resolve, { once: true });
        picture.addEventListener('error', resolve, { once: true });
      }),
  );
  const limit = new Promise((resolve) => {
    globalThis.setTimeout(resolve, limitInMilliseconds);
  });
  await Promise.race([Promise.all(loads), limit]);
}
