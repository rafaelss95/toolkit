import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BOT_NAME, bringMainIn, commitChanges, lastAuthor } from '#source/branch-update';
import { reportProblems } from '#source/checks/report';
import { configuration } from '#source/configuration';
import { installPackages, runPackageScript } from '#source/package-scripts';
import { runCommand } from '#source/shell';

const PLAYWRIGHT_PATH = 'node_modules/.bin/playwright';
const SCREENSHOT_FOLDER = 'tests/screenshots';
const TOOLKIT_PATH = 'node_modules/.bin/toolkit';
const { BRANCH: branch = '', GITHUB_EVENT_NAME: eventName = '' } = process.env;
const branchRef = `origin/${branch}`;
const root = process.cwd();

function runTool(program: string, parameters: ReadonlyArray<string>): void {
  runCommand({ parameters, program: join(root, program), root });
}

function updateBranch(): void {
  runCommand({
    parameters: ['switch', '--discard-changes', '--force-create', branch, branchRef],
    program: 'git',
    root,
  });
  bringMainIn(root);
  installPackages(root);
  if (existsSync(join(root, PLAYWRIGHT_PATH))) {
    runTool(PLAYWRIGHT_PATH, ['install', '--with-deps', 'chromium', 'webkit']);
  }
  if (configuration().generatedFiles.length > 0) {
    runTool(TOOLKIT_PATH, ['generated']);
    commitChanges(root, '.', 'build: make the generated files again');
  }
  if (existsSync(join(root, SCREENSHOT_FOLDER))) {
    runPackageScript(root, 'build');
    runTool(TOOLKIT_PATH, ['screenshots', '--update']);
    commitChanges(root, SCREENSHOT_FOLDER, 'test: update the screenshots');
  }
}

if (branch.length === 0) {
  process.exitCode = reportProblems(['toolkit update-branch needs BRANCH']);
} else if (eventName === 'pull_request' && lastAuthor(root, branchRef) === BOT_NAME) {
  process.stdout.write('the last commit is already an update\n');
} else {
  updateBranch();
}
