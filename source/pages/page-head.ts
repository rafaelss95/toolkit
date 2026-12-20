import type { Page } from '@playwright/test';

const HOME_SCREEN_ICON_SIDE_IN_PIXELS = 180;
const metaSelectors = {
  description: 'meta[name="description"]',
  'og:description': 'meta[property="og:description"]',
  'og:image': 'meta[property="og:image"]',
  'og:title': 'meta[property="og:title"]',
  robots: 'meta[name="robots"]',
} as const;
const neededTextNames = ['title', 'description', 'og:description', 'og:image', 'og:title'] as const;

export async function isListedInSearch(page: Page): Promise<boolean> {
  const { texts } = await page.evaluate(readHead, metaSelectors);
  return texts.robots?.includes('noindex') !== true;
}

export async function pageHeadProblems(page: Page): Promise<ReadonlyArray<string>> {
  const head = await page.evaluate(readHead, metaSelectors);
  if (!(await isListedInSearch(page))) {
    return homeScreenIconProblems(page, head.homeScreenIcons);
  }
  return [
    textProblems(head),
    addressProblems(head, new URL(page.url()).pathname),
    await shareImageProblems(page, head.texts['og:image'] ?? ''),
    await homeScreenIconProblems(page, head.homeScreenIcons),
  ].flat();
}

function addressProblems({ canonicalAddress }: PageHead, path: string): ReadonlyArray<string> {
  return URL.canParse(canonicalAddress) && new URL(canonicalAddress).pathname === path
    ? []
    : [`must name its production address with a canonical link that ends in ${path}`];
}

async function homeScreenIconProblems(
  page: Page,
  addresses: ReadonlyArray<string>,
): Promise<ReadonlyArray<string>> {
  if (addresses.length === 0) {
    return ['has no apple-touch-icon, the picture a phone shows for a saved page'];
  }
  const icons = await Promise.all(addresses.map((address) => page.evaluate(readIcon, address)));
  const hasRightIcon = icons.some(
    (icon) =>
      icon?.hasTransparency === false &&
      icon.height === HOME_SCREEN_ICON_SIDE_IN_PIXELS &&
      icon.width === HOME_SCREEN_ICON_SIDE_IN_PIXELS,
  );
  const side = String(HOME_SCREEN_ICON_SIDE_IN_PIXELS);
  return hasRightIcon
    ? []
    : [`needs an apple-touch-icon of ${side} by ${side} pixels without transparency`];
}

async function shareImageProblems(page: Page, address: string): Promise<ReadonlyArray<string>> {
  if (address.length === 0) {
    return [];
  }
  if (!URL.canParse(address)) {
    return [`shares the image ${address}, which needs the whole address`];
  }
  const { pathname } = new URL(address);
  const response = await page.request.get(new URL(pathname, page.url()).href);
  return response.ok() && (response.headers()['content-type'] ?? '').startsWith('image/')
    ? []
    : [`shares the image ${pathname}, which the site does not have`];
}

function textProblems({ texts }: PageHead): ReadonlyArray<string> {
  return neededTextNames.flatMap((name) =>
    (texts[name] ?? '').trim().length === 0 ? [`has no ${name} in its head`] : [],
  );
}

function readHead(selectors: Readonly<Record<string, string>>): PageHead {
  const texts: [string, string][] = [['title', document.title]];
  for (const [name, selector] of Object.entries(selectors)) {
    texts.push([name, document.querySelector<HTMLMetaElement>(selector)?.content ?? '']);
  }
  return {
    canonicalAddress: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
    homeScreenIcons: Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel~="apple-touch-icon"]'),
      ({ href }) => href,
    ),
    texts: Object.fromEntries(texts),
  };
}

async function readIcon(address: string): Promise<IconPicture | null> {
  const opaqueAlpha = 255;
  const channelCount = 4;
  const hasTransparencyOf = (bitmap: ImageBitmap): boolean => {
    const { height, width } = bitmap;
    const context = new OffscreenCanvas(width, height).getContext('2d');
    context?.drawImage(bitmap, 0, 0);
    const { data = [] } = context?.getImageData(0, 0, width, height) ?? {};
    for (let offset = channelCount - 1; offset < data.length; offset += channelCount) {
      if (data[offset] !== opaqueAlpha) {
        return true;
      }
    }
    return false;
  };
  const response = await fetch(address).catch(() => null);
  if (response?.ok !== true || response.headers.get('content-type') !== 'image/png') {
    return null;
  }
  const bitmap = await response
    .blob()
    .then((body) => createImageBitmap(body))
    .catch(() => null);
  if (bitmap == null) {
    return null;
  }
  const { height, width } = bitmap;
  return { hasTransparency: hasTransparencyOf(bitmap), height, width };
}

type IconPicture = { hasTransparency: boolean; height: number; width: number };

type PageHead = {
  canonicalAddress: string;
  homeScreenIcons: ReadonlyArray<string>;
  texts: Readonly<Record<string, string>>;
};
