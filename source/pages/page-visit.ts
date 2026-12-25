import type { Page, Route } from '@playwright/test';

export async function withoutLeaving<T>(page: Page, visit: () => Promise<T>): Promise<T> {
  const address = withoutHash(page.url());
  const closings: Promise<void>[] = [];
  page.context().on('page', (popup) => {
    closings.push(popup.close());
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

function withoutHash(address: string): string {
  const url = new URL(address);
  url.hash = '';
  return url.href;
}
