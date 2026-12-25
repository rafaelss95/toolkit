import { reportProblems } from '#source/checks/report';
import { configuration, lockedSecretProblems } from '#source/configuration';
import { launchBrowser } from '#source/pages/page-browser';
import { screenshotProblems, updateScreenshots } from '#source/pages/screenshots';
import { startPreviewServer } from '#source/preview-server';
import { hasSavedScreenshots, SCREENSHOT_FOLDER } from '#source/screenshot-report';

const PICTURE_PLATFORM = 'linux';
const PREVIEW_PORT_NUMBER = 4331;
const IS_UPDATE = process.argv.includes('--update');
const ROOT = process.cwd();

async function comparedSite(siteAddress: string): Promise<ReadonlyArray<string>> {
  const { pages, screenshotTime } = configuration();
  const browser = await launchBrowser({ hasRoundedLetters: true });
  const site = { pages, root: ROOT, siteAddress, time: screenshotTime };
  try {
    if (!IS_UPDATE) {
      return await screenshotProblems(browser, site);
    }
    const changedPaths = await updateScreenshots(browser, site);
    process.stdout.write(`${[...changedPaths, 'the screenshots are up to date'].join('\n')}\n`);
    return [];
  } finally {
    await browser.close();
  }
}

async function runOnPreview(): Promise<ReadonlyArray<string>> {
  const server = await startPreviewServer(PREVIEW_PORT_NUMBER);
  try {
    return server.isReady
      ? await comparedSite(server.address)
      : [`the preview server did not answer at ${server.address}`];
  } finally {
    server.stop();
  }
}

const lockedProblems = lockedSecretProblems(ROOT);
if (lockedProblems.length > 0) {
  process.exitCode = reportProblems(lockedProblems);
} else if (!IS_UPDATE && !hasSavedScreenshots(ROOT)) {
  process.stdout.write(
    `there is no picture in ${SCREENSHOT_FOLDER} yet, toolkit screenshots --update takes the first ones\n`,
  );
} else if (process.platform === PICTURE_PLATFORM) {
  process.exitCode = reportProblems(await runOnPreview());
} else {
  process.exitCode = reportProblems([
    'toolkit screenshots runs on Linux, as CI does, since each system draws the letters in its own way',
  ]);
}
