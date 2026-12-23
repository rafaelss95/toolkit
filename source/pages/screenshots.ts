import type { Browser } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { PageSettings } from '#source/configuration';
import { listFiles } from '#source/checks/files';
import { SharedScreenshotNameError } from '#source/errors/shared-screenshot-name-error';
import { newPage, PageScreen, PageTheme } from '#source/pages/page-browser';
import { pagePictures } from '#source/pages/page-pictures';
import { settle } from '#source/pages/page-scroll';
import { pictureDifference } from '#source/pages/picture-comparison';

const OUTER_DASH_PATTERN = /^-|-$/gu;
const PICTURE_EXTENSION_PATTERN = /\.png$/u;
const SEPARATOR_PATTERN = /[^a-z0-9]+/gu;
const REPORT_FOLDER = 'test-results/screenshots';
export const SCREENSHOT_FOLDER = 'tests/screenshots';
const UPDATE_HINT = 'run toolkit screenshots --update when the change is intended';
const looks = [
  { screen: PageScreen.DESKTOP, theme: PageTheme.LIGHT },
  { screen: PageScreen.DESKTOP, theme: PageTheme.DARK },
  { screen: PageScreen.PHONE, theme: PageTheme.LIGHT },
  { screen: PageScreen.PHONE_ON_ITS_SIDE, theme: PageTheme.LIGHT },
  { screen: PageScreen.TABLET, theme: PageTheme.LIGHT },
] as const;

export function hasSavedScreenshots(root: string): boolean {
  return existsSync(join(root, SCREENSHOT_FOLDER));
}

export async function screenshotProblems(
  browser: Browser,
  site: PicturedSite,
): Promise<ReadonlyArray<string>> {
  const { root } = site;
  const pictures = await sitePictures(browser, site);
  const page = await newPage(browser);
  const problems: string[] = [];
  for (const [path, image] of pictures) {
    const savedPath = join(root, path);
    if (!existsSync(savedPath)) {
      writePicture(root, reportPath(path), image);
      problems.push(`${path} is not saved yet, ${UPDATE_HINT}`);
      continue;
    }
    const difference = await pictureDifference(page, readFileSync(savedPath), image);
    if (difference == null) {
      continue;
    }
    writePicture(root, reportPath(path), image);
    if (difference.image != null) {
      writePicture(root, differencePath(reportPath(path)), difference.image);
    }
    problems.push(`${path} ${difference.text}, look at it in ${REPORT_FOLDER} and ${UPDATE_HINT}`);
  }
  for (const path of savedPaths(root)) {
    if (pictures.has(path)) {
      continue;
    }
    problems.push(`${path} shows a section that is gone, ${UPDATE_HINT}`);
  }
  await page.context().close();
  return problems;
}

export async function updateScreenshots(
  browser: Browser,
  site: PicturedSite,
): Promise<ReadonlyArray<string>> {
  const { root } = site;
  const pictures = await sitePictures(browser, site);
  const page = await newPage(browser);
  const changedPaths: string[] = [];
  for (const [path, image] of pictures) {
    const savedPath = join(root, path);
    if (
      existsSync(savedPath) &&
      (await pictureDifference(page, readFileSync(savedPath), image)) == null
    ) {
      continue;
    }
    writePicture(root, path, image);
    changedPaths.push(path);
  }
  for (const path of savedPaths(root)) {
    if (pictures.has(path)) {
      continue;
    }
    rmSync(join(root, path));
    changedPaths.push(path);
  }
  await page.context().close();
  return changedPaths;
}

function differencePath(path: string): string {
  return path.replace(PICTURE_EXTENSION_PATTERN, '-difference.png');
}

async function lookPictures(
  browser: Browser,
  { pages, siteAddress, time }: PicturedSite,
  { screen, theme }: Look,
): Promise<ReadonlyMap<string, Buffer>> {
  const folder = join(SCREENSHOT_FOLDER, screen.replaceAll(' ', '-'));
  const pictures = new Map<string, Buffer>();
  const [sharedName] = sharedPageNames(pages);
  if (sharedName != null) {
    throw new SharedScreenshotNameError(sharedName);
  }
  for (const { name: pageLabel, path } of pages) {
    const page = await newPage(browser, { screen, theme });
    await page.clock.setFixedTime(new Date(time));
    await page.goto(new URL(path, siteAddress).href, { waitUntil: 'load' });
    await settle(page);
    for (const { image, name } of await pagePictures(page)) {
      pictures.set(join(folder, `${theme}-${pageName(pageLabel ?? path)}-${name}.png`), image);
    }
    await page.context().close();
  }
  return pictures;
}

function pageName(path: string): string {
  const name = path
    .toLowerCase()
    .replaceAll(SEPARATOR_PATTERN, '-')
    .replaceAll(OUTER_DASH_PATTERN, '');
  return name.length === 0 ? 'home' : name;
}

function reportPath(path: string): string {
  return path.replace(SCREENSHOT_FOLDER, REPORT_FOLDER);
}

function savedPaths(root: string): ReadonlyArray<string> {
  return hasSavedScreenshots(root)
    ? listFiles(join(root, SCREENSHOT_FOLDER)).map((path) => relative(root, path))
    : [];
}

function sharedPageNames(pages: ReadonlyArray<PageSettings>): ReadonlyArray<string> {
  const seen = new Set<string>();
  const shared: string[] = [];
  for (const { name, path } of pages) {
    const label = pageName(name ?? path);
    if (seen.has(label)) {
      shared.push(label);
    }
    seen.add(label);
  }
  return shared;
}

async function sitePictures(
  browser: Browser,
  site: PicturedSite,
): Promise<ReadonlyMap<string, Buffer>> {
  const pictures = new Map<string, Buffer>();
  for (const look of looks) {
    for (const [path, image] of await lookPictures(browser, site, look)) {
      const lightPath = path.replace(`/${PageTheme.DARK}-`, `/${PageTheme.LIGHT}-`);
      if (look.theme === PageTheme.DARK && pictures.get(lightPath)?.equals(image) === true) {
        continue;
      }
      pictures.set(path, image);
    }
  }
  return pictures;
}

function writePicture(root: string, path: string, image: Buffer): void {
  const fullPath = join(root, path);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, image);
}

type Look = { screen: PageScreen; theme: PageTheme };

export type PicturedSite = {
  pages: ReadonlyArray<PageSettings>;
  root: string;
  siteAddress: string;
  time: string;
};
