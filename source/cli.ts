import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reportProblems } from '#source/checks/report';
import { isRecord } from '#source/json-values';
import { ASTRO_PATH } from '#source/preview-server';

const ASTRO_CHECK_FOLDER = 'node_modules/@astrojs/check';
const COMPILER_PATH = 'node_modules/typescript/bin/tsc';
const DUPLICATE_CONFIGURATION_FILE_NAME = '.jscpd.json';
const FIRST_ARGUMENT_INDEX = 2;
const FORMAT_CONFIGURATION_FILE_NAME = '.oxfmtrc.json';
const MAIN_REFERENCE = 'refs/remotes/origin/main';
const newTestArguments = [
  'test',
  '--only-changed=origin/main',
  '--pass-with-no-tests',
  '--repeat-each=3',
] as const;
const PLAYWRIGHT_PATH = 'node_modules/@playwright/test/cli.js';
const TYPES_CONFIGURATION_FILE_NAME = 'tsconfig.json';
const [, cliPath = ''] = process.argv;
const [command = '', ...commandArguments] = process.argv.slice(FIRST_ARGUMENT_INDEX);
const isCheckMode = commandArguments.includes('--check');

export enum Command {
  ASSET_USAGE = 'asset-usage',
  BUILT_ASSETS = 'built-assets',
  CHECK = 'check',
  COMMIT_MESSAGE = 'commit-message',
  COMMIT_TITLE = 'commit-title',
  DEAD_CODE = 'dead-code',
  DUPLICATES = 'duplicates',
  FORMAT = 'format',
  HOOKS = 'hooks',
  LIGHTHOUSE = 'lighthouse',
  LINE_ENDINGS = 'line-endings',
  LINT = 'lint',
  MERGE = 'merge',
  NEW_TESTS = 'new-tests',
  PAGES = 'pages',
  PULL_REQUEST = 'pull-request',
  SECRETS = 'secrets',
  SORTED = 'sorted',
  SOURCE = 'source',
  STYLES = 'styles',
  TYPES = 'types',
}

const checkCommands = [
  [Command.TYPES],
  [Command.LINT],
  [Command.STYLES],
  [Command.FORMAT, '--check'],
  [Command.SORTED],
  [Command.LINE_ENDINGS],
  [Command.SOURCE],
  [Command.DUPLICATES],
  [Command.DEAD_CODE],
  [Command.ASSET_USAGE],
] as const;
const neededPackages: NeededPackages = {
  [Command.LIGHTHOUSE]: ['@playwright/test', 'lighthouse'],
  [Command.NEW_TESTS]: ['@playwright/test'],
  [Command.PAGES]: ['@playwright/test'],
};

function commandFrom(text: string): Command | null {
  return isCommand(text) ? text : null;
}

function duplicateArguments(): ReadonlyArray<string> {
  if (existsSync(DUPLICATE_CONFIGURATION_FILE_NAME)) {
    return commandArguments;
  }
  const configurationPath = join(import.meta.dirname, '..', 'configs', 'jscpd.json');
  return [['--config', configurationPath, '.'], commandArguments].flat();
}

function isCommand(text: string): text is Command {
  return Object.values<string>(Command).includes(text);
}

function missingPackages(current: Command): ReadonlyArray<string> {
  return (neededPackages[current] ?? []).filter((name) => !existsSync(join('node_modules', name)));
}

function packageFile(specifier: string, relativePath: string): string {
  const resolvedPath = fileURLToPath(import.meta.resolve(specifier));
  return join(dirname(resolvedPath), relativePath);
}

function run(current: Command): number | Promise<number> {
  process.argv.splice(FIRST_ARGUMENT_INDEX, 1);
  switch (current) {
    case Command.ASSET_USAGE:
      return runModule('#source/commands/check-unused-assets');
    case Command.BUILT_ASSETS:
      return runModule('#source/commands/check-built-assets');
    case Command.CHECK:
      return runChecks();
    case Command.COMMIT_MESSAGE:
      return runModule('#source/commands/clean-commit-message');
    case Command.COMMIT_TITLE:
      return runModule('#source/commands/check-commit-message');
    case Command.DEAD_CODE:
      return runTool(
        packageFile('knip', '../bin/knip.js'),
        [['--reporter', 'compact'], commandArguments].flat(),
      );
    case Command.DUPLICATES:
      return runTool(packageFile('jscpd/package.json', 'run-jscpd.js'), duplicateArguments());
    case Command.FORMAT:
      return runFormatters();
    case Command.HOOKS:
      return runModule('#source/commands/install-hooks');
    case Command.LIGHTHOUSE:
      return runModule('#source/commands/check-lighthouse');
    case Command.LINE_ENDINGS:
      return runModule('#source/commands/check-line-endings');
    case Command.LINT:
      return runLint();
    case Command.MERGE:
      return runModule('#source/commands/merge-pull-request');
    case Command.NEW_TESTS:
      return runNewTests();
    case Command.PAGES:
      return runModule('#source/commands/check-pages');
    case Command.PULL_REQUEST:
      return runModule('#source/commands/clean-pull-request');
    case Command.SECRETS:
      return runModule('#source/commands/check-secrets');
    case Command.SORTED:
      return runModule('#source/commands/check-sorted');
    case Command.SOURCE:
      return runModule('#source/commands/check-source-rules');
    case Command.STYLES:
      return runModule('#source/commands/check-styles');
    case Command.TYPES:
      return runTypes();
  }
}

function runWithPackages(current: Command): number | Promise<number> {
  const missing = missingPackages(current);
  return missing.length === 0
    ? run(current)
    : reportProblems([
        `toolkit ${current} needs ${missing.join(' and ')} in the project, installed as a development dependency`,
      ]);
}

function runChecks(): number {
  let exitCode = 0;
  for (const [current, ...options] of checkCommands) {
    const result = spawnSync(process.execPath, [[cliPath, current], options].flat(), {
      stdio: 'inherit',
    });
    exitCode = Math.max(exitCode, result.status ?? 1);
  }
  return exitCode;
}

function runFormatters(): number {
  const checkOption = isCheckMode ? ['--check'] : [];
  const oxfmtExitCode = runTool(
    packageFile('oxfmt/package.json', 'bin/oxfmt'),
    [checkOption, sharedFormatArguments()].flat(),
  );
  const scriptExitCodes = ['format-astro.ts', 'strip-function-blank-lines.ts'].map((script) =>
    runTool(join(import.meta.dirname, 'commands', script), checkOption, [
      '--import',
      import.meta.resolve('#bin/loader.js'),
    ]),
  );
  return Math.max(oxfmtExitCode, ...scriptExitCodes);
}

function runLint(): number {
  return runTool(
    packageFile('oxlint/package.json', 'bin/oxlint'),
    [['--type-aware'], commandArguments].flat(),
    [],
    { OXLINT_TSGOLINT_PATH: packageFile('oxlint-tsgolint/package.json', 'bin/tsgolint.js') },
  );
}

function hasMainBranch(): boolean {
  const verification = ['rev-parse', '--quiet', '--verify', MAIN_REFERENCE];
  if (spawnSync('git', verification, { stdio: 'ignore' }).status === 0) {
    return true;
  }
  const download = ['fetch', '--depth=1', '--quiet', 'origin', `main:${MAIN_REFERENCE}`];
  return spawnSync('git', download, { stdio: 'inherit' }).status === 0;
}

function runNewTests(): number {
  if (!hasMainBranch()) {
    return reportProblems(['toolkit new-tests needs the main branch of origin to compare with']);
  }
  return runTool(PLAYWRIGHT_PATH, [newTestArguments, commandArguments].flat());
}

function runTypes(): number {
  if (!existsSync(TYPES_CONFIGURATION_FILE_NAME)) {
    return 0;
  }
  const compilerPath = existsSync(COMPILER_PATH)
    ? COMPILER_PATH
    : packageFile('typescript/package.json', 'bin/tsc');
  const compilerExitCode = runTool(compilerPath, ['--noEmit']);
  if (!existsSync(ASTRO_PATH)) {
    return compilerExitCode;
  }
  const astroExitCode = existsSync(ASTRO_CHECK_FOLDER)
    ? runTool(ASTRO_PATH, ['check', '--minimumFailingSeverity', 'hint'])
    : reportProblems(['toolkit types needs @astrojs/check to read the types in Astro files']);
  return Math.max(compilerExitCode, astroExitCode);
}

async function runModule(path: string): Promise<number> {
  await import(path);
  return Number(process.exitCode ?? 0);
}

function runTool(
  path: string,
  toolArguments: ReadonlyArray<string>,
  nodeOptions: ReadonlyArray<string> = [],
  environment: Readonly<Record<string, string>> = {},
): number {
  const result = spawnSync(process.execPath, [nodeOptions, [path], toolArguments].flat(), {
    env: { ...process.env, ...environment },
    stdio: 'inherit',
  });
  return result.status ?? 1;
}

function sharedFormatArguments(): ReadonlyArray<string> {
  if (existsSync(FORMAT_CONFIGURATION_FILE_NAME)) {
    return [];
  }
  const configurationPath = join(import.meta.dirname, '..', FORMAT_CONFIGURATION_FILE_NAME);
  const shared: unknown = JSON.parse(readFileSync(configurationPath, 'utf8'));
  const patterns = isRecord(shared) ? shared.ignorePatterns : null;
  const ignored = Array.isArray(patterns) ? patterns.map((name) => `!**/${String(name)}`) : [];
  return [['--config', configurationPath, '.'], ignored].flat();
}

const current = commandFrom(command);
process.exitCode =
  current == null
    ? reportProblems([`toolkit needs one of these commands: ${Object.values(Command).join(', ')}`])
    : await runWithPackages(current);

type NeededPackages = Readonly<Partial<Record<Command, ReadonlyArray<string>>>>;
