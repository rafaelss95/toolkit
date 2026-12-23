import { expect, test } from 'vitest';
import { contrastRatio, weakLetterShare } from '#source/pages/contrast-ratio';

const almostReadableRatio = 4.48;
const fractionDigitCount = 2;
const grayChannel = 119;
const lightestChannel = 255;
const maximumRatio = 21;
const quarterRatio = 0.25;
const requiredRatio = 4.5;
const black = [0, 0, 0] as const;
const gray = [grayChannel, grayChannel, grayChannel] as const;
const white = [lightestChannel, lightestChannel, lightestChannel] as const;

test('the ratio goes from 1 to 21 and does not depend on the order', () => {
  expect(contrastRatio(white, white)).toBe(1);
  expect(contrastRatio(black, white)).toBeCloseTo(maximumRatio);
  expect(contrastRatio(white, black)).toBeCloseTo(maximumRatio);
  expect(contrastRatio(gray, white)).toBeCloseTo(almostReadableRatio, fractionDigitCount);
});

test('the share counts the pixels behind the letters that are too close to the ink', () => {
  const backgrounds = [
    { channels: black, pixelCount: 3 },
    { channels: white, pixelCount: 1 },
  ];
  const ink = { alpha: 1, channels: white };
  expect(weakLetterShare(backgrounds, ink, requiredRatio)).toBe(quarterRatio);
  expect(weakLetterShare(backgrounds, { ...ink, alpha: 0.1 }, requiredRatio)).toBe(1);
  expect(weakLetterShare([], ink, requiredRatio)).toBe(0);
});
