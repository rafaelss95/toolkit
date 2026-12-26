import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { changedTestOptions } from '#source/changed-tests';
import { jsonRecord, textAt } from '#source/json-values';
import { openMachineFiles, recordMachineFiles } from '#source/machine-files';
import { cacheKeys, sortedWords } from '#source/machine-packages';
import { runCommand, setStepOutput } from '#source/shell';
import { testProjects } from '#source/test-projects';

const ARCHIVE_FOLDER = join(homedir(), '.cache', 'system-packages');
const FILES_FOLDER = join(homedir(), '.cache', 'machine-files');
const INSTALLED_LIST_PATH = '/var/lib/dpkg/status';
const PLAYWRIGHT_PATH = 'node_modules/.bin/playwright';
const PLAYWRIGHT_SETTINGS_PATH = 'node_modules/@playwright/test/package.json';
const ROOT = process.cwd();
const SYSTEM_ARCHIVE_FOLDER = '/var/cache/apt/archives';
const SYSTEM_ROOT = '/';
const archiveOptions = ['--include=*.deb', '--exclude=*', '--dirs'] as const;
const {
  BROWSERS: browserText = '',
  HAS_FILES: fileText = '',
  HAS_ONLY_CHANGED_TESTS: changedTestText = '',
  ImageVersion: imageVersion = '',
  PACKAGES: packageText = '',
  TEST_ARGUMENTS: testText = '',
} = process.env;
const packages = sortedWords(packageText);

function browserVersion(): string {
  const path = join(ROOT, PLAYWRIGHT_SETTINGS_PATH);
  const settings = existsSync(path) ? jsonRecord(readFileSync(path, 'utf8')) : null;
  return textAt(settings, ['version']) ?? '';
}

function install(): void {
  run('sudo', ['apt-get', 'clean']);
  if (existsSync(ARCHIVE_FOLDER)) {
    run('sudo', ['rsync', ...archiveOptions, `${ARCHIVE_FOLDER}/`, `${SYSTEM_ARCHIVE_FOLDER}/`]);
  }
  const browsers = sortedWords(browserText);
  if (browsers.length > 0) {
    run(PLAYWRIGHT_PATH, ['install', '--with-deps', ...browsers]);
  }
  if (packages.length > 0) {
    run('sudo', ['apt-get', 'update']);
    run('sudo', ['apt-get', 'install', '--yes', ...packages]);
  }
  run('sudo', ['apt-get', 'autoclean']);
  mkdirSync(ARCHIVE_FOLDER, { recursive: true });
  run('rsync', ['--delete', ...archiveOptions, `${SYSTEM_ARCHIVE_FOLDER}/`, `${ARCHIVE_FOLDER}/`]);
}

function plan(): void {
  const browsers = sortedWords([browserText, ...testBrowsers()].join(' '));
  setStepOutput('browsers', browsers.join(' '));
  if (browsers.length + packages.length === 0) {
    return;
  }
  const keys = cacheKeys(
    { imageVersion, installedList: readFileSync(INSTALLED_LIST_PATH, 'utf8') },
    { browserVersion: browserVersion(), browsers, packages },
  );
  setStepOutput('files-key', keys.files);
  setStepOutput('packages-key', keys.packages);
  setStepOutput('packages-prefix', keys.prefix);
}

function run(program: string, parameters: ReadonlyArray<string>): void {
  runCommand(ROOT, program, parameters);
}

function testBrowsers(): ReadonlyArray<string> {
  const testArguments = sortedWords(testText);
  if (testArguments.length === 0) {
    return [];
  }
  const options = changedTestText === 'true' ? changedTestOptions(ROOT) : [];
  const projects = testProjects(ROOT, [testArguments, options].flat());
  return projects.map(({ browserName }) => browserName);
}

const machineFolders = { folder: FILES_FOLDER, root: SYSTEM_ROOT };
if (process.argv.includes('--plan')) {
  plan();
} else if (fileText === 'true') {
  openMachineFiles(machineFolders);
} else {
  recordMachineFiles(machineFolders, install);
}
