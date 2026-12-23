import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { botName, bringMainIn, commitChanges, lastAuthor } from '#source/branch-update';
import { reportProblems } from '#source/checks/report';
import { configuration } from '#source/configuration';
import { installPackages, runPackageScript } from '#source/package-scripts';
import { runCommand } from '#source/shell';

const playwrightPath = 'node_modules/.bin/playwright';
const screenshotFolder = 'tests/screenshots';
const toolkitPath = 'node_modules/.bin/toolkit';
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
  if (existsSync(join(root, playwrightPath))) {
    runTool(playwrightPath, ['install', '--with-deps', 'chromium', 'webkit']);
  }
  if (configuration().generatedFiles.length > 0) {
    runTool(toolkitPath, ['generated']);
    commitChanges(root, '.', 'build: make the generated files again');
  }
  if (existsSync(join(root, screenshotFolder))) {
    runPackageScript(root, 'build');
    runTool(toolkitPath, ['screenshots', '--update']);
    commitChanges(root, screenshotFolder, 'test: update the screenshots');
  }
}

if (branch.length === 0) {
  process.exitCode = reportProblems(['toolkit update-branch needs BRANCH']);
} else if (eventName === 'pull_request' && lastAuthor(root, branchRef) === botName) {
  process.stdout.write('the last commit is already an update\n');
} else {
  updateBranch();
}
