import type { Browser, Page } from '@playwright/test';
import { availableParallelism } from 'node:os';
import type { ConcurrentTask } from '#source/concurrent-results';
import type { PageSettings } from '#source/configuration';
import type { MachineShare } from '#source/machine-share';
import type { NamedCheck } from '#source/page-selection';
import type { PageOptions } from '#source/pages/page-browser';
import { reportProblems } from '#source/checks/report';
import { concurrentResults } from '#source/concurrent-results';
import { configuration, lockedSecretProblems } from '#source/configuration';
import { isEngineInstalled } from '#source/installed-browsers';
import { machineShare, shareOf } from '#source/machine-share';
import { checkName, pageName, pageSelection } from '#source/page-selection';
import { accessibilityProblems } from '#source/pages/accessibility';
import { brokenLinkProblems } from '#source/pages/broken-links';
import { brokenPhraseProblems } from '#source/pages/broken-phrases';
import { cardAlignmentProblems } from '#source/pages/card-alignment';
import { centeredContentProblems } from '#source/pages/centered-content';
import { controlMotionProblems, reducedMotionProblems } from '#source/pages/control-motion';
import { coveredControlProblems } from '#source/pages/covered-controls';
import { dialogOpenerProblems } from '#source/pages/dialog-openers';
import { disabledControlProblems } from '#source/pages/disabled-controls';
import { emptyScrollProblems } from '#source/pages/empty-scroll';
import { falseControlProblems } from '#source/pages/false-controls';
import { focusRingProblems } from '#source/pages/focus-ring';
import { footerLinkProblems } from '#source/pages/footer-links';
import { hoverStillnessProblems } from '#source/pages/hover-stillness';
import { iconAlignmentProblems } from '#source/pages/icon-alignment';
import { hiddenImageProblems, imageSharpnessProblems } from '#source/pages/images';
import { largeLettersProblems } from '#source/pages/large-letters';
import { openDialogProblems } from '#source/pages/open-dialogs';
import {
  launchBrowser,
  newPage,
  PageEngine,
  PageScreen,
  PageTheme,
} from '#source/pages/page-browser';
import { loadedPage, problemsOf, problemsOnPage, readAndClose } from '#source/pages/page-check';
import { pageEndProblems } from '#source/pages/page-end';
import { isListedInSearch, pageHeadProblems } from '#source/pages/page-head';
import { pageErrorProblems, pageLoadProblems } from '#source/pages/page-load';
import { pointerCursorProblems } from '#source/pages/pointer-cursor';
import { returnPlaceProblems } from '#source/pages/return-place';
import { rowConsistencyProblems } from '#source/pages/row-consistency';
import { scriptOrderProblems } from '#source/pages/script-order';
import { searchFileProblems } from '#source/pages/search-files';
import { sidewaysScrollProblems } from '#source/pages/sideways-scroll';
import { skipLinkProblems } from '#source/pages/skip-link';
import { steadyLoadProblems } from '#source/pages/steady-load';
import { textFitProblems } from '#source/pages/text-fit';
import { themeProblems } from '#source/pages/theme';
import { themeSwitchProblems } from '#source/pages/theme-switch';
import { tooltipProblems } from '#source/pages/tooltips';
import { touchAreaProblems } from '#source/pages/touch-area';
import { earlyVideoProblems, videoMotionProblems } from '#source/pages/videos';
import { startPreviewServer } from '#source/preview-server';

const FIRST_ARGUMENT_INDEX = 2;
const { PAGES_SHARD = '1/1' } = process.env;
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
  { check: brokenPhraseProblems, options: {} },
  { check: cardAlignmentProblems, options: {} },
  { check: centeredContentProblems, options: {} },
  { check: centeredContentProblems, options: { screen: PageScreen.PHONE } },
  { check: controlMotionProblems, options: { hasReducedMotion: false } },
  { check: coveredControlProblems, options: {} },
  { check: coveredControlProblems, options: { screen: PageScreen.PHONE } },
  { check: dialogOpenerProblems, options: {} },
  { check: disabledControlProblems, options: {} },
  { check: earlyVideoProblems, options: { hasReducedMotion: false } },
  { check: earlyVideoProblems, options: { hasReducedMotion: false, screen: PageScreen.PHONE } },
  { check: emptyScrollProblems, options: {} },
  { check: falseControlProblems, options: { hasReducedMotion: false } },
  { check: focusRingProblems, options: {} },
  { check: focusRingProblems, options: { theme: PageTheme.DARK } },
  { check: footerLinkProblems, options: {} },
  { check: hiddenImageProblems, options: {} },
  { check: hiddenImageProblems, options: { screen: PageScreen.PHONE } },
  { check: hiddenImageProblems, options: { screen: PageScreen.PHONE_ON_ITS_SIDE } },
  { check: hiddenImageProblems, options: { screen: PageScreen.TABLET } },
  { check: hoverStillnessProblems, options: { hasReducedMotion: false } },
  { check: iconAlignmentProblems, options: {} },
  { check: imageSharpnessProblems, options: { densityNumber: 3, screen: PageScreen.PHONE } },
  { check: largeLettersProblems, options: {} },
  { check: openDialogProblems, options: {} },
  { check: openDialogProblems, options: { theme: PageTheme.DARK } },
  { check: openDialogProblems, options: { screen: PageScreen.PHONE } },
  { check: pageEndProblems, options: { hasReducedMotion: false } },
  { check: pageEndProblems, options: { hasReducedMotion: false, screen: PageScreen.PHONE } },
  { check: pageHeadProblems, options: {} },
  { check: pointerCursorProblems, options: {} },
  { check: reducedMotionProblems, options: {} },
  { check: returnPlaceProblems, options: {} },
  { check: returnPlaceProblems, options: { screen: PageScreen.PHONE } },
  { check: rowConsistencyProblems, options: {} },
  { check: scriptOrderProblems, options: {} },
  { check: sidewaysScrollProblems, options: {} },
  { check: skipLinkProblems, options: {} },
  { check: textFitProblems, options: {} },
  { check: themeProblems, options: {} },
  { check: themeSwitchProblems, options: { hasReducedMotion: false } },
  { check: themeSwitchProblems, options: { hasReducedMotion: false, screen: PageScreen.PHONE } },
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
  pages: configuration().pages,
  skippedChecks: configuration().skippedPageChecks,
});

function isSelected(check: NamedCheck): boolean {
  return selection.checkNames.has(checkName(check));
}

function loadTasks(browser: Browser, { address, settings }: SitePage): ReadonlyArray<PageTask> {
  const tasks: PageTask[] = [];
  if (isSelected(pageLoadProblems)) {
    tasks.push(() => firstLoadProblems(browser, address, settings));
  }
  if (isSelected(steadyLoadProblems)) {
    tasks.push(
      () => unsteadyLoadProblems(browser, address, PageScreen.DESKTOP),
      () => unsteadyLoadProblems(browser, address, PageScreen.PHONE),
    );
  }
  return tasks;
}

async function checkedProblems(
  browser: Browser,
  address: string,
  { check, options }: PageCheck,
): Promise<ReadonlyArray<string>> {
  const { screen = PageScreen.DESKTOP, theme = PageTheme.LIGHT } = options;
  const problems = await problemsOnPage({
    check,
    name: checkName(check),
    open: () => openPage(browser, address, options),
  });
  return problems.map((problem) => `${problem}, on the ${screen} in the ${theme} theme`);
}

function firstLoadProblems(
  browser: Browser,
  address: string,
  settings: PageSettings,
): Promise<ReadonlyArray<string>> {
  return problemsOnPage({
    check: (page) => pageLoadProblems(page, address, settings),
    name: `${checkName(pageLoadProblems)} on the ${PageScreen.DESKTOP}`,
    open: () => newPage(browser, { isPolicyOn: true }),
  });
}

function inSafari(problems: ReadonlyArray<string>): ReadonlyArray<string> {
  return problems.map((problem) => `${problem}, in Safari`);
}

function safariLoadProblems(browser: Browser, address: string): Promise<ReadonlyArray<string>> {
  return problemsOnPage({
    check: (page) => pageErrorProblems(page, address),
    name: `${checkName(pageErrorProblems)} on the ${PageScreen.PHONE}`,
    open: () => newPage(browser, { isPolicyOn: true, screen: PageScreen.PHONE }),
  });
}

async function unsteadyLoadProblems(
  browser: Browser,
  address: string,
  screen: PageScreen,
): Promise<ReadonlyArray<string>> {
  const problems = await problemsOnPage({
    check: (page) => steadyLoadProblems(page, address),
    name: checkName(steadyLoadProblems),
    open: () => newPage(browser, { hasReducedMotion: false, screen }),
  });
  return problems.map((problem) => `${problem}, on the ${screen}`);
}

async function openPage(
  browser: Browser,
  address: string,
  options: PageOptions = {},
): Promise<Page> {
  return loadedPage(await newPage(browser, options), address);
}

function pageTasks({ chromium, safari }: PageBrowsers, address: string): ReadonlyArray<PageTask> {
  const tasks = selectedChecks(pageChecks).map(
    (pageCheck): PageTask =>
      () =>
        checkedProblems(chromium, address, pageCheck),
  );
  return safari == null ? tasks : [tasks, safariTasks(safari, address)].flat();
}

function safariTasks(safari: Browser, address: string): ReadonlyArray<PageTask> {
  const tasks = selectedChecks(safariChecks).map(
    (pageCheck): PageTask =>
      async () =>
        inSafari(await checkedProblems(safari, address, pageCheck)),
  );
  return isSelected(pageErrorProblems)
    ? [
        async (): ReturnType<PageTask> => inSafari(await safariLoadProblems(safari, address)),
        ...tasks,
      ]
    : tasks;
}

function selectedChecks(pageChecksOfEngine: ReadonlyArray<PageCheck>): ReadonlyArray<PageCheck> {
  return pageChecksOfEngine.filter(({ check }) => isSelected(check));
}

async function listedPaths(browser: Browser, siteAddress: string): Promise<ReadonlyArray<string>> {
  const paths: string[] = [];
  for (const { path } of configuration().pages) {
    const listed = await openPage(browser, new URL(path, siteAddress).href);
    const { isListed, pathname } = await readAndClose(listed, async (page) => ({
      isListed: await isListedInSearch(page),
      pathname: new URL(page.url()).pathname,
    }));
    if (isListed) {
      paths.push(pathname);
    }
  }
  return paths;
}

function searchTasks(browser: Browser, siteAddress: string): ReadonlyArray<PageTask> {
  return isSelected(searchFileProblems) && selection.pages.length === configuration().pages.length
    ? [
        (): ReturnType<PageTask> =>
          problemsOf(checkName(searchFileProblems), async () =>
            searchFileProblems(siteAddress, await listedPaths(browser, siteAddress)),
          ),
      ]
    : [];
}

function resultsOf(
  tasks: ReadonlyArray<SiteTask>,
  laneCount: number,
): Promise<ReadonlyArray<PageResult>> {
  return concurrentResults(
    tasks.map(({ page, run }) => async () => ({ found: await run(), page })),
    laneCount,
  );
}

async function siteProblems(
  siteAddress: string,
  share: MachineShare,
): Promise<ReadonlyArray<string>> {
  const chromium = await launchBrowser();
  const safari = isEngineInstalled(SAFARI_ENGINE_NAME)
    ? await launchBrowser({ engine: PageEngine.SAFARI })
    : null;
  if (safari == null) {
    process.stdout.write(`${SAFARI_ENGINE_NAME} is not installed, so only CI checks Safari\n`);
  }
  const pages = selection.pages.map((settings) => ({
    address: new URL(settings.path, siteAddress).href,
    settings,
  }));
  const loneTasks = [
    searchTasks(chromium, siteAddress).map((run) => ({ page: null, run })),
    pages.flatMap((page) => loadTasks(chromium, page).map((run) => ({ page, run }))),
  ].flat();
  const tasks = pages.flatMap((page) =>
    pageTasks({ chromium, safari }, page.address).map((run) => ({ page, run })),
  );
  const results = [
    await resultsOf(shareOf(loneTasks, share), 1),
    await resultsOf(shareOf(tasks, share), availableParallelism()),
  ].flat();
  const problems = foundOn(results, null);
  for (const page of pages) {
    const label = pageName(page.settings);
    const found = foundOn(results, page);
    problems.push(...found.map((problem) => `${label} ${problem}`));
    process.stdout.write(`${label} checked, ${String(found.length)} problems\n`);
  }
  await Promise.all([chromium.close(), safari?.close()]);
  return problems;
}

function foundOn(results: ReadonlyArray<PageResult>, page: SitePage | null): string[] {
  return results.flatMap((result) => (result.page === page ? result.found : []));
}

const share = machineShare(PAGES_SHARD);
const startProblems = [lockedSecretProblems(process.cwd()), selection.problems].flat();
if (share == null) {
  startProblems.push(`PAGES_SHARD is "${PAGES_SHARD}", write the part and the count, as in 1/2`);
}
if (share == null || startProblems.length > 0) {
  process.exitCode = reportProblems(startProblems);
} else {
  const server = await startPreviewServer(PREVIEW_PORT_NUMBER);
  try {
    process.exitCode = server.isReady
      ? reportProblems(await siteProblems(server.address, share))
      : reportProblems([`the preview server did not answer at ${server.address}`]);
  } finally {
    server.stop();
  }
}

type PageBrowsers = { chromium: Browser; safari: Browser | null };

type PageCheck = { check: (page: Page) => Promise<ReadonlyArray<string>>; options: PageOptions };

type PageResult = { found: ReadonlyArray<string>; page: SitePage | null };

type PageTask = ConcurrentTask<ReadonlyArray<string>>;

type SitePage = { address: string; settings: PageSettings };

type SiteTask = { page: SitePage | null; run: PageTask };
