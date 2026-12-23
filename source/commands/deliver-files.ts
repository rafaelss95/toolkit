import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import type { DeliverySettings } from '#source/configuration';
import { reportProblems } from '#source/checks/report';
import { configurationAt } from '#source/configuration';
import { isCommandSuccessful, runCommand } from '#source/shell';

const DELIVERY_FOLDER = 'delivered';
const MAXIMUM_ATTEMPT_COUNT = 3;
const ROOT = process.cwd();
const { BRANCH, TOOLKIT_TOKEN } = process.env;

function deliver({ files, repository }: DeliverySettings, token: string): void {
  const sharedNames = sharedFileNames(files);
  if (sharedNames.length > 0) {
    process.exitCode = reportProblems([
      `delivery names ${sharedNames.join(', ')} more than once, give each file its own name`,
    ]);
    return;
  }
  const presentFiles = files.filter((file) => existsSync(join(ROOT, file)));
  if (presentFiles.length === 0) {
    process.stdout.write('no file to deliver was made in this run\n');
    return;
  }
  for (let attempt = 1; attempt <= MAXIMUM_ATTEMPT_COUNT; attempt += 1) {
    if (deliveryAttempt(repository, presentFiles, token)) {
      return;
    }
  }
  process.exitCode = reportProblems([
    `${repository} took no push in ${String(MAXIMUM_ATTEMPT_COUNT)} tries, run the update again`,
  ]);
}

function deliveryAttempt(repository: string, files: ReadonlyArray<string>, token: string): boolean {
  const folder = mkdtempSync(join(tmpdir(), 'delivery-'));
  try {
    const clone = join(folder, 'repository');
    const address = `https://x-access-token:${token}@github.com/${repository}.git`;
    const isCloned = isCommandSuccessful({
      parameters: ['clone', '--depth=1', address, clone],
      program: 'git',
      root: ROOT,
    });
    if (!isCloned) {
      return false;
    }
    mkdirSync(join(clone, DELIVERY_FOLDER), { recursive: true });
    for (const file of files) {
      copyFileSync(join(ROOT, file), join(clone, DELIVERY_FOLDER, basename(file)));
    }
    return pushDelivery(clone, repository);
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
}

function pushDelivery(clone: string, repository: string): boolean {
  runCommand({ parameters: ['add', DELIVERY_FOLDER], program: 'git', root: clone });
  if (
    isCommandSuccessful({
      parameters: ['diff', '--cached', '--quiet'],
      program: 'git',
      root: clone,
    })
  ) {
    process.stdout.write(`${repository} already has these files\n`);
    return true;
  }
  const message = `feat: deliver the files of ${BRANCH ?? 'main'}`;
  runCommand({ parameters: ['commit', '--message', message], program: 'git', root: clone });
  return isCommandSuccessful({
    parameters: ['push', 'origin', 'HEAD'],
    program: 'git',
    root: clone,
  });
}

function sharedFileNames(files: ReadonlyArray<string>): ReadonlyArray<string> {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const file of files) {
    const name = basename(file);
    if (seen.has(name)) {
      shared.add(name);
    }
    seen.add(name);
  }
  return [...shared];
}

const { delivery } = configurationAt(ROOT);
if (delivery == null) {
  process.stdout.write('toolkit.config.json sets no delivery\n');
} else if (TOOLKIT_TOKEN == null || TOOLKIT_TOKEN.length === 0) {
  process.exitCode = reportProblems([
    `toolkit deliver needs TOOLKIT_TOKEN, a token that writes to ${delivery.repository}`,
  ]);
} else {
  deliver(delivery, TOOLKIT_TOKEN);
}
