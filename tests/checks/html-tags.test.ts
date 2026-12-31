import { expect, test } from 'vitest';
import { htmlTags } from '#source/checks/html-tags';

test('a tag is read with its attributes, quoted or not', () => {
  const [link, script] = htmlTags(
    '<LINK Rel=preload href="/a.js?b=1>2" crossorigin><script src=\'/b.js\'>const tag = "<p>";</script>',
  );
  expect(link?.name).toBe('link');
  expect(link?.attributes).toStrictEqual(
    new Map([
      ['rel', 'preload'],
      ['href', '/a.js?b=1>2'],
      ['crossorigin', ''],
    ]),
  );
  expect(script?.attributes.get('src')).toBe('/b.js');
});

test('an attribute is read the way a browser reads it', () => {
  const [script, box, late] = htmlTags(
    '<script src="&#47;large.js" src="/small.js"></script><div title="<!--"></div><img alt="a > b"><!-- note -->',
  );
  expect(script?.attributes.get('src')).toBe('/large.js');
  expect(box?.attributes.get('title')).toBe('<!--');
  expect(late?.attributes.get('alt')).toBe('a > b');
});

test('a template is over only when the outer one closes', () => {
  const page = '<template><template></template><script>start()</script></template><p>Grapes</p>';
  expect(htmlTags(page).map(({ name }) => name)).toStrictEqual(['template', 'p']);
});

test('a tag inside a comment, a script, a style, or a field is only text', () => {
  const page =
    '<!-- <meta> --><style>/* <a> */</style><script>"<b>"</script><textarea><i></textarea><iframe><u></iframe><p>Grapes</p>';
  expect(htmlTags(page).map(({ name }) => name)).toStrictEqual([
    'style',
    'script',
    'textarea',
    'iframe',
    'p',
  ]);
});
