import type { Browser, Page } from '@playwright/test';
import { chromium, webkit } from '@playwright/test';
import { PAGE_TOOLS_SCRIPT } from '#source/pages/page-tools';

const CLOSED_PROXY_ADDRESS = 'http://127.0.0.1:9';
const LOCAL_HOSTS = 'localhost,127.0.0.1';
const TRUE_LETTER_WIDTHS_SWITCH = '--font-render-hinting=none';
const WHOLE_PAINT_SWITCH = '--disable-partial-raster';

export enum PageEngine {
  CHROMIUM = 'Chromium',
  SAFARI = 'Safari',
}

export enum PageScreen {
  DESKTOP = 'desktop',
  PHONE = 'phone',
  PHONE_ON_ITS_SIDE = 'phone on its side',
  TABLET = 'tablet',
}

export enum PageTheme {
  DARK = 'dark',
  LIGHT = 'light',
}

const launchOptions = { proxy: { bypass: LOCAL_HOSTS, server: CLOSED_PROXY_ADDRESS } } as const;
const screenOptions = {
  [PageScreen.DESKTOP]: { viewport: { height: 900, width: 1440 } },
  [PageScreen.PHONE]: { hasTouch: true, isMobile: true, viewport: { height: 844, width: 390 } },
  [PageScreen.PHONE_ON_ITS_SIDE]: {
    hasTouch: true,
    isMobile: true,
    viewport: { height: 390, width: 844 },
  },
  [PageScreen.TABLET]: { hasTouch: true, isMobile: true, viewport: { height: 1180, width: 820 } },
} as const satisfies Record<PageScreen, ScreenOptions>;

export function launchBrowser({
  engine = PageEngine.CHROMIUM,
  hasRoundedLetters = false,
}: BrowserOptions = {}): Promise<Browser> {
  switch (engine) {
    case PageEngine.CHROMIUM:
      return chromium.launch({
        ...launchOptions,
        args: hasRoundedLetters ? [] : [TRUE_LETTER_WIDTHS_SWITCH, WHOLE_PAINT_SWITCH],
      });
    case PageEngine.SAFARI:
      return webkit.launch(launchOptions);
  }
}

export async function newPage(
  browser: Browser,
  {
    densityNumber = 1,
    hasReducedMotion = true,
    isPolicyOn = false,
    screen = PageScreen.DESKTOP,
    theme = PageTheme.LIGHT,
  }: PageOptions = {},
): Promise<Page> {
  const context = await browser.newContext({
    ...screenOptions[screen],
    bypassCSP: !isPolicyOn,
    colorScheme: theme,
    deviceScaleFactor: densityNumber,
    reducedMotion: hasReducedMotion ? 'reduce' : 'no-preference',
    timezoneId: 'UTC',
  });
  await context.addInitScript({ content: PAGE_TOOLS_SCRIPT });
  return context.newPage();
}

type BrowserOptions = { engine?: PageEngine; hasRoundedLetters?: boolean };

export type PageOptions = {
  densityNumber?: number;
  hasReducedMotion?: boolean;
  isPolicyOn?: boolean;
  screen?: PageScreen;
  theme?: PageTheme;
};

type ScreenOptions = { hasTouch?: boolean; isMobile?: boolean; viewport: ScreenSize };

type ScreenSize = { height: number; width: number };
