import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import phoneSettings from 'lighthouse/core/config/default-config.js';
import desktopSettings from 'lighthouse/core/config/desktop-config.js';
import type { LighthouseScores } from '#source/checks/lighthouse-rules';
import {
  isPerformanceLow,
  LighthouseCategory,
  lighthouseProblems,
  lighthouseSummary,
  medianPerformance,
} from '#source/checks/lighthouse-rules';
import { reportProblems } from '#source/checks/report';
import { startPreviewServer } from '#source/preview-server';

const DEBUGGING_PORT_NUMBER = 9333;
const PREVIEW_PORT_NUMBER = 4329;
const metricNames = [
  'cumulative-layout-shift',
  'first-contentful-paint',
  'largest-contentful-paint',
  'speed-index',
  'total-blocking-time',
] as const;
const presets = [
  { name: 'phone', settings: phoneSettings },
  { name: 'desktop', settings: desktopSettings },
] as const;

async function measuredRun(pageUrl: string, settings: PresetSettings): Promise<LighthouseRun> {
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
  const metrics = metricNames.map((name) => {
    const { displayValue = 'nothing', title = name } = result?.lhr.audits[name] ?? {};
    return `${title} ${displayValue}`;
  });
  const scores = Object.fromEntries(
    Object.values(LighthouseCategory).map((category) => [
      category,
      result?.lhr.categories[category]?.score ?? null,
    ]),
  );
  return { metrics, scores };
}

async function presetScores(
  pageUrl: string,
  { name, settings }: LighthousePreset,
): Promise<LighthouseScores> {
  const first = await measuredRun(pageUrl, settings);
  if (!isPerformanceLow(first.scores)) {
    return first.scores;
  }
  const runs = [first, await measuredRun(pageUrl, settings), await measuredRun(pageUrl, settings)];
  for (const { metrics, scores } of runs) {
    process.stdout.write(`${lighthouseSummary(name, scores)}, ${metrics.join(', ')}\n`);
  }
  return {
    ...first.scores,
    [LighthouseCategory.PERFORMANCE]: medianPerformance(runs.map(({ scores }) => scores)),
  };
}

async function scorePresets(pageUrl: string): Promise<ReadonlyArray<string>> {
  const browser = await chromium.launch({
    args: [`--remote-debugging-port=${String(DEBUGGING_PORT_NUMBER)}`],
    channel: 'chromium',
  });
  const warmUpPage = await browser.newPage();
  await warmUpPage.goto(pageUrl, { waitUntil: 'load' });
  await warmUpPage.close();
  const problems: string[] = [];
  for (const preset of presets) {
    const scores = await presetScores(pageUrl, preset);
    process.stdout.write(`${lighthouseSummary(preset.name, scores)}\n`);
    problems.push(...lighthouseProblems(preset.name, scores));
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

type LighthousePreset = (typeof presets)[number];

type LighthouseRun = { metrics: ReadonlyArray<string>; scores: LighthouseScores };

type PresetSettings = LighthousePreset['settings'];
