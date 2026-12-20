import type { Browser, Page } from '@playwright/test';
import type { PageSettings } from '#source/configuration';
import { reportProblems } from '#source/checks/report';
import { configuration } from '#source/configuration';
import { accessibilityProblems } from '#source/pages/accessibility';
import { cardAlignmentProblems } from '#source/pages/card-alignment';
import { controlMotionProblems, reducedMotionProblems } from '#source/pages/control-motion';
import { iconAlignmentProblems } from '#source/pages/icon-alignment';
import {
  desktopViewport,
  launchBrowser,
  newPage,
  PageTheme,
  phoneViewport,
} from '#source/pages/page-browser';
import { pageLoadProblems } from '#source/pages/page-load';
import { settle } from '#source/pages/page-scroll';
import { sidewaysScrollProblems } from '#source/pages/sideways-scroll';
import { textFitProblems } from '#source/pages/text-fit';
import { startPreviewServer } from '#source/preview-server';

const PREVIEW_PORT_NUMBER = 4330;
const layoutChecks = [
  cardAlignmentProblems,
  iconAlignmentProblems,
  sidewaysScrollProblems,
  textFitProblems,
] as const;
const screens = [
  { name: 'desktop', viewport: desktopViewport },
  { name: 'phone', viewport: phoneViewport },
] as const;

async function pageProblems(
  browser: Browser,
  address: string,
  settings: PageSettings,
): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  const load = await newPage(browser, { isPolicyOn: true });
  problems.push(...(await pageLoadProblems(load, address, settings)));
  await load.context().close();
  for (const { name, viewport } of screens) {
    for (const theme of Object.values(PageTheme)) {
      const page = await openPage(browser, address, { theme, viewport });
      for (const problem of await accessibilityProblems(page)) {
        problems.push(`${problem}, on the ${name} in the ${theme} theme`);
      }
      await page.context().close();
    }
  }
  for (const check of layoutChecks) {
    const page = await openPage(browser, address);
    problems.push(...(await check(page)));
    await page.context().close();
  }
  for (const hasReducedMotion of [false, true]) {
    const page = await openPage(browser, address, { hasReducedMotion });
    problems.push(
      ...(await (hasReducedMotion ? reducedMotionProblems(page) : controlMotionProblems(page))),
    );
    await page.context().close();
  }
  return problems;
}

async function openPage(
  browser: Browser,
  address: string,
  options: Parameters<typeof newPage>[1] = {},
): Promise<Page> {
  const page = await newPage(browser, options);
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
  return page;
}

async function siteProblems(siteAddress: string): Promise<ReadonlyArray<string>> {
  const browser = await launchBrowser();
  const problems: string[] = [];
  for (const settings of configuration().pages) {
    const address = new URL(settings.path, siteAddress).href;
    const found = await pageProblems(browser, address, settings);
    problems.push(...found.map((problem) => `${settings.path} ${problem}`));
    process.stdout.write(`${settings.path} checked, ${String(found.length)} problems\n`);
  }
  await browser.close();
  return problems;
}

const server = await startPreviewServer(PREVIEW_PORT_NUMBER);
try {
  process.exitCode = server.isReady
    ? reportProblems(await siteProblems(server.address))
    : reportProblems([`the preview server did not answer at ${server.address}`]);
} finally {
  server.stop();
}
