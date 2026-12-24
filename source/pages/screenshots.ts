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
import { repeatedValues } from '#source/repeated-values';
import { hasSavedScreenshots, SCREENSHOT_FOLDER } from '#source/screenshot-report';

const OUTER_DASH_PATTERN = /^-|-$/gu;
const SEPARATOR_PATTERN = /[^a-z0-9]+/gu;
const REPORT_FOLDER = 'test-results/screenshots';
const UPDATE_HINT = 'run toolkit screenshots --update when the change is intended';
const looks = [
  { screen: PageScreen.DESKTOP, theme: PageTheme.LIGHT },
  { screen: PageScreen.DESKTOP, theme: PageTheme.DARK },
  { screen: PageScreen.PHONE, theme: PageTheme.LIGHT },
  { screen: PageScreen.PHONE_ON_ITS_SIDE, theme: PageTheme.LIGHT },
  { screen: PageScreen.TABLET, theme: PageTheme.LIGHT },
] as const;

export async function screenshotProblems(
  browser: Browser,
  site: PicturedSite,
): Promise<ReadonlyArray<string>> {
  const changes = await pictureChanges(browser, site);
  return changes.map(({ differenceImage, image, path, text }) => {
    const reportPath = path.replace(SCREENSHOT_FOLDER, REPORT_FOLDER);
    writePicture(site.root, reportPath, image);
    writePicture(site.root, reportPath.replace('.png', '-difference.png'), differenceImage);
    return `${path} ${text} ${UPDATE_HINT}`;
  });
}

export async function updateScreenshots(
  browser: Browser,
  site: PicturedSite,
): Promise<ReadonlyArray<string>> {
  const changes = await pictureChanges(browser, site);
  return changes.map(({ image, path }) => {
    rmSync(join(site.root, path), { force: true });
    writePicture(site.root, path, image);
    return path;
  });
}

async function lookPictures(
  browser: Browser,
  { pages, siteAddress, time }: PicturedSite,
  { screen, theme }: Look,
): Promise<ReadonlyMap<string, Buffer>> {
  const folder = join(SCREENSHOT_FOLDER, screen.replaceAll(' ', '-'));
  const pictures = new Map<string, Buffer>();
  for (const { name: pageLabel, path } of pages) {
    const page = await newPage(browser, { screen, theme });
    await page.clock.setFixedTime(new Date(time));
    await page.goto(new URL(path, siteAddress).href, { waitUntil: 'load' });
    await settle(page);
    await page.evaluate(paintAgain);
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

async function pictureChanges(
  browser: Browser,
  site: PicturedSite,
): Promise<ReadonlyArray<PictureChange>> {
  const { root } = site;
  const pictures = await sitePictures(browser, site);
  const page = await newPage(browser);
  const changes: PictureChange[] = [];
  for (const [path, image] of pictures) {
    const savedPath = join(root, path);
    if (!existsSync(savedPath)) {
      changes.push({ differenceImage: null, image, path, text: 'is not saved yet,' });
      continue;
    }
    const difference = await pictureDifference(page, readFileSync(savedPath), image);
    if (difference != null) {
      const text = `${difference.text}, look at it in ${REPORT_FOLDER} and`;
      changes.push({ differenceImage: difference.image, image, path, text });
    }
  }
  await page.context().close();
  for (const path of savedPaths(root)) {
    if (pictures.has(path)) {
      continue;
    }
    const text = 'shows a section that is gone,';
    changes.push({ differenceImage: null, image: null, path, text });
  }
  return changes;
}

function paintAgain(): void {
  const { body } = document;
  const { visibility } = body.style;
  body.style.visibility = 'hidden';
  body.getBoundingClientRect();
  body.style.visibility = visibility;
}

function savedPaths(root: string): ReadonlyArray<string> {
  return hasSavedScreenshots(root)
    ? listFiles(join(root, SCREENSHOT_FOLDER)).map((path) => relative(root, path))
    : [];
}

async function sitePictures(
  browser: Browser,
  site: PicturedSite,
): Promise<ReadonlyMap<string, Buffer>> {
  const [sharedName] = repeatedValues(site.pages.map(({ name, path }) => pageName(name ?? path)));
  if (sharedName != null) {
    throw new SharedScreenshotNameError(sharedName);
  }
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

function writePicture(root: string, path: string, image: Buffer | null): void {
  if (image == null) {
    return;
  }
  const fullPath = join(root, path);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, image);
}

type Look = { screen: PageScreen; theme: PageTheme };

type PictureChange = {
  differenceImage: Buffer | null;
  image: Buffer | null;
  path: string;
  text: string;
};

export type PicturedSite = {
  pages: ReadonlyArray<PageSettings>;
  root: string;
  siteAddress: string;
  time: string;
};
