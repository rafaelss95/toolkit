import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reportProblems } from '#source/checks/report';
import { concurrentResults } from '#source/concurrent-results';
import { useInstalledBrowsers } from '#source/installed-browsers';
import { isRecord } from '#source/json-values';
import { ASTRO_PATH } from '#source/preview-server';
import { commandResult } from '#source/shell';

const ASTRO_CHECK_FOLDER = 'node_modules/@astrojs/check';
const COMMAND_FOLDER = join(import.meta.dirname, 'commands');
const COMPILER_PATH = 'node_modules/typescript/bin/tsc';
const CURRENT_TYPES_OPTION = '--with-current-types';
const DUPLICATE_CONFIGURATION_FILE_NAME = '.jscpd.json';
const FIRST_ARGUMENT_INDEX = 2;
const FORMAT_CONFIGURATION_FILE_NAME = '.oxfmtrc.json';
const loaderOptions = ['--import', import.meta.resolve('#bin/loader.js')] as const;
const MAIN_BRANCH_NAME = 'main';
const newTestArguments = ['test', '--pass-with-no-tests', '--repeat-each=3'] as const;
const PLAYWRIGHT_PATH = 'node_modules/@playwright/test/cli.js';
const TYPES_CONFIGURATION_FILE_NAME = 'tsconfig.json';
const [, cliPath = ''] = process.argv;
const [command = '', ...commandArguments] = process.argv.slice(FIRST_ARGUMENT_INDEX);
const IS_CHECK_MODE = commandArguments.includes('--check');

export enum Command {
  ASSET_USAGE = 'asset-usage',
  BROWSER_TESTS = 'browser-tests',
  BUILT_ASSETS = 'built-assets',
  CHECK = 'check',
  COMMIT_MESSAGE = 'commit-message',
  COMMIT_TITLE = 'commit-title',
  DEAD_CODE = 'dead-code',
  DELIVER = 'deliver',
  DUPLICATES = 'duplicates',
  ENCRYPTED = 'encrypted',
  FORMAT = 'format',
  GENERATED = 'generated',
  HOOKS = 'hooks',
  LIGHTHOUSE = 'lighthouse',
  LINE_ENDINGS = 'line-endings',
  LINT = 'lint',
  LIVE_SITE = 'live-site',
  MERGE = 'merge',
  NEW_TESTS = 'new-tests',
  OPEN = 'open',
  PAGES = 'pages',
  PULL_REQUEST = 'pull-request',
  PUSH_BRANCH = 'push-branch',
  SCREENSHOTS = 'screenshots',
  SECRETS = 'secrets',
  SORTED = 'sorted',
  SOURCE = 'source',
  STYLES = 'styles',
  TIME_LIMIT = 'time-limit',
  TYPES = 'types',
  UNLOCK = 'unlock',
  UPDATE_BRANCH = 'update-branch',
  UPDATE_PULL_REQUESTS = 'update-pull-requests',
}

const checkCommands = [
  [Command.TYPES, CURRENT_TYPES_OPTION],
  [Command.LINT],
  [Command.STYLES],
  [Command.FORMAT, '--check'],
  [Command.SORTED],
  [Command.LINE_ENDINGS],
  [Command.SOURCE],
  [Command.DUPLICATES],
  [Command.DEAD_CODE],
  [Command.ASSET_USAGE],
  [Command.ENCRYPTED],
] as const;
const moduleCommands = {
  [Command.ASSET_USAGE]: '#source/commands/check-unused-assets',
  [Command.BROWSER_TESTS]: '#source/commands/run-browser-tests',
  [Command.BUILT_ASSETS]: '#source/commands/check-built-assets',
  [Command.COMMIT_MESSAGE]: '#source/commands/clean-commit-message',
  [Command.COMMIT_TITLE]: '#source/commands/check-commit-message',
  [Command.DELIVER]: '#source/commands/deliver-files',
  [Command.ENCRYPTED]: '#source/commands/check-encrypted',
  [Command.GENERATED]: '#source/commands/check-generated',
  [Command.HOOKS]: '#source/commands/install-hooks',
  [Command.LIGHTHOUSE]: '#source/commands/check-lighthouse',
  [Command.LINE_ENDINGS]: '#source/commands/check-line-endings',
  [Command.LIVE_SITE]: '#source/commands/check-live-site',
  [Command.MERGE]: '#source/commands/merge-pull-request',
  [Command.OPEN]: '#source/commands/open-files',
  [Command.PAGES]: '#source/commands/check-pages',
  [Command.PULL_REQUEST]: '#source/commands/clean-pull-request',
  [Command.PUSH_BRANCH]: '#source/commands/push-branch',
  [Command.SCREENSHOTS]: '#source/commands/check-screenshots',
  [Command.SECRETS]: '#source/commands/check-secrets',
  [Command.SORTED]: '#source/commands/check-sorted',
  [Command.SOURCE]: '#source/commands/check-source-rules',
  [Command.STYLES]: '#source/commands/check-styles',
  [Command.TIME_LIMIT]: '#source/commands/check-time-limit',
  [Command.UNLOCK]: '#source/commands/unlock-files',
  [Command.UPDATE_BRANCH]: '#source/commands/update-branch',
  [Command.UPDATE_PULL_REQUESTS]: '#source/commands/update-pull-requests',
} as const satisfies Readonly<Partial<Record<Command, string>>>;
const neededPackages: NeededPackages = {
  [Command.BROWSER_TESTS]: ['@playwright/test'],
  [Command.LIGHTHOUSE]: ['@playwright/test', 'lighthouse'],
  [Command.NEW_TESTS]: ['@playwright/test'],
  [Command.PAGES]: ['@playwright/test'],
  [Command.SCREENSHOTS]: ['@playwright/test'],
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

function isModuleCommand(current: Command): current is ModuleCommand {
  return Object.hasOwn(moduleCommands, current);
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
  if (isModuleCommand(current)) {
    return runModule(moduleCommands[current]);
  }
  switch (current) {
    case Command.CHECK:
      return runChecks();
    case Command.DEAD_CODE:
      return runTool(
        packageFile('knip', '../bin/knip.js'),
        [['--reporter', 'compact'], commandArguments].flat(),
      );
    case Command.DUPLICATES:
      return runTool(packageFile('jscpd/package.json', 'run-jscpd.js'), duplicateArguments());
    case Command.FORMAT:
      return runFormatters();
    case Command.LINT:
      return runLint();
    case Command.NEW_TESTS:
      return runNewTests();
    case Command.TYPES:
      return runTypes();
  }
}

function runWithPackages(current: Command): number | Promise<number> {
  const missing = missingPackages(current);
  if (missing.length > 0) {
    return reportProblems([
      `toolkit ${current} needs ${missing.join(' and ')} in the project, installed as a development dependency`,
    ]);
  }
  if (current in neededPackages) {
    useInstalledBrowsers(process.cwd());
  }
  return run(current);
}

async function runChecks(): Promise<number> {
  const typesExitCode = writeAstroTypes();
  const checksExitCode = await runTogether(
    checkCommands.map(([current, ...options]) => [[cliPath, current], options].flat()),
  );
  return Math.max(typesExitCode, checksExitCode);
}

function astroTypeRuns(): ReadonlyArray<ReadonlyArray<string>> {
  return existsSync(ASTRO_PATH) && existsSync(ASTRO_CHECK_FOLDER)
    ? [[ASTRO_PATH, 'check', '--minimumFailingSeverity', 'hint', '--noSync']]
    : [];
}

function astroTypeProblems(): ReadonlyArray<string> {
  return existsSync(ASTRO_PATH) && !existsSync(ASTRO_CHECK_FOLDER)
    ? ['toolkit types needs @astrojs/check to read the types in Astro files']
    : [];
}

function runFormatters(): number {
  const checkOption = IS_CHECK_MODE ? ['--check'] : [];
  const oxfmtExitCode = runTool(
    packageFile('oxfmt/package.json', 'bin/oxfmt'),
    [checkOption, sharedFormatArguments()].flat(),
  );
  const scripts = ['format-astro.ts', 'strip-function-blank-lines.ts'];
  const scriptExitCodes = [IS_CHECK_MODE ? [] : ['sort-styles.ts'], scripts]
    .flat()
    .map((script) => runScript(script, checkOption));
  return Math.max(oxfmtExitCode, ...scriptExitCodes);
}

function runLint(): number {
  const projectArguments = commandArguments.length === 0 ? ['--no-error-on-unmatched-pattern'] : [];
  return runTool(
    packageFile('oxlint/package.json', 'bin/oxlint'),
    [projectArguments, ['--type-aware'], commandArguments].flat(),
    [],
    { OXLINT_TSGOLINT_PATH: packageFile('oxlint-tsgolint/package.json', 'bin/tsgolint.js') },
  );
}

function hasBranch(name: string): boolean {
  const reference = `refs/remotes/origin/${name}`;
  const verificationArguments = ['rev-parse', '--quiet', '--verify', reference];
  if (spawnSync('git', verificationArguments, { stdio: 'ignore' }).status === 0) {
    return true;
  }
  const downloadArguments = ['fetch', '--depth=1', '--quiet', 'origin', `${name}:${reference}`];
  return spawnSync('git', downloadArguments, { stdio: 'inherit' }).status === 0;
}

function runNewTests(): number {
  const baseBranchName = targetBranchName();
  if (!hasBranch(baseBranchName)) {
    return reportProblems([
      `toolkit new-tests needs the ${baseBranchName} branch of origin to compare with`,
    ]);
  }
  const changeArguments = [`--only-changed=origin/${baseBranchName}`];
  return runTool(PLAYWRIGHT_PATH, [newTestArguments, changeArguments, commandArguments].flat());
}

async function runTypes(): Promise<number> {
  if (!existsSync(TYPES_CONFIGURATION_FILE_NAME)) {
    return 0;
  }
  const compilerPath = existsSync(COMPILER_PATH)
    ? COMPILER_PATH
    : packageFile('typescript/package.json', 'bin/tsc');
  const writeExitCode = commandArguments.includes(CURRENT_TYPES_OPTION) ? 0 : writeAstroTypes();
  const astroExitCode = reportProblems(astroTypeProblems());
  const typesExitCode = await runTogether([
    ...astroTypeRuns(),
    [compilerPath, '--noEmit'],
    [...loaderOptions, join(COMMAND_FOLDER, 'check-constant-names.ts')],
  ]);
  return Math.max(writeExitCode, astroExitCode, typesExitCode);
}

function targetBranchName(): string {
  const name = process.env.GITHUB_BASE_REF ?? '';
  return name.length === 0 ? MAIN_BRANCH_NAME : name;
}

async function runModule(path: string): Promise<number> {
  await import(path);
  return Number(process.exitCode ?? 0);
}

function runScript(name: string, scriptArguments: ReadonlyArray<string> = []): number {
  return runTool(join(COMMAND_FOLDER, name), scriptArguments, loaderOptions);
}

async function runTogether(runs: ReadonlyArray<ReadonlyArray<string>>): Promise<number> {
  const results = await concurrentResults(
    runs.map(
      (parameters) => () =>
        commandResult({ parameters, program: process.execPath, root: process.cwd() }),
    ),
    availableParallelism(),
  );
  process.stdout.write(results.map(({ output }) => output).join(''));
  return Math.max(...results.map(({ exitCode }) => exitCode));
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

function writeAstroTypes(): number {
  return existsSync(ASTRO_PATH) ? runTool(ASTRO_PATH, ['sync']) : 0;
}

const CURRENT = commandFrom(command);
process.exitCode =
  CURRENT == null
    ? reportProblems([`toolkit needs one of these commands: ${Object.values(Command).join(', ')}`])
    : await runWithPackages(CURRENT);

type ModuleCommand = keyof typeof moduleCommands;

type NeededPackages = Readonly<Partial<Record<Command, ReadonlyArray<string>>>>;
