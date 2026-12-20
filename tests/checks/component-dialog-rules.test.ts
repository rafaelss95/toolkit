import { expect, test } from 'vitest';
import { componentDialogProblems } from '#source/checks/component-dialog-rules';

test('each dialog has a component of its own', () => {
  const pair = '<dialog></dialog>\n<ConfirmDialog />\n';
  expect(componentDialogProblems('Archive.astro', pair)).toEqual([
    'Archive.astro holds 2 dialogs, give each one a component of its own',
  ]);
  expect(componentDialogProblems('archive.ts', pair)).toEqual([]);
  expect(
    componentDialogProblems('Archive.astro', '<Dialog size={DialogSize.SMALL}></Dialog>\n'),
  ).toEqual([]);
});
