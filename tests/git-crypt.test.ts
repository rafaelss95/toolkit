import { expect, test } from 'vitest';
import { IncompleteKeyError } from '#source/errors/incomplete-key-error';
import { KeyFormatError } from '#source/errors/key-format-error';
import { KeyHeaderError } from '#source/errors/key-header-error';
import { PlainFileError } from '#source/errors/plain-file-error';
import { WrongKeyError } from '#source/errors/wrong-key-error';
import { decryptedFile, encryptedFile, gitCryptKey, isEncryptedFile } from '#source/git-crypt';
import { encrypted, keyFile, SECRET_TEXT } from '#tests/secret-tree';

const KEY_VERSION_INDEX = 12;
const TRUNCATED_KEY_LENGTH = 40;
const key = gitCryptKey(keyFile);

test('opens a file that git-crypt encrypted', () => {
  expect(decryptedFile(encrypted, key).toString()).toBe(SECRET_TEXT);
});

test('encrypts a file the way git-crypt does', () => {
  expect(encryptedFile(Buffer.from(SECRET_TEXT), key).equals(encrypted)).toBe(true);
});

test('tells an encrypted file from a plain one', () => {
  expect(isEncryptedFile(encrypted)).toBe(true);
  expect(isEncryptedFile(Buffer.from('Grapes'))).toBe(false);
});

test('refuses a plain file and a file of another key', () => {
  expect(() => decryptedFile(Buffer.from('Grapes'), key)).toThrow(PlainFileError);
  const otherKey = { aesKey: key.aesKey, hmacKey: Buffer.alloc(key.hmacKey.length) };
  expect(() => decryptedFile(encrypted, otherKey)).toThrow(WrongKeyError);
});

test('refuses a key file of another format', () => {
  expect(() => gitCryptKey(Buffer.from('pears'))).toThrow(KeyHeaderError);
  const otherVersion = Buffer.from(keyFile);
  otherVersion.writeUInt32BE(1, KEY_VERSION_INDEX);
  expect(() => gitCryptKey(otherVersion)).toThrow(KeyFormatError);
  expect(() => gitCryptKey(keyFile.subarray(0, TRUNCATED_KEY_LENGTH))).toThrow(IncompleteKeyError);
});
