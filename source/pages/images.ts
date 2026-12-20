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
  for (const { density, path, widthInPixels } of images) {
    if (density >= REQUIRED_DENSITY_NUMBER * TOLERANCE_RATIO) {
      continue;
    }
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

async function shownImages(): Promise<ReadonlyArray<ShownImage>> {
  const shown: ShownImage[] = [];
  for (const image of document.images) {
    const { currentSrc: address } = image;
    if (!image.checkVisibility() || !image.complete || image.naturalWidth === 0) {
      continue;
    }
    const file = await fetch(address).then(
      (response) => response.blob(),
      () => null,
    );
    if (file == null || file.type.includes('svg')) {
      continue;
    }
    const picture = await createImageBitmap(file);
    const { objectFit, paddingBottom, paddingLeft, paddingRight, paddingTop } =
      getComputedStyle(image);
    const [bottom = 0, left = 0, right = 0, top = 0] = [
      paddingBottom,
      paddingLeft,
      paddingRight,
      paddingTop,
    ].map((size) => Number(size.replace('px', '')));
    const width = image.clientWidth - left - right;
    const height = image.clientHeight - top - bottom;
    if (width <= 0 || height <= 0) {
      continue;
    }
    const ownDensity = picture.width / image.naturalWidth;
    const boxDensities = [picture.width / width, picture.height / height];
    const densities: Readonly<Record<string, number>> = {
      contain: Math.max(...boxDensities),
      none: ownDensity,
      'scale-down': Math.max(ownDensity, ...boxDensities),
    };
    shown.push({
      density: densities[objectFit] ?? Math.min(...boxDensities),
      path: new URL(address).pathname,
      widthInPixels: width,
    });
  }
  return shown;
}

type ShownImage = { density: number; path: string; widthInPixels: number };
