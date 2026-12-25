import { expect, test } from 'vitest';
import { stateRules } from '#source/pages/state-rules';
import { fixturePage } from '#tests/pages/fixture-page';

test('each rule of the state names the element that is in it', async () => {
  const page = await fixturePage(
    [
      '.card:hover .title, .link:hover::before { top: 1px; }',
      '.list:hover .row:is(:hover, :focus-visible) > b { left: 1px; }',
      '.quiet:not(:hover), .parent:has(:hover), ::selection:hover, .calm { top: 1px; }',
    ].join('\n'),
    '<main></main>',
  );
  await expect(stateRules(page, ':hover')).resolves.toStrictEqual([
    { properties: ['top'], selector: '.card:is(*)' },
    { properties: ['top'], selector: '.link:is(*)' },
    { properties: ['left'], selector: '.list:is(*) .row:is(:is(*), :focus-visible)' },
  ]);
});

test('a rule inside another one, a layer, or a query that applies counts', async () => {
  const page = await fixturePage(
    [
      '.card { &:hover { top: 1px; @media (min-width: 1px) { left: 1px; } } .title:hover & { right: 1px; } }',
      '@layer base { @supports (top: 1px) { .link:hover { top: 2px; } } }',
      '@media (max-width: 1px) { .link:hover { top: 3px; } }',
    ].join('\n'),
    '<main></main>',
  );
  await expect(stateRules(page, ':hover')).resolves.toStrictEqual([
    { properties: ['top'], selector: ':is(.card):is(*)' },
    { properties: ['left'], selector: ':is(.card):is(*)' },
    { properties: ['right'], selector: '.title:is(*)' },
    { properties: ['top'], selector: '.link:is(*)' },
  ]);
});

test('a style sheet of another site, which a script cannot read, is left out', async () => {
  const page = await fixturePage('', '<main></main>');
  await page.route('http://127.0.0.1/fonts.css', (route) =>
    route.fulfill({ body: '.card:hover { top: 1px; }', contentType: 'text/css' }),
  );
  await page.addStyleTag({ url: 'http://127.0.0.1/fonts.css' });
  await expect(stateRules(page, ':hover')).resolves.toStrictEqual([]);
});
