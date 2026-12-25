import { expect, test } from 'vitest';
import { updateDescription } from '#source/toolkit-update';

test('the description lists the changes with links to the pull requests of the toolkit', () => {
  const description = updateDescription({
    commit: 'bbbbbbb2',
    previousCommit: 'aaaaaaa1',
    subjects: ['fix: keep issue #7 closed (#53)', 'feat: start'],
  });
  expect(description).toContain('from `aaaaaaa` to `bbbbbbb`');
  expect(description).toContain(
    ['- fix: keep issue #7 closed (rafaelss95/toolkit#53)', '- feat: start', ''].join('\n'),
  );
});
