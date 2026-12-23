import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { hasSameLook, isNearlyEqual, isPictureFile } from '#source/generated-looks';
import { useFakePrograms } from '#tests/fake-programs';
import { startRepository } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

const baseLevelNumber = 100;
const channelCount = 3;
const clearShiftNumber = 60;
const comparedFrameCount = 2;
const framePixelCount = 1000;
const smallShiftNumber = 25;

function frames(frameCount: number, level: number): Uint8Array {
  return new Uint8Array(frameCount * framePixelCount * channelCount).fill(level);
}

test('pictures that differ only in antialiasing look the same', () => {
  const base = frames(comparedFrameCount, baseLevelNumber);
  expect(
    isNearlyEqual(
      base,
      frames(comparedFrameCount, baseLevelNumber + smallShiftNumber),
      framePixelCount,
    ),
  ).toBe(true);
  const onePixelChanged = frames(comparedFrameCount, baseLevelNumber);
  onePixelChanged[0] = baseLevelNumber + clearShiftNumber;
  expect(isNearlyEqual(base, onePixelChanged, framePixelCount)).toBe(true);
});

test('a visible change in one frame makes the pictures different', () => {
  const base = frames(comparedFrameCount, baseLevelNumber);
  const secondFrameChanged = frames(comparedFrameCount, baseLevelNumber);
  secondFrameChanged.fill(baseLevelNumber + clearShiftNumber, framePixelCount * channelCount);
  expect(isNearlyEqual(base, secondFrameChanged, framePixelCount)).toBe(false);
  expect(isNearlyEqual(base, frames(1, baseLevelNumber), framePixelCount)).toBe(false);
});

test('only images and videos are compared by look', () => {
  expect(isPictureFile('public/videos/harvest.mp4')).toBe(true);
  expect(isPictureFile('src/assets/samples/cover.webp')).toBe(true);
  expect(isPictureFile('docs/prices.json')).toBe(false);
});

test('a picture made again keeps its look when only its bytes change', () => {
  const root = writeTree({ 'art/grapes.png': 'grapes' });
  startRepository(root);
  useFakePrograms(root, {
    ffmpeg: ['input="$4"', 'for output in "$@"; do :; done', 'tr -d x < "$input" > "$output"'],
  });
  writeFileSync(join(root, 'art/grapes.png'), 'grapesx');
  expect(hasSameLook(root, 'art/grapes.png')).toBe(true);
  writeFileSync(join(root, 'art/grapes.png'), 'a whole bunch of grapes');
  expect(hasSameLook(root, 'art/grapes.png')).toBe(false);
  writeFileSync(join(root, 'art/pears.png'), 'pears');
  expect(hasSameLook(root, 'art/pears.png')).toBe(false);
  useFakePrograms(root, { ffmpeg: ['exit 1'] });
  expect(hasSameLook(root, 'art/grapes.png')).toBe(false);
});
