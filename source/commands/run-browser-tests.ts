import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BrowserProject } from '#source/browser-test-run';
import {
  browserProjects,
  chosenTestFiles,
  filePattern,
  splitArguments,
  withDefaultOptions,
  withProjects,
} from '#source/browser-test-run';
import { isBrowserTestFile, relativePath } from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';
import { reportProblems } from '#source/checks/report';
import { isEngineInstalled } from '#source/installed-browsers';
import { valueAt } from '#source/json-values';
import { scriptProblems } from '#source/package-scripts';
import { contentIdentity, passedTestFiles, savePassedTestFiles } from '#source/passed-tests';

const AGAIN_OPTION = '--again';
const CONFIGURATION_FILE_NAME = 'playwright.config.ts';
const FIRST_ARGUMENT_INDEX = 2;
const PLAYWRIGHT_PATH = 'node_modules/@playwright/test/cli.js';
const ROOT = process.cwd();
const { names, options } = splitArguments(process.argv.slice(FIRST_ARGUMENT_INDEX));
const IS_AGAIN = options.includes(AGAIN_OPTION);
const playwrightOptions = options.filter((option) => option !== AGAIN_OPTION);
const IS_WHOLE_RUN = playwrightOptions.length === 0;

async function availableProjects(): Promise<AvailableProjects> {
  const address = pathToFileURL(join(ROOT, CONFIGURATION_FILE_NAME)).href;
  const configuration: unknown = await import(address);
  const projects = browserProjects(valueAt(configuration, ['default']));
  const missing = projects.filter(({ engine }) => !isEngineInstalled(engine));
  return { missing, projects: projects.filter((project) => !missing.includes(project)) };
}

function browserTestFiles(): ReadonlyArray<string> {
  return listFiles(ROOT).flatMap((filePath) =>
    isBrowserTestFile(filePath) ? [relativePath(ROOT, filePath)] : [],
  );
}

function filesToRun(files: ReadonlyArray<string>, identity: string): ReadonlyArray<string> {
  if (IS_AGAIN || !IS_WHOLE_RUN) {
    return files;
  }
  const passedFiles = passedTestFiles(ROOT, identity);
  const remainingFiles = files.filter((path) => !passedFiles.has(path));
  if (remainingFiles.length < files.length) {
    process.stdout.write(
      `${String(files.length - remainingFiles.length)} of ${String(files.length)} files already passed on this same code, ${AGAIN_OPTION} runs them too\n`,
    );
  }
  return remainingFiles;
}

function runPlaywright(
  patterns: ReadonlyArray<string>,
  { missing, projects }: AvailableProjects,
): number {
  for (const { engine, name } of missing) {
    process.stdout.write(`${engine} is not installed, so only CI runs the ${name} tests\n`);
  }
  const testOptions = withDefaultOptions(
    missing.length === 0 ? playwrightOptions : withProjects(playwrightOptions, projects),
  );
  const testArguments = [[PLAYWRIGHT_PATH, 'test'], patterns, testOptions].flat();
  return spawnSync(process.execPath, testArguments, { stdio: 'inherit' }).status ?? 1;
}

function runIdentity({ projects }: AvailableProjects): string {
  return [contentIdentity(ROOT), ...projects.map(({ name }) => name)].join(' ');
}

async function runTests(): Promise<number> {
  const testFiles = browserTestFiles();
  const { files, problems } = chosenTestFiles(names, testFiles);
  if (problems.length > 0) {
    return reportProblems(problems);
  }
  const available = await availableProjects();
  if (available.missing.length > 0 && available.projects.length === 0) {
    return reportProblems(['no engine of the browser tests is installed on this machine']);
  }
  const identity = runIdentity(available);
  const remainingFiles = filesToRun(files, identity);
  if (remainingFiles.length === 0) {
    return 0;
  }
  const buildProblems = scriptProblems(ROOT, 'build');
  if (buildProblems.length > 0) {
    return reportProblems(buildProblems);
  }
  const isEveryFile = remainingFiles.length === testFiles.length;
  const patterns = isEveryFile ? [] : remainingFiles.map((path) => filePattern(path));
  const exitCode = runPlaywright(patterns, available);
  if (exitCode === 0 && IS_WHOLE_RUN && runIdentity(available) === identity) {
    savePassedTestFiles(ROOT, identity, remainingFiles);
  }
  return exitCode;
}

process.exitCode = await runTests();

type AvailableProjects = {
  missing: ReadonlyArray<BrowserProject>;
  projects: ReadonlyArray<BrowserProject>;
};
