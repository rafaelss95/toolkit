import { expect, test } from 'vitest';
import { updateDescription } from '#source/toolkit-update';

test('the description lists the changes with links to the pull requests of the toolkit', () => {
  const description = updateDescription({
    commit: 'bbbbbbb2',
    previousCommit: 'aaaaaaa1',
    subjects: ['fix: keep issue #7 closed (#53)', 'feat: start'],
  });
  expect(description).toBe(
    [
      '## What changed',
      '',
      'Moves the toolkit from `aaaaaaa` to `bbbbbbb`, with [these changes](https://github.com/rafaelss95/toolkit/compare/aaaaaaa1...bbbbbbb2):',
      '',
      '- fix: keep issue #7 closed (rafaelss95/toolkit#53)',
      '- feat: start',
      '',
      '## Screenshots or videos',
      '',
      'No visible change.',
      '',
    ].join('\n'),
  );
});
