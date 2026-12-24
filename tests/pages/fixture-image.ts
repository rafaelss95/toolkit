import { crc32, deflateSync } from 'node:zlib';

const BIT_DEPTH_NUMBER = 8;
const ALPHA_COLOR_LENGTH_IN_CHARACTERS = 8;
const FILTER_BYTE_COUNT = 1;
const INTEGER_BYTE_COUNT = 4;
const SIGNATURE_BYTES = '89504e470d0a1a0a';
const TRUE_COLOR_NUMBER = 2;
const TRUE_COLOR_WITH_ALPHA_NUMBER = 6;

export function solidImage({ colorBytes, heightInPixels, widthInPixels }: SolidImage): Buffer {
  const line = Buffer.concat([
    Buffer.alloc(FILTER_BYTE_COUNT),
    Buffer.from(colorBytes.repeat(widthInPixels), 'hex'),
  ]);
  const hasAlpha = colorBytes.length === ALPHA_COLOR_LENGTH_IN_CHARACTERS;
  const colorType = hasAlpha ? TRUE_COLOR_WITH_ALPHA_NUMBER : TRUE_COLOR_NUMBER;
  const header = [
    integerBytes(widthInPixels),
    integerBytes(heightInPixels),
    Buffer.from([BIT_DEPTH_NUMBER, colorType, 0, 0, 0]),
  ];
  const pixels = Buffer.concat(Array.from({ length: heightInPixels }, () => line));
  return Buffer.concat([
    Buffer.from(SIGNATURE_BYTES, 'hex'),
    chunk('IHDR', Buffer.concat(header)),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(name: string, content: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(name), content]);
  return Buffer.concat([integerBytes(content.length), body, integerBytes(crc32(body))]);
}

function integerBytes(value: number): Buffer {
  const bytes = Buffer.alloc(INTEGER_BYTE_COUNT);
  bytes.writeUInt32BE(value);
  return bytes;
}

export type SolidImage = { colorBytes: string; heightInPixels: number; widthInPixels: number };
