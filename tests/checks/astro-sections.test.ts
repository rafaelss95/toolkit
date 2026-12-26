import { expect, test } from 'vitest';
import {
  componentProgramText,
  frontmatterSection,
  scriptSections,
  templateText,
} from '#source/checks/astro-sections';

test('astro sections split frontmatter, scripts, and template', () => {
  const text =
    "---\nconst title = copy.text.title;\n---\n<h1>{title}</h1>\n<script lang='tsx'>\nrun();\n</script>\n";
  expect(frontmatterSection(text)?.text).toBe('\nconst title = copy.text.title;');
  expect(scriptSections(text).map((section) => section.text)).toStrictEqual(['\nrun();\n']);
  expect(templateText(text)).toBe("<h1>{title}</h1>\n<script lang='tsx'>\nrun();\n</script>\n");
  expect(templateText('<p>{text}</p>\n')).toBe('<p>{text}</p>\n');
  expect(templateText('---\nconst open = 1;\n')).toBeNull();
  expect(frontmatterSection('<p></p>')).toBeNull();
});

test('a script that closes itself does not take the markup up to the next one', () => {
  const text = '<script set:html={start} />\n<slot />\n<script>\nrun();\n</script>\n';
  expect(scriptSections(text).map((section) => section.text)).toStrictEqual(['\nrun();\n']);
});

test('the program of a component keeps the lines and leaves out what is not TypeScript', () => {
  const text = [
    '---',
    'type Props = { title: string };',
    'const { title } = Astro.props;',
    '---',
    '<!doctype html>',
    '<!-- The',
    'title -->',
    '<h1>{title}</h1>',
    '{title.length > 1 && (',
    '  <style>',
    '    b { color: red; }',
    '  </style>',
    ')}',
    '<script>',
    'run();',
    '</script>',
    '',
  ].join('\n');
  expect(componentProgramText(text).split('\n')).toStrictEqual([
    '',
    'type Props = { title: string };',
    'const { title } = Astro.props;',
    ';<>',
    '',
    '',
    '',
    '<h1>{title}</h1>',
    '{title.length > 1 && (',
    '  <></>',
    '',
    '',
    ')}',
    '<></>',
    '',
    '',
    "</>;declare const Astro: import('astro').AstroGlobal<Props>;",
  ]);
  expect(componentProgramText('<p>{text}</p>\n')).toBe('<><p>{text}</p>\n</>;');
});

test('a comment mark inside a script does not take the markup after it', () => {
  const text = "<script>mark('<!--');</script>\n<p>{text}</p>\n<!-- end -->\n";
  expect(componentProgramText(text)).toBe('<><></>\n<p>{text}</p>\n\n</>;');
});

test('a script mark inside a comment does not take the markup after it', () => {
  const text = '<!-- <script> -->\n<p>{text}</p>\n<script>run();</script>\n';
  expect(componentProgramText(text)).toBe('<>\n<p>{text}</p>\n<></>\n</>;');
});
