import { expect, test } from 'vitest';
import { isRingCut, sideReach } from '#source/pages/ring-reach';

const OUTLINE_IN_PIXELS = 2;
const box = { bottom: 60, left: 10, right: 110, top: 40 };
const clip = {
  bottom: 100,
  isClippedAcross: true,
  isClippedDown: true,
  left: 0,
  right: 200,
  top: 0,
};
const ring = { box, clipBoxes: [clip], outlineReach: 4, restingShadow: 'none', shadow: 'none' };

test('a ring reaches as far as its outline or its shadow, side by side', () => {
  expect(sideReach(OUTLINE_IN_PIXELS, [])).toStrictEqual({
    bottom: 1.5,
    left: 1.5,
    right: 1.5,
    top: 1.5,
  });
  expect(sideReach(0, ['rgb(255, 0, 0) 0px 0px 0px 3px'])).toStrictEqual({
    bottom: 2.5,
    left: 2.5,
    right: 2.5,
    top: 2.5,
  });
  expect(sideReach(0, ['rgb(0, 0, 0) 4px 2px 0px 1px'])).toStrictEqual({
    bottom: 2.5,
    left: -0.5,
    right: 4.5,
    top: -0.5,
  });
  expect(
    sideReach(0, ['rgb(0, 0, 0) 0px 0px 2px -3px', 'red 0px 0px 0px 9px inset']),
  ).toStrictEqual({ bottom: -0.5, left: -0.5, right: -0.5, top: -0.5 });
});

test('a box with hidden overflow cuts a ring that reaches past its side', () => {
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
  expect(isRingCut({ ...ring, clipBoxes: [{ ...clip, right: 100 }], outlineReach: 0 })).toBe(false);
});

test('only the layers that the focus adds count as the ring', () => {
  const restingShadow = 'rgba(0, 0, 0, 0.2) 0px 20px 30px 0px';
  const shadow = `${restingShadow}, rgb(0, 0, 255) 0px 0px 0px 2px`;
  expect(isRingCut({ ...ring, outlineReach: 0, restingShadow, shadow })).toBe(false);
  expect(isRingCut({ ...ring, outlineReach: 0, shadow })).toBe(true);
});
