import { expect, test } from 'vitest';
import { stripMarkupBlankLines } from '#source/checks/astro-format';

test('astro formatting strips markup blank lines and spaces css rules', () => {
  const text =
    '---\nconst a = 1;\n---\n\n<div>\n\n  <p></p>\n</div>\n<style>\n  .a {}\n  .b {}\n</style>\n\n\n';
  expect(stripMarkupBlankLines(text)).toBe(
    '---\nconst a = 1;\n---\n<div>\n  <p></p>\n</div>\n<style>\n  .a {}\n\n  .b {}\n</style>\n',
  );
  expect(stripMarkupBlankLines('<p></p>\n\n<p></p>\n\n')).toBe('<p></p>\n<p></p>\n');
  expect(stripMarkupBlankLines('---\nconst a = 1;\n---\n')).toBe('---\nconst a = 1;\n---\n');
  expect(stripMarkupBlankLines('---\nconst open = 1;\n')).toBe('---\nconst open = 1;\n');
});

test('a script, preformatted text, and a text area keep their blank lines', () => {
  const text = [
    '<script>',
    '  open();',
    '',
    '  close();',
    '</script>',
    '<pre>one',
    '',
    'two</pre>',
    '<textarea>one',
    '',
    'two</textarea>',
    '',
  ].join('\n');
  expect(stripMarkupBlankLines(text)).toBe(text);
  expect(stripMarkupBlankLines(text.replace('<pre>', '\n<pre>'))).toBe(text);
});

test('a closing tag of another block does not end a protected block', () => {
  const text = [
    '<script>',
    '  const html = "</pre>";',
    '',
    '  run();',
    '</script>',
    '<pre>',
    '</script>',
    '',
    'two',
    '</pre>',
    '',
  ].join('\n');
  expect(stripMarkupBlankLines(text)).toBe(text);
});
