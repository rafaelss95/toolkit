import { expect, test } from 'vitest';
import { contrastRatio, weakLetterShare } from '#source/pages/contrast-ratio';

const ALMOST_READABLE_RATIO = 4.48;
const FRACTION_DIGIT_COUNT = 2;
const GRAY_CHANNEL = 119;
const LIGHTEST_CHANNEL = 255;
const MAXIMUM_RATIO = 21;
const QUARTER_RATIO = 0.25;
const REQUIRED_RATIO = 4.5;
const black = [0, 0, 0] as const;
const gray = [GRAY_CHANNEL, GRAY_CHANNEL, GRAY_CHANNEL] as const;
const white = [LIGHTEST_CHANNEL, LIGHTEST_CHANNEL, LIGHTEST_CHANNEL] as const;

test('the ratio goes from 1 to 21 and does not depend on the order', () => {
  expect(contrastRatio(white, white)).toBe(1);
  expect(contrastRatio(black, white)).toBeCloseTo(MAXIMUM_RATIO);
  expect(contrastRatio(white, black)).toBeCloseTo(MAXIMUM_RATIO);
  expect(contrastRatio(gray, white)).toBeCloseTo(ALMOST_READABLE_RATIO, FRACTION_DIGIT_COUNT);
});

test('the share counts the pixels behind the letters that are too close to the ink', () => {
  const backgrounds = [
    { channels: black, pixelCount: 3 },
    { channels: white, pixelCount: 1 },
  ];
  const ink = { alpha: 1, channels: white };
  expect(weakLetterShare(backgrounds, ink, REQUIRED_RATIO)).toBe(QUARTER_RATIO);
  expect(weakLetterShare(backgrounds, { ...ink, alpha: 0.1 }, REQUIRED_RATIO)).toBe(1);
  expect(weakLetterShare([], ink, REQUIRED_RATIO)).toBe(0);
});
