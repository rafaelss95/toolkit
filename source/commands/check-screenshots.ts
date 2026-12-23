import { reportProblems } from '#source/checks/report';
import { configuration, lockedSecretProblems } from '#source/configuration';
import { launchBrowser } from '#source/pages/page-browser';
import {
  hasSavedScreenshots,
  screenshotFolder,
  screenshotProblems,
  updateScreenshots,
} from '#source/pages/screenshots';
import { startPreviewServer } from '#source/preview-server';

const picturePlatform = 'linux';
const PREVIEW_PORT_NUMBER = 4331;
const isUpdate = process.argv.includes('--update');
const root = process.cwd();

async function comparedSite(siteAddress: string): Promise<ReadonlyArray<string>> {
  const { pages, screenshotTime } = configuration();
  const browser = await launchBrowser();
  const site = { pages, root, siteAddress, time: screenshotTime };
  try {
    if (!isUpdate) {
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

const lockedProblems = lockedSecretProblems(root);
if (lockedProblems.length > 0) {
  process.exitCode = reportProblems(lockedProblems);
} else if (!isUpdate && !hasSavedScreenshots(root)) {
  process.stdout.write(
    `there is no picture in ${screenshotFolder} yet, toolkit screenshots --update takes the first ones\n`,
  );
} else if (process.platform === picturePlatform) {
  process.exitCode = reportProblems(await runOnPreview());
} else {
  process.exitCode = reportProblems([
    'toolkit screenshots runs on Linux, as CI does, since each system draws the letters in its own way',
  ]);
}
