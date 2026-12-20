import type { Browser, Page } from '@playwright/test';
import type { PageSettings } from '#source/configuration';
import { reportProblems } from '#source/checks/report';
import { configuration } from '#source/configuration';
import { accessibilityProblems } from '#source/pages/accessibility';
import { cardAlignmentProblems } from '#source/pages/card-alignment';
import { controlMotionProblems, reducedMotionProblems } from '#source/pages/control-motion';
import { iconAlignmentProblems } from '#source/pages/icon-alignment';
import { launchBrowser, newPage, PageTheme } from '#source/pages/page-browser';
import { isListedInSearch, pageHeadProblems } from '#source/pages/page-head';
import { pageLoadProblems } from '#source/pages/page-load';
import { settle } from '#source/pages/page-scroll';
import { searchFileProblems } from '#source/pages/search-files';
import { sidewaysScrollProblems } from '#source/pages/sideways-scroll';
import { skipLinkProblems } from '#source/pages/skip-link';
import { textFitProblems } from '#source/pages/text-fit';
import { touchAreaProblems } from '#source/pages/touch-area';
import { startPreviewServer } from '#source/preview-server';

const PREVIEW_PORT_NUMBER = 4330;
const pageChecks = [
  { check: cardAlignmentProblems, options: {} },
  { check: controlMotionProblems, options: { hasReducedMotion: false } },
  { check: iconAlignmentProblems, options: {} },
  { check: pageHeadProblems, options: {} },
  { check: reducedMotionProblems, options: {} },
  { check: sidewaysScrollProblems, options: {} },
  { check: skipLinkProblems, options: {} },
  { check: textFitProblems, options: {} },
  { check: touchAreaProblems, options: { isPhone: true } },
] as const;
const screens = [
  { isPhone: false, name: 'desktop' },
  { isPhone: true, name: 'phone' },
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
  for (const { isPhone, name } of screens) {
    for (const theme of Object.values(PageTheme)) {
      const page = await openPage(browser, address, { isPhone, theme });
      for (const problem of await accessibilityProblems(page)) {
        problems.push(`${problem}, on the ${name} in the ${theme} theme`);
      }
      await page.context().close();
    }
  }
  for (const { check, options } of pageChecks) {
    const page = await openPage(browser, address, options);
    problems.push(...(await check(page)));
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

async function listedPaths(browser: Browser, siteAddress: string): Promise<ReadonlyArray<string>> {
  const paths: string[] = [];
  for (const { path } of configuration().pages) {
    const page = await openPage(browser, new URL(path, siteAddress).href);
    if (await isListedInSearch(page)) {
      paths.push(new URL(page.url()).pathname);
    }
    await page.context().close();
  }
  return paths;
}

async function siteProblems(siteAddress: string): Promise<ReadonlyArray<string>> {
  const browser = await launchBrowser();
  const paths = await listedPaths(browser, siteAddress);
  const problems = [...(await searchFileProblems(siteAddress, paths))];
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
