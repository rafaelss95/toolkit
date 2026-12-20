import type { Page } from '@playwright/test';

export async function scriptOrderProblems(page: Page): Promise<ReadonlyArray<string>> {
  const scripts = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLScriptElement>('script[src]'),
      ({ async: isAsync, defer, fetchPriority, src, type }) => ({
        hasLowPriority: fetchPriority === 'low',
        isLate: isAsync || defer,
        isModule: type === 'module',
        path: new URL(src).pathname,
      }),
    ),
  );
  const problems: string[] = [];
  for (const { hasLowPriority, isLate, isModule, path } of scripts) {
    if (isLate || (isModule && hasLowPriority)) {
      continue;
    }
    problems.push(
      isModule
        ? `downloads ${path} before the pictures and fonts of the first screen, give it fetchpriority="low"`
        : `stops the first screen while ${path} downloads, give it defer`,
    );
  }
  return problems;
}
