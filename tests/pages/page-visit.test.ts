import { expect, test } from 'vitest';
import { withoutLeaving } from '#source/pages/page-visit';
import { fixturePage } from '#tests/pages/fixture-page';

test('every window that a visit opens is closed before the next step', async () => {
  const page = await fixturePage('', '<main><button>Open</button></main>');
  const title = await withoutLeaving(page, () =>
    page.evaluate(() => {
      open('about:blank');
      open('about:blank');
      return 'Grapes';
    }),
  );
  expect(title).toBe('Grapes');
  expect(page.context().pages()).toStrictEqual([page]);
});
