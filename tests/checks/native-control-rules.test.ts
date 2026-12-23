import { expect, test } from 'vitest';
import { nativeControlProblems } from '#source/checks/native-control-rules';

const markup = '<button type="button"></button><button></button><input />\n';

test('a page uses the shared button and field', () => {
  expect(nativeControlProblems('/shop', '/shop/src/sections/Offer.astro', markup)).toEqual([
    '/shop/src/sections/Offer.astro writes a <button> of its own, use a component of src/components/',
    '/shop/src/sections/Offer.astro writes a <input> of its own, use a component of src/components/',
  ]);
});

test('a component, a script, and a page with components pass', () => {
  expect(nativeControlProblems('/shop', '/shop/src/components/Button.astro', markup)).toEqual([]);
  expect(nativeControlProblems('/shop', '/shop/src/scripts/menu.ts', markup)).toEqual([]);
  expect(
    nativeControlProblems('/shop', '/shop/src/pages/index.astro', '<Button></Button>\n'),
  ).toEqual([]);
});
