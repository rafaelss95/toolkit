import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import phoneSettings from 'lighthouse/core/config/default-config.js';
import desktopSettings from 'lighthouse/core/config/desktop-config.js';
import {
  LighthouseCategory,
  lighthouseProblems,
  lighthouseSummary,
} from '#source/checks/lighthouse-rules';
import { reportProblems } from '#source/checks/report';
import { startPreviewServer } from '#source/preview-server';

const DEBUGGING_PORT_NUMBER = 9333;
const PREVIEW_PORT_NUMBER = 4329;
const presets = [
  { name: 'phone', settings: phoneSettings },
  { name: 'desktop', settings: desktopSettings },
] as const;

async function scorePresets(pageUrl: string): Promise<ReadonlyArray<string>> {
  const browser = await chromium.launch({
    args: [`--remote-debugging-port=${String(DEBUGGING_PORT_NUMBER)}`],
    channel: 'chromium',
  });
  const warmUpPage = await browser.newPage();
  await warmUpPage.goto(pageUrl, { waitUntil: 'load' });
  await warmUpPage.close();
  const problems: string[] = [];
  for (const { name, settings } of presets) {
    const result = await lighthouse(
      pageUrl,
      {
        logLevel: 'error',
        onlyCategories: Object.values(LighthouseCategory),
        output: 'json',
        port: DEBUGGING_PORT_NUMBER,
      },
      settings,
    );
    const scores = Object.fromEntries(
      Object.values(LighthouseCategory).map((category) => [
        category,
        result?.lhr.categories[category]?.score ?? null,
      ]),
    );
    process.stdout.write(`${lighthouseSummary(name, scores)}\n`);
    problems.push(...lighthouseProblems(name, scores));
  }
  await browser.close();
  return problems;
}

const server = await startPreviewServer(PREVIEW_PORT_NUMBER);
try {
  process.exitCode = server.isReady
    ? reportProblems(await scorePresets(server.address))
    : reportProblems([`the preview server did not answer at ${server.address}`]);
} finally {
  server.stop();
}
