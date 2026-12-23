import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { blankedStrings, withoutComments } from '#source/checks/css-text';

const ASTRO_EXTENSION = '.astro';
const CSS_EXTENSION = '.css';
const CLASS_PATTERN = /(?<!\d)\.([a-z][a-z0-9-]*)/gu;
const GLOBAL_ESCAPE_PATTERN = /:global\([^)]*\)/gu;
const SHARED_STYLES_FOLDER = join('src', 'styles');
const WORD_START_PATTERN = /(?<!^)(?=[A-Z])/gu;
let loadedSharedClasses: ReadonlySet<string> | null = null;

export function componentClassProblems(
  filePath: string,
  style: string,
  sharedClasses: ReadonlySet<string> = sharedClassNames(),
): ReadonlyArray<string> {
  const styledClasses = classNames(style);
  const problems = repeatedWordProblems(filePath, styledClasses);
  if (extname(filePath) !== ASTRO_EXTENSION) {
    return problems;
  }
  const name = componentClassName(filePath);
  for (const className of styledClasses) {
    if (className === name || className.startsWith(`${name}-`) || sharedClasses.has(className)) {
      continue;
    }
    problems.push(`${filePath} styles .${className}, name it ${name} or ${name}-*`);
  }
  return problems;
}

export function componentClassName(filePath: string): string {
  return basename(filePath, ASTRO_EXTENSION).replaceAll(WORD_START_PATTERN, '-').toLowerCase();
}

function classNames(style: string): ReadonlySet<string> {
  const text = withoutComments(blankedStrings(style)).replaceAll(GLOBAL_ESCAPE_PATTERN, '');
  return new Set([...text.matchAll(CLASS_PATTERN)].map(([, className = '']) => className));
}

function repeatedWordProblems(filePath: string, styledClasses: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const className of styledClasses) {
    const words = className.split('-');
    const repeatedWord = words.find((word, index) => words.indexOf(word) !== index);
    if (repeatedWord == null) {
      continue;
    }
    problems.push(`${filePath} repeats ${repeatedWord} in .${className}, say what the part is for`);
  }
  return problems;
}

function sharedClassNames(): ReadonlySet<string> {
  if (loadedSharedClasses != null) {
    return loadedSharedClasses;
  }
  const names = new Set<string>();
  const files = existsSync(SHARED_STYLES_FOLDER) ? readdirSync(SHARED_STYLES_FOLDER) : [];
  for (const file of files) {
    if (extname(file) !== CSS_EXTENSION) {
      continue;
    }
    for (const className of classNames(readFileSync(join(SHARED_STYLES_FOLDER, file), 'utf8'))) {
      names.add(className);
    }
  }
  loadedSharedClasses = names;
  return names;
}
