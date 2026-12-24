import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BOT_NAME, bringMainIn, commitChanges, lastAuthor } from '#source/branch-update';
import { reportProblems } from '#source/checks/report';
import { configuration } from '#source/configuration';
import { installPackages, runPackageScript } from '#source/package-scripts';
import { hasSavedScreenshots, SCREENSHOT_FOLDER } from '#source/screenshot-report';
import { runCommand } from '#source/shell';

const PLAYWRIGHT_PATH = 'node_modules/.bin/playwright';
const TOOLKIT_PATH = 'node_modules/.bin/toolkit';
const { BRANCH: branch = '', GITHUB_EVENT_NAME: eventName = '' } = process.env;
const BRANCH_REF = `origin/${branch}`;
const ROOT = process.cwd();

function runTool(program: string, parameters: ReadonlyArray<string>): void {
  runCommand({ parameters, program: join(ROOT, program), root: ROOT });
}

function updateBranch(): void {
  runCommand({
    parameters: ['switch', '--discard-changes', '--force-create', branch, BRANCH_REF],
    program: 'git',
    root: ROOT,
  });
  bringMainIn(ROOT);
  installPackages(ROOT);
  if (existsSync(join(ROOT, PLAYWRIGHT_PATH))) {
    runTool(PLAYWRIGHT_PATH, ['install', '--with-deps', 'chromium', 'webkit']);
  }
  if (configuration().generatedFiles.length > 0) {
    runTool(TOOLKIT_PATH, ['generated']);
    commitChanges(ROOT, '.', 'build: make the generated files again');
  }
  if (hasSavedScreenshots(ROOT)) {
    runPackageScript(ROOT, 'build');
    runTool(TOOLKIT_PATH, ['screenshots', '--update']);
    commitChanges(ROOT, SCREENSHOT_FOLDER, 'test: update the screenshots');
  }
}

if (branch.length === 0) {
  process.exitCode = reportProblems(['toolkit update-branch needs BRANCH']);
} else if (eventName === 'pull_request' && lastAuthor(ROOT, BRANCH_REF) === BOT_NAME) {
  process.stdout.write('the last commit is already an update\n');
} else {
  updateBranch();
}
