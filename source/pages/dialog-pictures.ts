import type { Page, Route } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const DIMMED_PATTERN = /brightness\(0(?:\.\d+)?\)/u;
const DIMMER_PATTERN = /^rgba\((?:[1-5]?\d, ){3}0\.\d+\)$/u;
const DRAWING_PATTERN = /\.svg|^data:image\/svg/u;
const MAXIMUM_ICON_SIDE_IN_PIXELS = 80;
const MIDDLE_SHARE_RATIO = 0.5;
const TOLERANCE_IN_PIXELS = 1;

export async function holdPictures(page: Page): Promise<() => Promise<boolean>> {
  const routes: Route[] = [];
  const hold = async (route: Route): Promise<void> => {
    if (route.request().resourceType() === 'image') {
      routes.push(route);
      return;
    }
    await route.fallback();
  };
  await page.route('**/*', hold);
  return async () => {
    await page.unroute('**/*', hold);
    const addresses = await Promise.all(routes.map((route) => loadedAddress(route)));
    await page.evaluate(waitForPictures, addresses);
    await settle(page);
    return addresses.length > 0;
  };
}

export async function pictureLooks(
  page: Page,
  container: string,
): Promise<ReadonlyArray<PictureLook>> {
  const looks = await page.evaluate(readPictures, `${container} img`);
  return looks.filter(
    ({ box: { height, width }, isVisible, source }) =>
      isVisible &&
      Math.min(height, width) > MAXIMUM_ICON_SIDE_IN_PIXELS &&
      !DRAWING_PATTERN.test(source),
  );
}

export function isBrighterThanPage({
  dialogPictures,
  openerBox,
  pagePictures,
}: PictureComparison): boolean {
  const openerPictures = pagePictures.filter(({ box }) => coversMiddle(box, openerBox));
  const comparedPictures = openerPictures.length > 0 ? openerPictures : pagePictures;
  const [largest] = dialogPictures.toSorted((one, other) => areaOf(other) - areaOf(one));
  return (
    largest != null &&
    comparedPictures.length > 0 &&
    comparedPictures.every((picture) => isDimmed(picture)) &&
    !isDimmed(largest)
  );
}

function areaOf({ box: { height, width } }: PictureLook): number {
  return height * width;
}

function coversMiddle(picture: Box, opener: Box): boolean {
  const left = opener.left + opener.width * MIDDLE_SHARE_RATIO - picture.left;
  const top = opener.top + opener.height * MIDDLE_SHARE_RATIO - picture.top;
  return left > 0 && left < picture.width && top > 0 && top < picture.height;
}

function isDimmed({ box, filters, layers }: PictureLook): boolean {
  return (
    filters.some((filter) => DIMMED_PATTERN.test(filter)) ||
    layers.some(
      ({ color, height, width }) =>
        DIMMER_PATTERN.test(color) &&
        height > box.height - TOLERANCE_IN_PIXELS &&
        width > box.width - TOLERANCE_IN_PIXELS,
    )
  );
}

async function loadedAddress(route: Route): Promise<string> {
  await route.fallback();
  const response = await route.request().response();
  await response?.finished();
  return route.request().url();
}

function readPictures(selector: string): ReadonlyArray<PictureLook> {
  return Array.from(document.querySelectorAll<HTMLImageElement>(selector), (picture) => {
    const { height, left, top, width } = picture.getBoundingClientRect();
    const filters: string[] = [];
    const layers: PictureLayer[] = [];
    let element: Element | null = picture;
    while (element != null) {
      filters.push(getComputedStyle(element).filter);
      for (const pseudo of ['::before', '::after']) {
        const style = getComputedStyle(element, pseudo);
        if (style.position === 'absolute' && !style.zIndex.startsWith('-')) {
          layers.push({
            color: style.backgroundColor,
            height: Number(style.height.replace('px', '')),
            width: Number(style.width.replace('px', '')),
          });
        }
      }
      element = element.parentElement;
    }
    return {
      box: { height, left, top, width },
      filters,
      isVisible: picture.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      layers,
      source: picture.currentSrc,
    };
  });
}

async function waitForPictures(addresses: ReadonlyArray<string>): Promise<void> {
  const pictures = [...document.images].filter(({ currentSrc }) => addresses.includes(currentSrc));
  await Promise.allSettled(pictures.map((picture) => picture.decode()));
}

export type Box = { height: number; left: number; top: number; width: number };

type PictureComparison = {
  dialogPictures: ReadonlyArray<PictureLook>;
  openerBox: Box;
  pagePictures: ReadonlyArray<PictureLook>;
};

type PictureLayer = { color: string; height: number; width: number };

type PictureLook = {
  box: Box;
  filters: ReadonlyArray<string>;
  isVisible: boolean;
  layers: ReadonlyArray<PictureLayer>;
  source: string;
};
