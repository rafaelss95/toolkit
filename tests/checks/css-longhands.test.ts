import { expect, test } from 'vitest';
import { propertiesConflict } from '#source/checks/css-longhands';

test('a shorthand conflicts with each property it sets', () => {
  const pairs = [
    ['animation', 'animation-range-end'],
    ['background', 'background-image'],
    ['border', 'border-inline-start-color'],
    ['border-bottom', 'border-color'],
    ['border-end-end-radius', 'border-top-left-radius'],
    ['font', 'line-height'],
    ['grid-area', 'grid-row-end'],
    ['inset-inline', 'left'],
    ['margin-inline', 'margin-right'],
    ['place-items', 'align-items'],
    ['transition', 'transition-duration'],
  ] as const;
  for (const [one, other] of pairs) {
    expect([one, other, propertiesConflict(one, other)]).toStrictEqual([one, other, true]);
    expect(propertiesConflict(other, one)).toBe(true);
  }
});

test('a logical side can be any side, since the writing mode decides', () => {
  expect(propertiesConflict('margin-inline', 'margin-top')).toBe(true);
  expect(propertiesConflict('contain-intrinsic-block-size', 'contain-intrinsic-width')).toBe(true);
  expect(propertiesConflict('block-size', 'width')).toBe(true);
});

test('properties that set different things do not conflict', () => {
  const pairs = [
    ['border', 'border-radius'],
    ['border-bottom', 'border-top'],
    ['color', 'color-scheme'],
    ['flex', 'flex-direction'],
    ['outline', 'outline-offset'],
    ['--color', 'color'],
  ] as const;
  expect(pairs.filter(([one, other]) => propertiesConflict(one, other))).toStrictEqual([]);
});

test('a vendor prefix does not hide a conflict, and all conflicts with everything', () => {
  expect(propertiesConflict('-webkit-background-clip', 'background')).toBe(true);
  expect(propertiesConflict('all', 'color')).toBe(true);
});
