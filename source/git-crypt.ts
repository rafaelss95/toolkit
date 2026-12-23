import { createCipheriv, createDecipheriv, createHmac } from 'node:crypto';
import { IncompleteKeyError } from '#source/errors/incomplete-key-error';
import { KeyFormatError } from '#source/errors/key-format-error';
import { KeyHeaderError } from '#source/errors/key-header-error';
import { PlainFileError } from '#source/errors/plain-file-error';
import { WrongKeyError } from '#source/errors/wrong-key-error';

const aesKeyField = 3;
const aesKeyLength = 32;
const blockCounterLength = 4;
const endField = 0;
const fieldHeaderLength = 8;
const fileHeader = Buffer.from('\0GITCRYPT\0', 'latin1');
const hmacKeyField = 5;
const hmacKeyLength = 64;
const keyFileHeader = Buffer.from('\0GITCRYPTKEY', 'latin1');
const keyFormatVersion = 2;
const nonceLength = 12;
const wordLength = 4;

export function decryptedFile(file: Buffer, key: GitCryptKey): Buffer {
  if (!isEncryptedFile(file)) {
    throw new PlainFileError();
  }
  const nonceEnd = fileHeader.length + nonceLength;
  const nonce = file.subarray(fileHeader.length, nonceEnd);
  const decipher = createDecipheriv('aes-256-ctr', key.aesKey, counterStart(nonce));
  const plain = Buffer.concat([decipher.update(file.subarray(nonceEnd)), decipher.final()]);
  if (!nonceOf(plain, key).equals(nonce)) {
    throw new WrongKeyError();
  }
  return plain;
}

export function encryptedFile(plain: Buffer, key: GitCryptKey): Buffer {
  const nonce = nonceOf(plain, key);
  const cipher = createCipheriv('aes-256-ctr', key.aesKey, counterStart(nonce));
  return Buffer.concat([fileHeader, nonce, cipher.update(plain), cipher.final()]);
}

export function gitCryptKey(keyFile: Buffer): GitCryptKey {
  if (!keyFile.subarray(0, keyFileHeader.length).equals(keyFileHeader)) {
    throw new KeyHeaderError();
  }
  let offset = keyFileHeader.length;
  if (keyFile.readUInt32BE(offset) !== keyFormatVersion) {
    throw new KeyFormatError(keyFormatVersion);
  }
  offset = skippedFields(keyFile, offset + wordLength);
  const fields = new Map<number, Buffer>();
  while (offset < keyFile.length) {
    const fieldId = keyFile.readUInt32BE(offset);
    if (fieldId === endField) {
      break;
    }
    const length = keyFile.readUInt32BE(offset + wordLength);
    const valueStart = offset + fieldHeaderLength;
    fields.set(fieldId, keyFile.subarray(valueStart, valueStart + length));
    offset = valueStart + length;
  }
  const aesKey = fields.get(aesKeyField);
  const hmacKey = fields.get(hmacKeyField);
  if (aesKey?.length !== aesKeyLength || hmacKey?.length !== hmacKeyLength) {
    throw new IncompleteKeyError();
  }
  return { aesKey, hmacKey };
}

export function isEncryptedFile(file: Buffer): boolean {
  return file.subarray(0, fileHeader.length).equals(fileHeader);
}

function counterStart(nonce: Buffer): Buffer {
  return Buffer.concat([nonce, Buffer.alloc(blockCounterLength)]);
}

function nonceOf(plain: Buffer, key: GitCryptKey): Buffer {
  return createHmac('sha1', key.hmacKey).update(plain).digest().subarray(0, nonceLength);
}

function skippedFields(keyFile: Buffer, start: number): number {
  let offset = start;
  while (keyFile.readUInt32BE(offset) !== endField) {
    offset += fieldHeaderLength + keyFile.readUInt32BE(offset + wordLength);
  }
  return offset + wordLength;
}

export type GitCryptKey = { aesKey: Buffer; hmacKey: Buffer };
