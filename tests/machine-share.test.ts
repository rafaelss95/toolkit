import { expect, test } from 'vitest';
import { machineShare, shareOf } from '#source/machine-share';

const fruits = ['apple', 'banana', 'cherry', 'grape', 'orange'] as const;

test('the shares of every machine together hold each item once', () => {
  const count = 3;
  const shares = Array.from({ length: count }, (_item, index) => shareOf(fruits, { count, index }));
  expect(shares).toStrictEqual([['apple', 'grape'], ['banana', 'orange'], ['cherry']]);
});

test('a shard names the share that the machine takes', () => {
  expect(machineShare('2/3')).toStrictEqual({ count: 3, index: 1 });
});

test('one machine alone takes every item', () => {
  expect(machineShare('1/1')).toStrictEqual({ count: 1, index: 0 });
  expect(shareOf(fruits, { count: 1, index: 0 })).toStrictEqual(fruits);
});

test.each(['', '0/2', '1', '1/0', '2/1', 'one/2'])('"%s" is not a share', (shard) => {
  expect(machineShare(shard)).toBeNull();
});
