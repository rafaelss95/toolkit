import type { Page } from '@playwright/test';
import { visitEveryScreen } from '#source/pages/page-scroll';

const REQUIRED_DENSITY_NUMBER = 2;
const TOLERANCE_RATIO = 0.98;

export async function hiddenImageProblems(page: Page): Promise<ReadonlyArray<string>> {
  const paths = await page.evaluate(hiddenDownloads);
  return paths.map(
    (path) =>
      `downloads ${path} in the first load and hides it, give it loading="lazy" or a source for the screens that show it`,
  );
}

export async function imageSharpnessProblems(page: Page): Promise<ReadonlyArray<string>> {
  await visitEveryScreen(page, () => Promise.resolve());
  const images = await page.evaluate(shownImages);
  const problems = new Set<string>();
  for (const image of images) {
    const density = densityOf(image);
    if (density >= REQUIRED_DENSITY_NUMBER * TOLERANCE_RATIO) {
      continue;
    }
    const { path, widthInPixels } = image;
    problems.add(
      `shows ${path} ${String(Math.round(widthInPixels))} pixels wide with ${density.toFixed(1)} of its pixels in each, and a phone needs ${String(REQUIRED_DENSITY_NUMBER)} to look sharp`,
    );
  }
  return [...problems];
}

function hiddenDownloads(): ReadonlyArray<string> {
  const downloaded = new Set(performance.getEntriesByType('resource').map(({ name }) => name));
  const hidden = new Set<string>();
  const shown = new Set<string>();
  for (const image of document.images) {
    const addresses = image.checkVisibility() ? shown : hidden;
    addresses.add(image.currentSrc);
  }
  const paths: string[] = [];
  for (const address of hidden) {
    if (shown.has(address) || !downloaded.has(address)) {
      continue;
    }
    paths.push(new URL(address).pathname);
  }
  return paths.toSorted();
}

function densityOf({
  heightInPixels,
  naturalWidthInPixels,
  objectFit,
  pictureHeightInPixels,
  pictureWidthInPixels,
  widthInPixels,
}: ShownImage): number {
  const ownDensity = pictureWidthInPixels / naturalWidthInPixels;
  const boxDensities = [
    pictureWidthInPixels / widthInPixels,
    pictureHeightInPixels / heightInPixels,
  ];
  switch (objectFit) {
    case 'contain':
      return Math.max(...boxDensities);
    case 'none':
      return ownDensity;
    case 'scale-down':
      return Math.max(ownDensity, ...boxDensities);
  }
  return Math.min(...boxDensities);
}

async function shownImages(): Promise<ReadonlyArray<ShownImage>> {
  const shown: ShownImage[] = [];
  for (const image of document.images) {
    const { currentSrc: address } = image;
    if (!image.checkVisibility() || !image.complete || image.naturalWidth === 0) {
      continue;
    }
    let file: Blob | null = null;
    try {
      const response = await fetch(address);
      file = await response.blob();
    } catch {
      continue;
    }
    if (file.type.includes('svg')) {
      continue;
    }
    const picture = await createImageBitmap(file);
    const { objectFit, paddingBottom, paddingLeft, paddingRight, paddingTop } =
      getComputedStyle(image);
    const [bottom, left, right, top] = [paddingBottom, paddingLeft, paddingRight, paddingTop].map(
      (size) => Number(size.replace('px', '')),
    );
    shown.push({
      heightInPixels: image.clientHeight - Number(top) - Number(bottom),
      naturalWidthInPixels: image.naturalWidth,
      objectFit,
      path: new URL(address).pathname,
      pictureHeightInPixels: picture.height,
      pictureWidthInPixels: picture.width,
      widthInPixels: image.clientWidth - Number(left) - Number(right),
    });
  }
  return shown.filter(
    ({ heightInPixels, widthInPixels }) => heightInPixels > 0 && widthInPixels > 0,
  );
}

type ShownImage = {
  heightInPixels: number;
  naturalWidthInPixels: number;
  objectFit: string;
  path: string;
  pictureHeightInPixels: number;
  pictureWidthInPixels: number;
  widthInPixels: number;
};
