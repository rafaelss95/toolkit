import { expect, test } from 'vitest';
import { hrefProblems } from '#source/checks/href-rules';

test('an internal href is root relative and a hash needs a page path or the skip link', () => {
  const text = [
    '<a class="skip-link" href="#content"></a>',
    '<a href="#grapes"></a>',
    '<a href="/#grapes"></a>',
    '<a href="/site/#grapes"></a>',
    '<a href="/#"></a>',
    '<a href="grapes"></a>',
    '<a href="/grapes"></a>',
    '<a href="https://example.com/#top"></a>',
    "<a href='mailto:contact@example.com'></a>",
    '<a href={url}></a>',
    '<a></a>',
    '',
  ].join('\n');
  expect(hrefProblems('links.astro', text)).toStrictEqual([
    'links.astro uses a hash href',
    'links.astro uses a hash href',
    'links.astro uses a relative href',
  ]);
  expect(hrefProblems('links.ts', text)).toStrictEqual([]);
});
