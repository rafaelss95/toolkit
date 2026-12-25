import type { Page, Route } from '@playwright/test';

export async function withoutLeaving<T>(page: Page, visit: () => Promise<T>): Promise<T> {
  const address = withoutHash(page.url());
  const closings: Promise<boolean>[] = [];
  page.context().on('page', (popup) => {
    closings.push(closesPopup(popup));
  });
  const stayOnPage = (route: Route): Promise<void> =>
    route.request().isNavigationRequest() && withoutHash(route.request().url()) !== address
      ? route.abort('aborted')
      : route.fallback();
  await page.route('**/*', stayOnPage);
  const result = await visit();
  for (const closing of closings) {
    await closing;
  }
  await page.unroute('**/*', stayOnPage);
  return result;
}

async function closesPopup(popup: Page): Promise<boolean> {
  try {
    await popup.close();
    return true;
  } catch {
    return false;
  }
}

function withoutHash(address: string): string {
  const url = new URL(address);
  url.hash = '';
  return url.href;
}
