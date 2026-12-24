import { basename } from 'node:path';
import { listAt, textAt } from '#source/json-values';

const DEFAULT_ENGINE = 'chromium';
const PROJECT_OPTION = '--project';
const SPECIAL_CHARACTER_PATTERN = /[$()*+.?[\\\]^{|}]/gu;
const TEST_ENDING_PATTERN = /\.spec\.[jt]s$/u;
const defaultOptions = ['--max-failures=10', '--reporter=dot'] as const;

export function browserProjects(configuration: unknown): ReadonlyArray<BrowserProject> {
  const sharedEngine = textAt(configuration, ['use', 'browserName']);
  return listAt(configuration, ['projects']).map((project) => ({
    engine:
      textAt(project, ['use', 'browserName']) ??
      sharedEngine ??
      textAt(project, ['use', 'defaultBrowserType']) ??
      DEFAULT_ENGINE,
    name: textAt(project, ['name']) ?? '',
  }));
}

export function chosenTestFiles(
  names: ReadonlyArray<string>,
  testFiles: ReadonlyArray<string>,
): ChosenTestFiles {
  if (names.length === 0) {
    return { files: testFiles, problems: [] };
  }
  const files = new Set<string>();
  const problems: string[] = [];
  for (const name of names) {
    const namedFiles = testFiles.filter((path) => isNamed(path, name));
    if (namedFiles.length === 0) {
      problems.push(`${name} is not a browser test, choose from ${testNames(testFiles)}`);
    }
    for (const path of namedFiles) {
      files.add(path);
    }
  }
  return { files: [...files], problems };
}

export function filePattern(path: string): string {
  return `/${path.replaceAll(SPECIAL_CHARACTER_PATTERN, String.raw`\$&`)}$`;
}

export function splitArguments(parameters: ReadonlyArray<string>): SplitArguments {
  const optionIndex = parameters.findIndex((parameter) => parameter.startsWith('-'));
  return optionIndex === -1
    ? { names: parameters, options: [] }
    : { names: parameters.slice(0, optionIndex), options: parameters.slice(optionIndex) };
}

export function withDefaultOptions(options: ReadonlyArray<string>): ReadonlyArray<string> {
  const missing = defaultOptions.filter((option) => !hasOption(options, optionName(option)));
  return [missing, options].flat();
}

export function withProjects(
  options: ReadonlyArray<string>,
  projects: ReadonlyArray<BrowserProject>,
): ReadonlyArray<string> {
  return hasOption(options, PROJECT_OPTION)
    ? options
    : [projects.map(({ name }) => `${PROJECT_OPTION}=${name}`), options].flat();
}

function hasOption(options: ReadonlyArray<string>, name: string): boolean {
  return options.some((option) => optionName(option) === name);
}

function isNamed(path: string, name: string): boolean {
  return [path, basename(path), testName(path)].includes(name);
}

function optionName(option: string): string {
  const [name = ''] = option.split('=');
  return name;
}

function testName(path: string): string {
  return basename(path).replace(TEST_ENDING_PATTERN, '');
}

function testNames(testFiles: ReadonlyArray<string>): string {
  return testFiles.map((path) => testName(path)).join(', ');
}

export type BrowserProject = { engine: string; name: string };

export type ChosenTestFiles = { files: ReadonlyArray<string>; problems: ReadonlyArray<string> };

export type SplitArguments = { names: ReadonlyArray<string>; options: ReadonlyArray<string> };
