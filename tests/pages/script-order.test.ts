import { expect, test } from 'vitest';
import { scriptOrderProblems } from '#source/pages/script-order';
import { fixturePage } from '#tests/pages/fixture-page';

test('a script that waits for the first screen has no problem', async () => {
  const page = await fixturePage(
    '',
    '<main></main><script src="/late.js" defer></script><script src="/any.js" async></script><script src="/module.js" type="module" fetchpriority="low"></script><script>document.title = "Grapes";</script>',
  );
  await expect(scriptOrderProblems(page)).resolves.toStrictEqual([]);
});

test('a script that comes before the first screen is found', async () => {
  const page = await fixturePage(
    '',
    '<main></main><script src="/first.js"></script><script src="/module.js" type="module"></script><script src="/waiting.js" type="module" async defer></script>',
  );
  await expect(scriptOrderProblems(page)).resolves.toStrictEqual([
    'stops the first screen while /first.js downloads, give it defer',
    'downloads /module.js before the pictures and fonts of the first screen, give it fetchpriority="low"',
    'downloads /waiting.js before the pictures and fonts of the first screen, give it fetchpriority="low"',
  ]);
});
