import type { Browser, Page } from '@playwright/test';
import { chromium } from '@playwright/test';

const CLOSED_PROXY_ADDRESS = 'http://127.0.0.1:9';
const LOCAL_HOSTS = 'localhost,127.0.0.1';
const NAME_HELPER_SCRIPT = 'globalThis.__name ??= (value) => value;';
const desktopViewport = { height: 900, width: 1440 } as const;
const phoneViewport = { height: 844, width: 390 } as const;

export enum PageTheme {
  DARK = 'dark',
  LIGHT = 'light',
}

export function launchBrowser(): Promise<Browser> {
  return chromium.launch({ proxy: { bypass: LOCAL_HOSTS, server: CLOSED_PROXY_ADDRESS } });
}

export async function newPage(
  browser: Browser,
  {
    hasReducedMotion = true,
    isPhone = false,
    isPolicyOn = false,
    theme = PageTheme.LIGHT,
  }: PageOptions = {},
): Promise<Page> {
  const context = await browser.newContext({
    bypassCSP: !isPolicyOn,
    colorScheme: theme,
    hasTouch: isPhone,
    isMobile: isPhone,
    reducedMotion: hasReducedMotion ? 'reduce' : 'no-preference',
    viewport: isPhone ? phoneViewport : desktopViewport,
  });
  await context.addInitScript({ content: NAME_HELPER_SCRIPT });
  return context.newPage();
}

type PageOptions = {
  hasReducedMotion?: boolean;
  isPhone?: boolean;
  isPolicyOn?: boolean;
  theme?: PageTheme;
};
