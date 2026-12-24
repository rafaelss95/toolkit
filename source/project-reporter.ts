import type { FullConfig, Reporter, Suite, TestError } from '@playwright/test/reporter';

const DEFAULT_BROWSER_NAME = 'chromium';

export default class ProjectReporter implements Reporter {
  onBegin(_configuration: FullConfig, { suites }: Suite): void {
    const projects = suites.map((suite) => {
      const project = suite.project();
      const use = project?.use;
      return {
        browserName: use?.browserName ?? use?.defaultBrowserType ?? DEFAULT_BROWSER_NAME,
        name: project?.name ?? '',
        testCount: suite.allTests().length,
      };
    });
    process.stdout.write(`${JSON.stringify(projects)}\n`);
  }

  onError({ message, stack }: TestError): void {
    process.stderr.write(`${stack ?? message ?? 'the tests did not load'}\n`);
  }

  printsToStdio(): boolean {
    return true;
  }
}
