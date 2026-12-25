import { expect, test } from 'vitest';
import { cacheKeys, sortedWords } from '#source/machine-packages';

const machine = { imageVersion: '20260101.1', installedList: 'Package: grapes\n' };
const wanted = { browserVersion: '1.0.0', browsers: ['chromium'], packages: ['ffmpeg'] };

test('the words of an input come once each and in order', () => {
  expect(sortedWords(' webkit chromium\n webkit ')).toStrictEqual(['chromium', 'webkit']);
  expect(sortedWords('')).toStrictEqual([]);
});

test('another machine starts from the packages of the last one, never from its files', () => {
  const keys = cacheKeys(machine, wanted);
  const nextKeys = cacheKeys({ ...machine, imageVersion: '20260108.1' }, wanted);
  expect(nextKeys.packages.startsWith(keys.prefix)).toBe(true);
  expect(nextKeys.files).not.toBe(keys.files);
  expect(cacheKeys({ ...machine, installedList: '' }, wanted).files).not.toBe(keys.files);
});

test('another list of packages shares nothing', () => {
  const { prefix } = cacheKeys(machine, wanted);
  for (const change of [{ browserVersion: '2.0.0' }, { browsers: [] }, { packages: [] }]) {
    expect(cacheKeys(machine, { ...wanted, ...change }).prefix).not.toBe(prefix);
  }
});
