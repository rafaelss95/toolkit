import { expect, test } from 'vitest';
import type { HtmlTag } from '#source/checks/html-tags';
import { htmlTags } from '#source/checks/html-tags';

function attributesOf(
  tags: ReadonlyArray<HtmlTag>,
  tagName: string,
): ReadonlyMap<string, string> | undefined {
  return tags.find(({ name }) => name === tagName)?.attributes;
}

test('a tag is read with its attributes, quoted or not', () => {
  const tags = htmlTags(
    '<LINK Rel=preload href="/a.js?b=1>2" crossorigin><script src=\'/b.js\'>const tag = "<p>";</script>',
  );
  expect(tags.map(({ name }) => name)).toStrictEqual(['html', 'head', 'link', 'script', 'body']);
  expect(attributesOf(tags, 'link')).toStrictEqual(
    new Map([
      ['rel', 'preload'],
      ['href', '/a.js?b=1>2'],
      ['crossorigin', ''],
    ]),
  );
  expect(attributesOf(tags, 'script')?.get('src')).toBe('/b.js');
});

test('an attribute is read the way a browser reads it', () => {
  const tags = htmlTags(
    '<script src="&#47;large.js" src="/small.js"></script><div title="<!--"></div><img alt="a > b"><!-- note -->',
  );
  expect(attributesOf(tags, 'script')?.get('src')).toBe('/large.js');
  expect(attributesOf(tags, 'div')?.get('title')).toBe('<!--');
  expect(attributesOf(tags, 'img')?.get('alt')).toBe('a > b');
});

test('a template is over only when the outer one closes', () => {
  const page = '<template><template></template><script>start()</script></template><p>Grapes</p>';
  expect(htmlTags(page).map(({ name }) => name)).toStrictEqual([
    'html',
    'head',
    'template',
    'body',
    'p',
  ]);
});

test('a tag inside a comment, a script, a style, or a field is only text', () => {
  const page =
    '<!-- <meta> --><style>/* <a> */</style><script>"<b>"</script><textarea><i></textarea><iframe><script></iframe><p>Grapes</p>';
  expect(htmlTags(page).map(({ name }) => name)).toStrictEqual([
    'html',
    'head',
    'style',
    'script',
    'body',
    'textarea',
    'iframe',
    'p',
  ]);
});
