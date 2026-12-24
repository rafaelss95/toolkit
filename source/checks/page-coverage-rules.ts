import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SourceText } from '#source/checks/files';
import { templateText } from '#source/checks/astro-sections';
import { isAstroFile, relativePath } from '#source/checks/file-kinds';
import { markupTags } from '#source/checks/markup-tags';
import {
  CONFIGURATION_FILE_NAME,
  configurationAt,
  lockedSecretProblems,
  SECRET_FILE_NAME,
} from '#source/configuration';
import { importedFiles } from '#source/import-graph';

const DYNAMIC_MARK = '[';
const ERROR_PAGE_PATTERN = /(?:^|\/)(?:404|500)\.\w+$/u;
const INDEX_ENDING_PATTERN = /(?:^|\/)index$/u;
const NOINDEX_MARK = 'noindex';
const PAGE_ENDING_PATTERN = /\.(?:astro|html|mdx?)$/u;
const PAGE_FOLDER = 'src/pages/';
const PRIVATE_NAME_PATTERN = /\/_/u;
const REFRESH_PATTERN = /\bhttp-equiv=["']refresh["']/iu;
const REST_MARK = '[...';
const REST_PART_START = '/[';
const ROUTE_MARK_PATTERN = /\/\[\.{3}[^\]]+\]|\[[^\]]+\]|[$()*+.?\\^{|}]/gu;
const TRAILING_SLASH_PATTERN = /\/$/u;
const WHOLE_PART_PATTERN = /^\[[^\]]+\]$/u;

export function pageCoverageProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  if (lockedSecretProblems(root).length > 0) {
    return [];
  }
  const hasSecretFile = existsSync(join(root, SECRET_FILE_NAME));
  const routes = pageRoutes(root, sourceTexts);
  const orderedRoutes = routes
    .map(({ route }) => route)
    .toSorted((one, other) => routeOrder(one).localeCompare(routeOrder(other)));
  const coveredRoutes = new Set(
    configurationAt(root).pages.map(({ path }) => {
      const address = plainAddress(path);
      return orderedRoutes.find((route) => routePattern(route).test(address));
    }),
  );
  const problems: string[] = [];
  for (const { filePath, route } of routes) {
    if (coveredRoutes.has(route) || (hasSecretFile && isSecretPage(root, filePath, route))) {
      continue;
    }
    problems.push(
      `${filePath} is a page that no check opens, ${addressHint(route, hasSecretFile)}`,
    );
  }
  return problems;
}

function addressHint(route: string, hasSecretFile: boolean): string {
  if (!isDynamic(route)) {
    return `add its address ${route.length === 0 ? '/' : route} to pages in ${CONFIGURATION_FILE_NAME}`;
  }
  const hint = `add one address of ${route}, with a real value in the brackets, to pages in ${CONFIGURATION_FILE_NAME}`;
  return hasSecretFile ? `${hint}, or in ${SECRET_FILE_NAME} when the address is secret` : hint;
}

function isDynamic(route: string): boolean {
  return route.includes(DYNAMIC_MARK);
}

function isPageFile(path: string): boolean {
  return (
    path.startsWith(PAGE_FOLDER) &&
    PAGE_ENDING_PATTERN.test(path) &&
    !ERROR_PAGE_PATTERN.test(path) &&
    !PRIVATE_NAME_PATTERN.test(path)
  );
}

function isRedirect(path: string, text: string): boolean {
  const tags = markupTags(templateText(text) ?? '');
  return (
    (isAstroFile(path) && tags.length === 0) || tags.some((tag) => REFRESH_PATTERN.test(tag.text))
  );
}

function isSecretPage(root: string, filePath: string, route: string): boolean {
  return (
    isDynamic(route) &&
    importedFiles(root, [relativePath(root, filePath)]).some(
      (path) =>
        isAstroFile(path) &&
        markupTags(readFileSync(join(root, path), 'utf8')).some(({ text }) =>
          text.includes(NOINDEX_MARK),
        ),
    )
  );
}

function pageRoutes(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<PageRoute> {
  const routes: PageRoute[] = [];
  for (const { filePath, text } of sourceTexts) {
    const path = relativePath(root, filePath);
    if (!isPageFile(path) || isRedirect(path, text)) {
      continue;
    }
    const route = path
      .slice(PAGE_FOLDER.length)
      .replace(PAGE_ENDING_PATTERN, '')
      .replace(INDEX_ENDING_PATTERN, '');
    routes.push({ filePath, route: route.length === 0 ? route : `/${route}` });
  }
  return routes;
}

function plainAddress(path: string): string {
  const { pathname } = new URL(path, 'http://localhost');
  return decodeURI(pathname).replace(TRAILING_SLASH_PATTERN, '');
}

function partOrder(part: string): string {
  if (part.includes(REST_MARK)) {
    return '3';
  }
  if (WHOLE_PART_PATTERN.test(part)) {
    return '2';
  }
  return isDynamic(part) ? '1' : '0';
}

function routeOrder(route: string): string {
  return route
    .split('/')
    .map((part) => partOrder(part))
    .join('');
}

function routePattern(route: string): RegExp {
  return new RegExp(`^${route.replaceAll(ROUTE_MARK_PATTERN, routeMarkText)}$`, 'u');
}

function routeMarkText(mark: string): string {
  if (mark.startsWith(REST_PART_START)) {
    return '(?:/.+)?';
  }
  return mark.startsWith(DYNAMIC_MARK) ? '[^/]+' : `\\${mark}`;
}

type PageRoute = { filePath: string; route: string };
