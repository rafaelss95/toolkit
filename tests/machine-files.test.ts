import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { DownloadError } from '#source/errors/download-error';
import { hasMachineFiles, openMachineFiles, recordMachineFiles } from '#source/machine-files';
import { callsOf, useFakePrograms } from '#tests/fake-programs';
import { writeTree } from '#tests/temporary-files';

const CLOCK_TICK_IN_SECONDS = '0.02';
const MISSING_STATUS_NUMBER = 404;

function failedInstall(): void {
  throw new DownloadError('grapes', MISSING_STATUS_NUMBER);
}

test('what an install changes comes back on a machine that never ran it', () => {
  const root = writeTree({ 'etc/grapes': 'green', 'home/notes': 'one', 'usr/share/plums': 'old' });
  const folder = join(root, 'home/files');
  useFakePrograms(root, { sudo: ['exec "$@"'] });
  expect(hasMachineFiles(folder)).toBe(false);
  recordMachineFiles({ folder, root }, () => {
    execFileSync('sleep', [CLOCK_TICK_IN_SECONDS]);
    writeFileSync(join(root, 'etc/grapes'), 'red');
    writeFileSync(join(root, 'usr/pears'), 'new');
    writeFileSync(join(root, 'home/notes'), 'two');
  });
  expect(hasMachineFiles(folder)).toBe(true);
  writeFileSync(join(root, 'etc/grapes'), 'green');
  writeFileSync(join(root, 'home/notes'), 'one');
  writeFileSync(join(root, 'usr/share/plums'), 'mine');
  rmSync(join(root, 'usr/pears'));
  openMachineFiles({ folder, root });
  const texts = ['etc/grapes', 'home/notes', 'usr/pears', 'usr/share/plums'].map((path) =>
    readFileSync(join(root, path), 'utf8'),
  );
  expect(texts).toEqual(['red', 'one', 'new', 'mine']);
  expect(callsOf(root)).toContain('sudo tar --extract');
});

test('an install that fails leaves nothing to bring back', () => {
  const root = writeTree({ 'etc/grapes': 'green' });
  const folder = join(root, 'files');
  expect(() => {
    recordMachineFiles({ folder, root }, failedInstall);
  }).toThrow(DownloadError);
  expect(existsSync(folder)).toBe(true);
  expect(hasMachineFiles(folder)).toBe(false);
});
