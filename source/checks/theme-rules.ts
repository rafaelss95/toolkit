import { styleSections } from '#source/checks/astro-sections';
import { isAstroFile } from '#source/checks/file-kinds';

const themeSelectorPattern = /\[data-theme(?![\w-])/u;

export function themeProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (
    !isAstroFile(filePath) ||
    !styleSections(text).some((style) => themeSelectorPattern.test(style))
  ) {
    return [];
  }
  return [
    `${filePath} styles a theme on its own, give the value a token with a side for each theme`,
  ];
}
