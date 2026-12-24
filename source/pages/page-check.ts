import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const ADDRESS_PATTERN = /https?:\/\/[^\s"']+/gu;
const ENDING_MARK_PATTERN = /[.:]$/u;
const ERROR_NAME_PATTERN = /^Error: /u;

export async function loadedPage(page: Page, address: string): Promise<Page> {
  try {
    await page.goto(address, { waitUntil: 'load' });
    await settle(page);
    return page;
  } catch (error) {
    await page.context().close();
    throw error;
  }
}

export async function problemsOf(
  name: string,
  check: () => Promise<ReadonlyArray<string>>,
): Promise<ReadonlyArray<string>> {
  try {
    return await check();
  } catch (error) {
    return [`stops the check ${name} before its end: ${failureText(error)}`];
  }
}

export function problemsOnPage({ check, name, open }: PageVisit): Promise<ReadonlyArray<string>> {
  return problemsOf(name, async () => readAndClose(await open(), check));
}

export async function readAndClose<T>(page: Page, read: (page: Page) => Promise<T>): Promise<T> {
  try {
    return await read(page);
  } finally {
    await page.context().close();
  }
}

function failureText(error: unknown): string {
  const [line = ''] = String(error).split('\n');
  return line
    .replace(ERROR_NAME_PATTERN, '')
    .replaceAll(ADDRESS_PATTERN, 'the page')
    .replace(ENDING_MARK_PATTERN, '');
}

export type PageVisit = {
  check: (page: Page) => Promise<ReadonlyArray<string>>;
  name: string;
  open: () => Promise<Page>;
};
