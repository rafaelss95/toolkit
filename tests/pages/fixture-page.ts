import type { Browser, Page } from '@playwright/test';
import { afterAll, beforeAll } from 'vitest';
import { launchBrowser, newPage } from '#source/pages/page-browser';
import { settle } from '#source/pages/page-scroll';
import { MissingFixtureError } from '#tests/pages/missing-fixture-error';

export const FIXTURE_ADDRESS = 'http://localhost/';
export const FAST_FRAME_SCRIPT =
  'globalThis.requestAnimationFrame = (step) => { queueMicrotask(step); return 0; };';
const browsers: Browser[] = [];

beforeAll(async () => {
  browsers.push(await launchBrowser());
});

afterAll(async () => {
  await Promise.all(browsers.splice(0).map((browser) => browser.close()));
});

export async function fixturePage(
  style: string,
  body: string,
  options: Parameters<typeof newPage>[1] = {},
): Promise<Page> {
  const page = await emptyPage(options);
  await page.addInitScript({ content: FAST_FRAME_SCRIPT });
  await openFixture(page, style, body);
  return page;
}

export async function realFramePage(
  style: string,
  body: string,
  options: Parameters<typeof newPage>[1] = {},
): Promise<Page> {
  const page = await emptyPage(options);
  await openFixture(page, style, body);
  return page;
}

async function openFixture(page: Page, style: string, body: string): Promise<void> {
  await page.route(FIXTURE_ADDRESS, (route) =>
    route.fulfill({ body: fixtureDocument(style, body), contentType: 'text/html' }),
  );
  await page.goto(FIXTURE_ADDRESS);
  await settle(page);
}

export function emptyPage(options: Parameters<typeof newPage>[1] = {}): Promise<Page> {
  return newPage(fixtureBrowser(), options);
}

export function fixtureBrowser(): Browser {
  const [browser] = browsers;
  if (browser == null) {
    throw new MissingFixtureError('browser');
  }
  return browser;
}

export function fixtureDocument(style: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Fixture</title><meta name="viewport" content="width=device-width"><style>body { margin: 0; font: 16px/1.5 sans-serif; } ${style}</style></head><body>${body}</body></html>`;
}
