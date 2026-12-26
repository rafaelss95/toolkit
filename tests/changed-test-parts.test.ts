import { expect, test } from 'vitest';
import { changedTestParts } from '#source/changed-test-parts';

test('a project gets one more part when its changed tests are too many for one', () => {
  const parts = changedTestParts([
    { browserName: 'chromium', name: 'desktop', testCount: 361 },
    { browserName: 'webkit', name: 'iphone', testCount: 150 },
    { browserName: 'chromium', name: 'tablet', testCount: 0 },
  ]);
  expect(parts).toStrictEqual([
    { project: 'desktop', shard: '1/2' },
    { project: 'desktop', shard: '2/2' },
    { project: 'iphone', shard: '1/1' },
  ]);
});

test('a part of WebKit has fewer tests, because it is slower', () => {
  const parts = changedTestParts([
    { browserName: 'chromium', name: 'desktop', testCount: 151 },
    { browserName: 'webkit', name: 'iphone', testCount: 151 },
  ]);
  expect(parts).toStrictEqual([
    { project: 'desktop', shard: '1/1' },
    { project: 'iphone', shard: '1/2' },
    { project: 'iphone', shard: '2/2' },
  ]);
});
