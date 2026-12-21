import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { decryptedFile, encryptedFile, gitCryptKey, isEncryptedFile } from '#source/git-crypt';

const KEY_VERSION_INDEX = 12;
const TRUNCATED_KEY_LENGTH = 40;
const fixtureFolder = join(import.meta.dirname, 'fixtures', 'git-crypt');
const key = gitCryptKey(readFileSync(join(fixtureFolder, 'test.key')));
const encrypted = readFileSync(join(fixtureFolder, 'grapes.encrypted'));

test('opens a file that git-crypt encrypted', () => {
  expect(decryptedFile(encrypted, key).toString()).toBe('Grapes picked this morning\n');
});

test('encrypts a file the way git-crypt does', () => {
  expect(encryptedFile(Buffer.from('Grapes picked this morning\n'), key)).toEqual(encrypted);
});

test('tells an encrypted file from a plain one', () => {
  expect(isEncryptedFile(encrypted)).toBe(true);
  expect(isEncryptedFile(Buffer.from('Grapes'))).toBe(false);
});

test('refuses a plain file and a file of another key', () => {
  expect(() => decryptedFile(Buffer.from('Grapes'), key)).toThrow('git-crypt header');
  const otherKey = { aesKey: key.aesKey, hmacKey: Buffer.alloc(key.hmacKey.length) };
  expect(() => decryptedFile(encrypted, otherKey)).toThrow('does not open');
});

test('refuses a key file of another format', () => {
  expect(() => gitCryptKey(Buffer.from('pears'))).toThrow('key header');
  const otherVersion = Buffer.from(readFileSync(join(fixtureFolder, 'test.key')));
  otherVersion.writeUInt32BE(1, KEY_VERSION_INDEX);
  expect(() => gitCryptKey(otherVersion)).toThrow('format 2');
  const truncated = readFileSync(join(fixtureFolder, 'test.key')).subarray(0, TRUNCATED_KEY_LENGTH);
  expect(() => gitCryptKey(truncated)).toThrow('no AES key');
});
