import { expect, test } from 'vitest';
import {
  conflictingBranches,
  isMergeabilityKnown,
  listedPullRequests,
} from '#source/conflicting-branches';

const conflicting = {
  headRefName: 'fix/notice',
  isCrossRepository: false,
  isDraft: false,
  mergeable: 'CONFLICTING',
} as const;

test('only an open branch of this repository that conflicts is updated', () => {
  expect(
    conflictingBranches([
      conflicting,
      { ...conflicting, headRefName: 'draft', isDraft: true },
      { ...conflicting, headRefName: 'fork', isCrossRepository: true },
      { ...conflicting, headRefName: 'clean', mergeable: 'MERGEABLE' },
    ]),
  ).toStrictEqual(['fix/notice']);
});

test('a branch may still be waiting for GitHub to compare it with main', () => {
  expect(isMergeabilityKnown([conflicting])).toBe(true);
  expect(isMergeabilityKnown([conflicting, { ...conflicting, mergeable: 'UNKNOWN' }])).toBe(false);
});

test('the answer of GitHub is read item by item', () => {
  expect(
    listedPullRequests([conflicting, { title: 'a list without a branch' }, null]),
  ).toStrictEqual([conflicting]);
  expect(listedPullRequests({ message: 'Not Found' })).toStrictEqual([]);
});
