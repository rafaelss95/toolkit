import { expect, test } from 'vitest';
import { causeOf, hiddenContrast } from '#source/pages/text-blinks';

const link = { color: 'black', isOpaque: false, name: 'p', properties: [] } as const;
const ratios = { faint: 2, hidden: 1.2, high: 12, readable: 4 } as const;

test('a contrast counts only when a text reads well before and after', () => {
  const { faint, hidden, high, readable } = ratios;
  expect(hiddenContrast([high, hidden, high])).toBe(hidden);
  expect(hiddenContrast([high, readable, high])).toBeNull();
  expect(hiddenContrast([faint, hidden, high])).toBeNull();
  expect(hiddenContrast([high, null, high])).toBeNull();
});

test('the cause is the closest element that gives the color or the surface', () => {
  const properties = ['background-color', 'color'] as const;
  expect(causeOf([link, { ...link, isOpaque: true, name: '.shop', properties }])).toBe(
    '.shop (background-color, color)',
  );
  expect(
    causeOf([
      { ...link, properties: ['color'] },
      { ...link, isOpaque: true, name: '.card', properties: ['background-color'] },
      { ...link, isOpaque: true, name: '.shop', properties },
    ]),
  ).toBe('p (color) and .card (background-color)');
  expect(
    causeOf([link, { ...link, color: 'red', isOpaque: true, name: '.shop', properties }]),
  ).toBe('.shop (background-color)');
});
