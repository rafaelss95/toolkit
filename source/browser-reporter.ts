import type { FullConfig, Reporter, Suite } from '@playwright/test/reporter';

const DEFAULT_BROWSER_NAME = 'chromium';

export default class BrowserReporter implements Reporter {
  onBegin(_configuration: FullConfig, { suites }: Suite): void {
    const names = suites.map((suite) => {
      const use = suite.project()?.use;
      return use?.browserName ?? use?.defaultBrowserType ?? DEFAULT_BROWSER_NAME;
    });
    process.stdout.write(`${JSON.stringify(names)}\n`);
  }

  printsToStdio(): boolean {
    return true;
  }
}
