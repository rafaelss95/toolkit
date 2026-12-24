import type { Page } from '@playwright/test';

export async function stayOnPage(page: Page): Promise<void> {
  await page.route('**/*', (route) =>
    route.request().isNavigationRequest() ? route.abort('aborted') : route.fallback(),
  );
}
