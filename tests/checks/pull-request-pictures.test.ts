import { expect, test } from 'vitest';
import { pullRequestPictureProblems } from '#source/checks/pull-request-pictures';

const changedPaths = ['docs/guide.md', 'src/components/Card.astro', 'src/styles/reset.css'];
const TITLE = 'feat: round the card';

test('a pull request that changes the interface shows it', () => {
  const template =
    'Write "No visible change" when nothing changes.\n\nNo visible change is not true here.\n';
  expect(
    pullRequestPictureProblems({ changedPaths, description: template, title: TITLE }),
  ).toStrictEqual([
    'the pull request changes src/components/Card.astro and shows no picture, add one from before and one from after to the description, or write "No visible change" on a line of its own, and run this job again',
  ]);
});

test('a picture, a video, a line that says nothing changed, an undo, and other files pass', () => {
  const descriptions = [
    '| ![before](https://example.com/a.png) | ![after](https://example.com/b.png) |',
    '<img alt="after" src="https://example.com/b.png" width="300">',
    'https://github.com/user-attachments/assets/1234',
    '## Pictures\n\nNo visible change.\n',
  ];
  for (const description of descriptions) {
    expect(pullRequestPictureProblems({ changedPaths, description, title: TITLE })).toStrictEqual(
      [],
    );
  }
  const undo = { changedPaths, description: '', title: 'revert: round the card' };
  expect(pullRequestPictureProblems(undo)).toStrictEqual([]);
  const script = { changedPaths: ['source/cards.ts'], description: '', title: TITLE };
  expect(pullRequestPictureProblems(script)).toStrictEqual([]);
});
