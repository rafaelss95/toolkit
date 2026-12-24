import { existsSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { decryptedFile, gitCryptKey, isEncryptedFile } from '#source/git-crypt';
import { lockPictures, openPictures } from '#source/locked-pictures';
import { keyFile } from '#tests/secret-tree';
import { writeTree } from '#tests/temporary-files';

const ARCHIVE_PATH = 'node_modules/.cache/toolkit/pictures';
const PICTURE_PATH = 'node_modules/.astro/assets/grapes.webp';
const PICTURE_TEXT = 'grapes in the snow';
const key = gitCryptKey(keyFile);

test('the pictures of a build come back in the next one', () => {
  const root = writeTree({
    [PICTURE_PATH]: PICTURE_TEXT,
    'node_modules/.astro/data-store.json': '{}',
    'node_modules/.astro/fonts/snow.woff2': 'snow',
  });
  expect(lockPictures(root, key)).toBe(true);
  rmSync(join(root, 'node_modules/.astro'), { recursive: true });
  expect(openPictures(root, key)).toBe(true);
  expect(readFileSync(join(root, PICTURE_PATH), 'utf8')).toBe(PICTURE_TEXT);
  expect(readFileSync(join(root, 'node_modules/.astro/fonts/snow.woff2'), 'utf8')).toBe('snow');
  expect(existsSync(join(root, 'node_modules/.astro/data-store.json'))).toBe(false);
});

test('the kept file shows neither the pictures nor their names', () => {
  const root = writeTree({ [PICTURE_PATH]: PICTURE_TEXT });
  lockPictures(root, key);
  const archive = readFileSync(join(root, ARCHIVE_PATH));
  expect(isEncryptedFile(archive)).toBe(true);
  expect(archive.toString('latin1')).not.toContain('grapes');
  expect(decryptedFile(archive, key).toString('latin1')).toContain('grapes');
});

test('a build without pictures keeps nothing, and one without a kept file opens nothing', () => {
  const root = writeTree({ 'shop.txt': 'shop' });
  expect(lockPictures(root, key)).toBe(false);
  expect(openPictures(root, key)).toBe(false);
});

test('pictures of another key are left out', () => {
  const root = writeTree({ [PICTURE_PATH]: PICTURE_TEXT });
  lockPictures(root, key);
  renameSync(join(root, 'node_modules/.astro'), join(root, 'earlier'));
  const otherKey = { ...key, hmacKey: Buffer.alloc(key.hmacKey.length) };
  expect(openPictures(root, otherKey)).toBe(false);
  expect(existsSync(join(root, PICTURE_PATH))).toBe(false);
});
