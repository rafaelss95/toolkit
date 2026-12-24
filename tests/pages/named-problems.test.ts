import { expect, test } from 'vitest';
import { EndlessPageError } from '#source/errors/endless-page-error';
import { StoppedPageError } from '#source/errors/stopped-page-error';
import { namedProblems } from '#source/pages/named-problems';

test('a check that stops tells the page it was on', async () => {
  await expect(namedProblems('home', Promise.resolve(['has no title']))).resolves.toEqual([
    'has no title',
  ]);
  const cause = new EndlessPageError(1);
  const stopped = namedProblems('home', Promise.reject(cause));
  await expect(stopped).rejects.toThrow(StoppedPageError);
  await expect(stopped).rejects.toMatchObject({
    cause,
    message: 'The checks of home stopped before the end.',
  });
});
