import type { Page, Request } from '@playwright/test';
import type { PageSettings } from '#source/configuration';
import { settle, visitEveryScreen } from '#source/pages/page-scroll';

const WEB_ADDRESS_PATTERN = /^https?:/u;
const BYTES_PER_KILOBYTE = 1024;
const TOTAL_KIND = 'total';

export async function pageErrorProblems(
  page: Page,
  address: string,
): Promise<ReadonlyArray<string>> {
  const errors = watchErrors(page, new URL(address).origin);
  await page.goto(address, { waitUntil: 'load' });
  await visitEveryScreen(page, () => Promise.resolve());
  return [...errors];
}

export async function pageLoadProblems(
  page: Page,
  address: string,
  settings: PageSettings,
): Promise<ReadonlyArray<string>> {
  const { origin } = new URL(address);
  const errors = watchErrors(page, origin);
  const requests: Request[] = [];
  page.on('request', (request) => requests.push(request));
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
  const load = await measuredLoad(requests, origin);
  await visitEveryScreen(page, () => Promise.resolve());
  return [[...errors], budgetProblems(load, settings)].flat();
}

export function budgetProblems(
  { kilobyteCounts, outsideOrigins, requestCount }: PageLoad,
  { kilobyteBudgets, maximumRequestCount, outsideOrigins: allowedOrigins }: PageSettings,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const origin of outsideOrigins) {
    if (allowedOrigins.includes(origin)) {
      continue;
    }
    problems.push(`asks ${origin} for a file, name it in outsideOrigins of toolkit.config.json`);
  }
  if (kilobyteBudgets == null || maximumRequestCount == null) {
    const sizes = [...kilobyteCounts].map(([kind, count]) => `${kind} ${String(Math.ceil(count))}`);
    problems.push(
      `has no budget in toolkit.config.json, set maximumRequestCount and kilobyteBudgets. The first load makes ${String(requestCount)} requests and takes these kilobytes: ${sizes.join(', ')}`,
    );
    return problems;
  }
  if (requestCount > maximumRequestCount) {
    problems.push(
      `makes ${String(requestCount)} requests in the first load, more than ${String(maximumRequestCount)}`,
    );
  }
  for (const [kind, budget] of Object.entries(kilobyteBudgets)) {
    const count = kilobyteCounts.get(kind) ?? 0;
    if (count <= budget) {
      continue;
    }
    problems.push(
      `takes ${String(Math.ceil(count))} kilobytes of ${kind} in the first load, more than ${String(budget)}`,
    );
  }
  return problems;
}

async function measuredLoad(requests: ReadonlyArray<Request>, origin: string): Promise<PageLoad> {
  const byteCounts = new Map<string, number>();
  const outsideOrigins = new Set<string>();
  let requestCount = 0;
  for (const request of requests) {
    if (!isFromOrigin(request.url(), origin)) {
      outsideOrigins.add(new URL(request.url()).origin);
      continue;
    }
    const response = await request.response();
    if (response == null) {
      continue;
    }
    const { responseBodySize } = await request.sizes();
    requestCount += 1;
    for (const kind of [request.resourceType(), TOTAL_KIND]) {
      byteCounts.set(kind, (byteCounts.get(kind) ?? 0) + responseBodySize);
    }
  }
  return {
    kilobyteCounts: new Map(
      [...byteCounts.keys()]
        .toSorted()
        .map((kind) => [kind, (byteCounts.get(kind) ?? 0) / BYTES_PER_KILOBYTE]),
    ),
    outsideOrigins: [...outsideOrigins].toSorted(),
    requestCount,
  };
}

function isFromOrigin(address: string, origin: string): boolean {
  return !WEB_ADDRESS_PATTERN.test(address) || new URL(address).origin === origin;
}

function watchErrors(page: Page, origin: string): ReadonlySet<string> {
  const errors = new Set<string>();
  page.on('pageerror', (error) => errors.add(`throws in the page: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && isFromOrigin(message.location().url, origin)) {
      errors.add(`writes an error in the console: ${message.text()}`);
    }
  });
  return errors;
}

export type PageLoad = {
  kilobyteCounts: ReadonlyMap<string, number>;
  outsideOrigins: ReadonlyArray<string>;
  requestCount: number;
};
