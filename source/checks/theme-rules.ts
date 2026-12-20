import { styleSections } from '#source/checks/astro-sections';
import { isAstroFile } from '#source/checks/file-kinds';

const THEME_SELECTOR_PATTERN = /\[data-theme(?![\w-])/u;

export function themeProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (
    !isAstroFile(filePath) ||
    !styleSections(text).some((style) => THEME_SELECTOR_PATTERN.test(style))
  ) {
    return [];
  }
  return [
    `${filePath} styles a theme on its own, give the value a token with a side for each theme`,
  ];
}
