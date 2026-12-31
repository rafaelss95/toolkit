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
