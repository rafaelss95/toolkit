import { expect, test } from 'vitest';
import { isRingCut, shadowReach } from '#source/pages/ring-reach';

const SPREAD_IN_PIXELS = 3;
const WIDEST_REACH_IN_PIXELS = 6;
const box = { bottom: 60, left: 10, right: 110, top: 40 };
const clip = {
  bottom: 100,
  isClippedAcross: true,
  isClippedDown: true,
  left: 0,
  right: 200,
  top: 0,
};

test('a ring reaches as far as its outline or its widest shadow', () => {
  expect(shadowReach('none')).toBe(0);
  expect(shadowReach('rgb(255, 0, 0) 0px 0px 0px 3px')).toBe(SPREAD_IN_PIXELS);
  expect(shadowReach('rgba(0, 0, 0, 0.2) 0px 2px 4px 0px, rgb(0, 0, 255) 0px 0px 0px 2px')).toBe(
    WIDEST_REACH_IN_PIXELS,
  );
  expect(shadowReach('rgb(0, 0, 0) 0px 0px 0px 9px inset')).toBe(0);
});

test('a box with hidden overflow cuts a ring that reaches past its side', () => {
  const ring = { box, clipBoxes: [clip], outlineReach: 4, shadow: 'none' };
  expect(isRingCut(ring)).toBe(false);
  expect(isRingCut({ ...ring, outlineReach: 12 })).toBe(true);
  expect(isRingCut({ ...ring, outlineReach: 0, shadow: 'red 0px 0px 0px 12px' })).toBe(true);
  expect(isRingCut({ ...ring, clipBoxes: [{ ...clip, bottom: 62 }] })).toBe(true);
  expect(isRingCut({ ...ring, clipBoxes: [{ ...clip, bottom: 62, isClippedDown: false }] })).toBe(
    false,
  );
  expect(isRingCut({ ...ring, clipBoxes: [{ ...clip, isClippedAcross: false, left: 8 }] })).toBe(
    false,
  );
  expect(isRingCut({ ...ring, clipBoxes: [], outlineReach: 30 })).toBe(false);
});
