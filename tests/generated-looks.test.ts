import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { hasSameLook, isNearlyEqual, isPictureFile } from '#source/generated-looks';
import { useFakePrograms } from '#tests/fake-programs';
import { startRepository } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

const BASE_LEVEL_NUMBER = 100;
const CHANNEL_COUNT = 3;
const CLEAR_SHIFT_NUMBER = 60;
const FRAME_COUNT = 2;
const FRAME_PIXEL_COUNT = 1000;
const SMALL_SHIFT_NUMBER = 25;

function frames(frameCount: number, level: number): Uint8Array {
  return new Uint8Array(frameCount * FRAME_PIXEL_COUNT * CHANNEL_COUNT).fill(level);
}

test('pictures that differ only in antialiasing look the same', () => {
  const base = frames(FRAME_COUNT, BASE_LEVEL_NUMBER);
  expect(
    isNearlyEqual(
      base,
      frames(FRAME_COUNT, BASE_LEVEL_NUMBER + SMALL_SHIFT_NUMBER),
      FRAME_PIXEL_COUNT,
    ),
  ).toBe(true);
  const onePixelChanged = frames(FRAME_COUNT, BASE_LEVEL_NUMBER);
  onePixelChanged[0] = BASE_LEVEL_NUMBER + CLEAR_SHIFT_NUMBER;
  expect(isNearlyEqual(base, onePixelChanged, FRAME_PIXEL_COUNT)).toBe(true);
});

test('a visible change in one frame makes the pictures different', () => {
  const base = frames(FRAME_COUNT, BASE_LEVEL_NUMBER);
  const secondFrameChanged = frames(FRAME_COUNT, BASE_LEVEL_NUMBER);
  secondFrameChanged.fill(
    BASE_LEVEL_NUMBER + CLEAR_SHIFT_NUMBER,
    FRAME_PIXEL_COUNT * CHANNEL_COUNT,
  );
  expect(isNearlyEqual(base, secondFrameChanged, FRAME_PIXEL_COUNT)).toBe(false);
  expect(isNearlyEqual(base, frames(1, BASE_LEVEL_NUMBER), FRAME_PIXEL_COUNT)).toBe(false);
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
