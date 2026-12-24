import { existsSync } from 'node:fs';
import { join } from 'node:path';

const PICTURE_EXTENSION_PATTERN = /\.png$/u;

export enum ScreenshotStatus {
  ADDED = 'added',
  CHANGED = 'changed',
  REMOVED = 'removed',
}

export const SAME_LOOK_TEXT = 'No section changes its look.';
const PICTURE_WIDTH_IN_PIXELS = 360;
export const SCREENSHOT_FOLDER = 'tests/screenshots';

export function hasSavedScreenshots(root: string): boolean {
  return existsSync(join(root, SCREENSHOT_FOLDER));
}

export function screenshotReport(report: ScreenshotReport): string | null {
  const { afterRef, beforeRef, changes, repository } = report;
  if (changes.length === 0) {
    return null;
  }
  const rows = changes.map(({ path, status }) => {
    const name = path
      .replace(`${SCREENSHOT_FOLDER}/`, '')
      .replace(PICTURE_EXTENSION_PATTERN, '')
      .replace('/', ', ');
    const before = picture(`${name}, before`, `${repository}/${beforeRef}/${path}`);
    const after = picture(`${name}, after`, `${repository}/${afterRef}/${path}`);
    return `| ${name} | ${cells(status, before, after).join(' | ')} |`;
  });
  return [
    '### Sections that change their look',
    '',
    'The pictures are already updated on this branch. A section that should look the same as on `main` is a mistake to fix.',
    '',
    '| Section | Before | After |',
    '| ------- | ------ | ----- |',
    ...rows,
    '',
  ].join('\n');
}

function cells(status: ScreenshotStatus, before: string, after: string): readonly [string, string] {
  switch (status) {
    case ScreenshotStatus.ADDED:
      return ['New', after];
    case ScreenshotStatus.CHANGED:
      return [before, after];
    case ScreenshotStatus.REMOVED:
      return [before, 'Removed'];
  }
}

function picture(label: string, address: string): string {
  return `<img alt="${label}" src="https://raw.githubusercontent.com/${address}" width="${String(PICTURE_WIDTH_IN_PIXELS)}">`;
}

export type ScreenshotChange = { path: string; status: ScreenshotStatus };

export type ScreenshotReport = {
  afterRef: string;
  beforeRef: string;
  changes: ReadonlyArray<ScreenshotChange>;
  repository: string;
};
