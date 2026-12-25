import type { Locator, Page, Route } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const DIMMED_PATTERN = /brightness\(0(?:\.\d+)?\)/u;
const DRAWING_PATTERN = /\.svg|^data:image\/svg/u;
const IMAGE_PREFIX = 'data:image/png;base64,';
const MAXIMUM_DIMMED_LEVEL_NUMBER = 250;
const MAXIMUM_ICON_SIDE_IN_PIXELS = 80;
const MEASURED_ATTRIBUTE_NAME = 'data-toolkit-measured';
const MIDDLE_SHARE_RATIO = 0.5;
const WHITE_PICTURE_STYLE = `[${MEASURED_ATTRIBUTE_NAME}] { background: white !important; object-position: -99999px !important; transition: none !important; }`;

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

export async function isBrighterThanPage(
  page: Page,
  container: string,
  { openerBox, pagePictures }: PictureComparison,
): Promise<boolean> {
  const openerPictures = pagePictures.filter(({ box }) => coversMiddle(box, openerBox));
  const comparedPictures = openerPictures.length > 0 ? openerPictures : pagePictures;
  if (comparedPictures.length === 0 || !comparedPictures.every((picture) => isDimmed(picture))) {
    return false;
  }
  const dialogPictures = await pictureLooks(page, container);
  const [largest] = dialogPictures.toSorted((one, other) => areaOf(other) - areaOf(one));
  if (largest == null || isDimmed(largest)) {
    return false;
  }
  const whiteLevel = await paintedWhiteLevel(page.locator(`${container} img`).nth(largest.index));
  return whiteLevel > MAXIMUM_DIMMED_LEVEL_NUMBER;
}

function areaOf({ box: { height, width } }: PictureLook): number {
  return height * width;
}

async function brightestQuarterLevel(address: string): Promise<number> {
  const channelCount = 4;
  const darkerShareRatio = 0.75;
  const greenIndex = 1;
  const { data } = await pageTools.pixelsOf(await fetch(address));
  const levels = data.filter((_level, offset) => offset % channelCount === greenIndex).toSorted();
  return levels[Math.floor(levels.length * darkerShareRatio)] ?? 0;
}

function coversMiddle(picture: Box, opener: Box): boolean {
  const left = opener.left + opener.width * MIDDLE_SHARE_RATIO - picture.left;
  const top = opener.top + opener.height * MIDDLE_SHARE_RATIO - picture.top;
  return left > 0 && left < picture.width && top > 0 && top < picture.height;
}

function isDimmed({ filters }: PictureLook): boolean {
  return filters.some((filter) => DIMMED_PATTERN.test(filter));
}

async function loadedAddress(route: Route): Promise<string> {
  await route.fallback();
  const response = await route.request().response();
  await response?.finished();
  return route.request().url();
}

async function paintedWhiteLevel(picture: Locator): Promise<number> {
  await picture.evaluate((element, name) => {
    element.setAttribute(name, '');
  }, MEASURED_ATTRIBUTE_NAME);
  const image = await picture.screenshot({ animations: 'disabled', style: WHITE_PICTURE_STYLE });
  await picture.evaluate((element, name) => {
    element.removeAttribute(name);
  }, MEASURED_ATTRIBUTE_NAME);
  const address = `${IMAGE_PREFIX}${image.toString('base64')}`;
  return picture.page().evaluate(brightestQuarterLevel, address);
}

function readPictures(selector: string): ReadonlyArray<PictureLook> {
  return Array.from(document.querySelectorAll<HTMLImageElement>(selector), (picture, index) => {
    const { height, left, top, width } = picture.getBoundingClientRect();
    const filters: string[] = [];
    let element: Element | null = picture;
    while (element != null) {
      filters.push(getComputedStyle(element).filter);
      element = element.parentElement;
    }
    return {
      box: { height, left, top, width },
      filters,
      index,
      isVisible: picture.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      source: picture.currentSrc,
    };
  });
}

async function waitForPictures(addresses: ReadonlyArray<string>): Promise<void> {
  const pictures = [...document.images].filter(({ currentSrc }) => addresses.includes(currentSrc));
  await Promise.allSettled(pictures.map((picture) => picture.decode()));
}

export type Box = { height: number; left: number; top: number; width: number };

type PictureComparison = { openerBox: Box; pagePictures: ReadonlyArray<PictureLook> };

type PictureLook = {
  box: Box;
  filters: ReadonlyArray<string>;
  index: number;
  isVisible: boolean;
  source: string;
};
