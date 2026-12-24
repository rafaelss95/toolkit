import type { Browser, Page } from '@playwright/test';
import { availableParallelism } from 'node:os';
import type { ConcurrentTask } from '#source/concurrent-results';
import type { PageSettings } from '#source/configuration';
import type { NamedCheck } from '#source/page-selection';
import type { PageOptions } from '#source/pages/page-browser';
import { reportProblems } from '#source/checks/report';
import { concurrentResults } from '#source/concurrent-results';
import { configuration, lockedSecretProblems } from '#source/configuration';
import { isEngineInstalled } from '#source/installed-browsers';
import { checkName, pageSelection } from '#source/page-selection';
import { accessibilityProblems } from '#source/pages/accessibility';
import { brokenLinkProblems } from '#source/pages/broken-links';
import { cardAlignmentProblems } from '#source/pages/card-alignment';
import { controlMotionProblems, reducedMotionProblems } from '#source/pages/control-motion';
import { dialogOpenerProblems } from '#source/pages/dialog-openers';
import { disabledControlProblems } from '#source/pages/disabled-controls';
import { focusRingProblems } from '#source/pages/focus-ring';
import { footerLinkProblems } from '#source/pages/footer-links';
import { iconAlignmentProblems } from '#source/pages/icon-alignment';
import { hiddenImageProblems, imageSharpnessProblems } from '#source/pages/images';
import { largeLettersProblems } from '#source/pages/large-letters';
import {
  launchBrowser,
  newPage,
  PageEngine,
  PageScreen,
  PageTheme,
} from '#source/pages/page-browser';
import { isListedInSearch, pageHeadProblems } from '#source/pages/page-head';
import { pageErrorProblems, pageLoadProblems } from '#source/pages/page-load';
import { settle } from '#source/pages/page-scroll';
import { scriptOrderProblems } from '#source/pages/script-order';
import { searchFileProblems } from '#source/pages/search-files';
import { sidewaysScrollProblems } from '#source/pages/sideways-scroll';
import { skipLinkProblems } from '#source/pages/skip-link';
import { steadyLoadProblems } from '#source/pages/steady-load';
import { textFitProblems } from '#source/pages/text-fit';
import { themeProblems } from '#source/pages/theme';
import { tooltipProblems } from '#source/pages/tooltips';
import { touchAreaProblems } from '#source/pages/touch-area';
import { earlyVideoProblems, videoMotionProblems } from '#source/pages/videos';
import { startPreviewServer } from '#source/preview-server';

const FIRST_ARGUMENT_INDEX = 2;
const PREVIEW_PORT_NUMBER = 4330;
const SAFARI_ENGINE_NAME = 'webkit';
const pageChecks = [
  { check: accessibilityProblems, options: {} },
  { check: accessibilityProblems, options: { theme: PageTheme.DARK } },
  { check: accessibilityProblems, options: { screen: PageScreen.PHONE } },
  { check: accessibilityProblems, options: { screen: PageScreen.PHONE, theme: PageTheme.DARK } },
  { check: accessibilityProblems, options: { screen: PageScreen.PHONE_ON_ITS_SIDE } },
  { check: accessibilityProblems, options: { screen: PageScreen.TABLET } },
  { check: brokenLinkProblems, options: {} },
  { check: cardAlignmentProblems, options: {} },
  { check: controlMotionProblems, options: { hasReducedMotion: false } },
  { check: dialogOpenerProblems, options: {} },
  { check: disabledControlProblems, options: {} },
  { check: earlyVideoProblems, options: { hasReducedMotion: false } },
  { check: earlyVideoProblems, options: { hasReducedMotion: false, screen: PageScreen.PHONE } },
  { check: focusRingProblems, options: {} },
  { check: focusRingProblems, options: { theme: PageTheme.DARK } },
  { check: footerLinkProblems, options: {} },
  { check: hiddenImageProblems, options: {} },
  { check: hiddenImageProblems, options: { screen: PageScreen.PHONE } },
  { check: hiddenImageProblems, options: { screen: PageScreen.PHONE_ON_ITS_SIDE } },
  { check: hiddenImageProblems, options: { screen: PageScreen.TABLET } },
  { check: iconAlignmentProblems, options: {} },
  { check: imageSharpnessProblems, options: { densityNumber: 3, screen: PageScreen.PHONE } },
  { check: largeLettersProblems, options: {} },
  { check: pageHeadProblems, options: {} },
  { check: reducedMotionProblems, options: {} },
  { check: scriptOrderProblems, options: {} },
  { check: sidewaysScrollProblems, options: {} },
  { check: skipLinkProblems, options: {} },
  { check: textFitProblems, options: {} },
  { check: themeProblems, options: {} },
  { check: tooltipProblems, options: {} },
  { check: touchAreaProblems, options: { screen: PageScreen.PHONE } },
  { check: videoMotionProblems, options: {} },
] as const satisfies ReadonlyArray<PageCheck>;
const safariChecks = [
  { check: cardAlignmentProblems, options: { screen: PageScreen.PHONE } },
  { check: iconAlignmentProblems, options: { screen: PageScreen.PHONE } },
  { check: sidewaysScrollProblems, options: { screen: PageScreen.PHONE } },
  { check: textFitProblems, options: { screen: PageScreen.PHONE } },
  { check: themeProblems, options: { screen: PageScreen.PHONE } },
  { check: touchAreaProblems, options: { screen: PageScreen.PHONE } },
] as const satisfies ReadonlyArray<PageCheck>;
const loadChecks = [pageLoadProblems, steadyLoadProblems] as const;
const checks = [pageChecks, safariChecks].flat().map(({ check }) => check);
const selection = pageSelection(process.argv.slice(FIRST_ARGUMENT_INDEX), {
  checkNames: [
    ...new Set(
      [checks, loadChecks, pageErrorProblems, searchFileProblems]
        .flat()
        .map((check) => checkName(check)),
    ),
  ].toSorted(),
  pageNames: configuration().pages.map((settings) => pageName(settings)),
});

function isSelected(check: NamedCheck): boolean {
  return selection.checkNames.has(checkName(check));
}

function pageName({ name, path }: PageSettings): string {
  return name ?? path;
}

async function pageProblems(
  { chromium, safari }: PageBrowsers,
  address: string,
  settings: PageSettings,
): Promise<ReadonlyArray<string>> {
  const loadProblems = isSelected(pageLoadProblems)
    ? [await firstLoadProblems(chromium, address, settings)]
    : [];
  if (isSelected(steadyLoadProblems)) {
    loadProblems.push(
      await unsteadyLoadProblems(chromium, address, PageScreen.DESKTOP),
      await unsteadyLoadProblems(chromium, address, PageScreen.PHONE),
    );
  }
  const tasks = [
    pageChecks.flatMap((pageCheck) =>
      isSelected(pageCheck.check) ? [() => checkedProblems(chromium, address, pageCheck)] : [],
    ),
    safari == null ? [] : safariTasks(safari, address),
  ].flat();
  const problems = await concurrentResults(tasks, availableParallelism());
  return [loadProblems.flat(), problems.flat()].flat();
}

async function checkedProblems(
  browser: Browser,
  address: string,
  { check, options }: PageCheck,
): Promise<ReadonlyArray<string>> {
  const page = await openPage(browser, address, options);
  const { screen = PageScreen.DESKTOP, theme = PageTheme.LIGHT } = options;
  const problems = await check(page);
  await page.context().close();
  return problems.map((problem) => `${problem}, on the ${screen} in the ${theme} theme`);
}

async function firstLoadProblems(
  browser: Browser,
  address: string,
  settings: PageSettings,
): Promise<ReadonlyArray<string>> {
  const page = await newPage(browser, { isPolicyOn: true });
  const problems = await pageLoadProblems(page, address, settings);
  await page.context().close();
  return problems;
}

function inSafari(problems: ReadonlyArray<string>): ReadonlyArray<string> {
  return problems.map((problem) => `${problem}, in Safari`);
}

async function safariLoadProblems(
  browser: Browser,
  address: string,
): Promise<ReadonlyArray<string>> {
  const page = await newPage(browser, { isPolicyOn: true, screen: PageScreen.PHONE });
  const problems = await pageErrorProblems(page, address);
  await page.context().close();
  return problems;
}

async function unsteadyLoadProblems(
  browser: Browser,
  address: string,
  screen: PageScreen,
): Promise<ReadonlyArray<string>> {
  const page = await newPage(browser, { hasReducedMotion: false, screen });
  const problems = await steadyLoadProblems(page, address);
  await page.context().close();
  return problems.map((problem) => `${problem}, on the ${screen}`);
}

async function openPage(
  browser: Browser,
  address: string,
  options: PageOptions = {},
): Promise<Page> {
  const page = await newPage(browser, options);
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
  return page;
}

function safariTasks(
  safari: Browser,
  address: string,
): ReadonlyArray<ConcurrentTask<ReadonlyArray<string>>> {
  const tasks = safariChecks.flatMap((pageCheck) =>
    isSelected(pageCheck.check)
      ? [async () => inSafari(await checkedProblems(safari, address, pageCheck))]
      : [],
  );
  return isSelected(pageErrorProblems)
    ? [async () => inSafari(await safariLoadProblems(safari, address)), ...tasks]
    : tasks;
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
  const { pages } = configuration();
  const chromium = await launchBrowser();
  const safari = isEngineInstalled(SAFARI_ENGINE_NAME)
    ? await launchBrowser(PageEngine.SAFARI)
    : null;
  if (safari == null) {
    process.stdout.write(`${SAFARI_ENGINE_NAME} is not installed, so only CI checks Safari\n`);
  }
  const selectedPages = pages.filter((settings) => selection.pageNames.has(pageName(settings)));
  const problems: string[] = [];
  if (isSelected(searchFileProblems) && selectedPages.length === pages.length) {
    const paths = await listedPaths(chromium, siteAddress);
    problems.push(...(await searchFileProblems(siteAddress, paths)));
  }
  for (const settings of selectedPages) {
    const address = new URL(settings.path, siteAddress).href;
    const found = await pageProblems({ chromium, safari }, address, settings);
    const label = pageName(settings);
    problems.push(...found.map((problem) => `${label} ${problem}`));
    process.stdout.write(`${label} checked, ${String(found.length)} problems\n`);
  }
  await Promise.all([chromium.close(), safari?.close()]);
  return problems;
}

const startProblems = [lockedSecretProblems(process.cwd()), selection.problems].flat();
if (startProblems.length > 0) {
  process.exitCode = reportProblems(startProblems);
} else {
  const server = await startPreviewServer(PREVIEW_PORT_NUMBER);
  try {
    process.exitCode = server.isReady
      ? reportProblems(await siteProblems(server.address))
      : reportProblems([`the preview server did not answer at ${server.address}`]);
  } finally {
    server.stop();
  }
}

type PageBrowsers = { chromium: Browser; safari: Browser | null };

type PageCheck = { check: (page: Page) => Promise<ReadonlyArray<string>>; options: PageOptions };
