import { expect, test } from 'vitest';
import { markupTags, tagContent } from '#source/checks/markup-tags';

function contentsOf(text: string, name: string): ReadonlyArray<string | null> {
  return markupTags(text).flatMap((tag) => (tag.name === name ? [tagContent(text, tag)] : []));
}

test('a tag keeps its place and the arrows inside its values', () => {
  const text = "<p>\n  <Button run={() => pick({ fruit: { name } })} title='a > b' />\n</p>";
  expect(
    markupTags(text).map(({ name, start, text: tag }) => ({ name, start, tag })),
  ).toStrictEqual([
    { name: 'p', start: 0, tag: '<p>' },
    {
      name: 'Button',
      start: 6,
      tag: "<Button run={() => pick({ fruit: { name } })} title='a > b' />",
    },
  ]);
});

test('the content of a tag ends at its own closing tag', () => {
  expect(contentsOf('<div>one<div>two</div><div />three</div><p>four</p>', 'div')).toStrictEqual([
    'one<div>two</div><div />three',
    'two',
    null,
  ]);
  expect(contentsOf('<p>open', 'p')).toStrictEqual([null]);
  expect(contentsOf('<p><input></p>', 'input')).toStrictEqual([null]);
  expect(contentsOf('<Input>one</Input>', 'Input')).toStrictEqual(['one']);
  expect(contentsOf('<dialog>one</DIALOG>two', 'dialog')).toStrictEqual(['one']);
});
