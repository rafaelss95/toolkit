import { createCipheriv, createDecipheriv, createHmac } from 'node:crypto';
import { IncompleteKeyError } from '#source/errors/incomplete-key-error';
import { KeyFormatError } from '#source/errors/key-format-error';
import { KeyHeaderError } from '#source/errors/key-header-error';
import { PlainFileError } from '#source/errors/plain-file-error';
import { WrongKeyError } from '#source/errors/wrong-key-error';

const AES_KEY_FIELD = 3;
const AES_KEY_LENGTH = 32;
const BLOCK_COUNTER_LENGTH = 4;
const CIPHER_NAME = 'aes-256-ctr';
const END_FIELD = 0;
const FIELD_HEADER_LENGTH = 8;
const fileHeader = Buffer.from('\0GITCRYPT\0', 'latin1');
const HMAC_KEY_FIELD = 5;
const HMAC_KEY_LENGTH = 64;
const keyFileHeader = Buffer.from('\0GITCRYPTKEY', 'latin1');
const KEY_FORMAT_VERSION = 2;
const NONCE_LENGTH = 12;
const WORD_LENGTH = 4;

export function decryptedFile(file: Buffer, key: GitCryptKey): Buffer {
  if (!isEncryptedFile(file)) {
    throw new PlainFileError();
  }
  const nonceEnd = fileHeader.length + NONCE_LENGTH;
  const nonce = file.subarray(fileHeader.length, nonceEnd);
  const decipher = createDecipheriv(CIPHER_NAME, key.aesKey, counterStart(nonce));
  const plain = Buffer.concat([decipher.update(file.subarray(nonceEnd)), decipher.final()]);
  if (!nonceOf(plain, key).equals(nonce)) {
    throw new WrongKeyError();
  }
  return plain;
}

export function encryptedFile(plain: Buffer, key: GitCryptKey): Buffer {
  const nonce = nonceOf(plain, key);
  const cipher = createCipheriv(CIPHER_NAME, key.aesKey, counterStart(nonce));
  return Buffer.concat([fileHeader, nonce, cipher.update(plain), cipher.final()]);
}

export function gitCryptKey(keyFile: Buffer): GitCryptKey {
  if (!isKeyFile(keyFile)) {
    throw new KeyHeaderError();
  }
  let offset = keyFileHeader.length;
  if (keyFile.readUInt32BE(offset) !== KEY_FORMAT_VERSION) {
    throw new KeyFormatError(KEY_FORMAT_VERSION);
  }
  offset = skippedFields(keyFile, offset + WORD_LENGTH);
  const fields = new Map<number, Buffer>();
  while (offset < keyFile.length) {
    const fieldId = keyFile.readUInt32BE(offset);
    if (fieldId === END_FIELD) {
      break;
    }
    const length = keyFile.readUInt32BE(offset + WORD_LENGTH);
    const valueStart = offset + FIELD_HEADER_LENGTH;
    fields.set(fieldId, keyFile.subarray(valueStart, valueStart + length));
    offset = valueStart + length;
  }
  const aesKey = fields.get(AES_KEY_FIELD);
  const hmacKey = fields.get(HMAC_KEY_FIELD);
  if (aesKey?.length !== AES_KEY_LENGTH || hmacKey?.length !== HMAC_KEY_LENGTH) {
    throw new IncompleteKeyError();
  }
  return { aesKey, hmacKey };
}

export function isEncryptedFile(file: Buffer): boolean {
  return file.subarray(0, fileHeader.length).equals(fileHeader);
}

export function isKeyFile(file: Buffer): boolean {
  return file.subarray(0, keyFileHeader.length).equals(keyFileHeader);
}

function counterStart(nonce: Buffer): Buffer {
  return Buffer.concat([nonce, Buffer.alloc(BLOCK_COUNTER_LENGTH)]);
}

function nonceOf(plain: Buffer, key: GitCryptKey): Buffer {
  return createHmac('sha1', key.hmacKey).update(plain).digest().subarray(0, NONCE_LENGTH);
}

function skippedFields(keyFile: Buffer, start: number): number {
  let offset = start;
  while (keyFile.readUInt32BE(offset) !== END_FIELD) {
    offset += FIELD_HEADER_LENGTH + keyFile.readUInt32BE(offset + WORD_LENGTH);
  }
  return offset + WORD_LENGTH;
}

export type GitCryptKey = { aesKey: Buffer; hmacKey: Buffer };
