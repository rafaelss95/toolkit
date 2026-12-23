import { crc32, deflateSync } from 'node:zlib';

const bitDepthNumber = 8;
const filterByteCount = 1;
const integerByteCount = 4;
const signatureBytes = '89504e470d0a1a0a';
const trueColorNumber = 2;

export function solidImage({ colorBytes, heightInPixels, widthInPixels }: SolidImage): Buffer {
  const line = Buffer.concat([
    Buffer.alloc(filterByteCount),
    Buffer.from(colorBytes.repeat(widthInPixels), 'hex'),
  ]);
  const header = [
    integerBytes(widthInPixels),
    integerBytes(heightInPixels),
    Buffer.from([bitDepthNumber, trueColorNumber, 0, 0, 0]),
  ];
  const pixels = Buffer.concat(Array.from({ length: heightInPixels }, () => line));
  return Buffer.concat([
    Buffer.from(signatureBytes, 'hex'),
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
  const bytes = Buffer.alloc(integerByteCount);
  bytes.writeUInt32BE(value);
  return bytes;
}

export type SolidImage = { colorBytes: string; heightInPixels: number; widthInPixels: number };
