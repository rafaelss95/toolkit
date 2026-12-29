import { expect, test } from 'vitest';
import { markupProblems } from '#source/checks/markup-rules';

test('markup has no comment, inline style, literal copy, or blank line', () => {
  const text = [
    '---',
    'const label = copy.text.label;',
    '---',
    '<!-- note -->',
    '<section class="hero" style="color: red">',
    '  Welcome aboard',
    '',
    "  <img alt='Sand' src='/sand.png'>",
    "  <p title={label}>{'Hello there'}</p>",
    `  <p aria-label={\`Grape \${label}\`}>{label}</p>`,
    "  <p data-label='Kept'>{label}</p>",
    '  <style>',
    '',
    '    .hero { gap: 1rem; }',
    '  </style>',
    '  <script>',
    '',
    "    run('Inside a script');",
    '  </script>',
    '</section>',
    '',
  ].join('\n');
  expect(markupProblems('hero.astro', text)).toStrictEqual([
    'hero.astro has a comment',
    'hero.astro uses an inline style',
    'hero.astro has visible text outside source/copy.ts',
    'hero.astro has a blank line inside html',
    'hero.astro uses img instead of the Astro Image component',
  ]);
});

test('blank lines inside preformatted text and a text area stay', () => {
  expect(markupProblems('page.astro', '<pre>one\n\ntwo</pre>\n')).toStrictEqual([
    'page.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('page.astro', '<textarea>one\n\ntwo</textarea>\n')).toStrictEqual([
    'page.astro has visible text outside source/copy.ts',
  ]);
  expect(
    markupProblems('page.astro', '<div>\n\n<p></p>\n<pre>one\n\ntwo</pre>\n</div>\n'),
  ).toStrictEqual([
    'page.astro has visible text outside source/copy.ts',
    'page.astro has a blank line inside html',
  ]);
});

test('visible copy is found in attributes, expressions, and fragments', () => {
  expect(markupProblems('a.astro', "<Image alt='Sand' src={sand} />\n")).toStrictEqual([
    'a.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('b.astro', "<p>{'Ho'}</p>\n")).toStrictEqual([
    'b.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('c.astro', '<p title={`Grape`}></p>\n')).toStrictEqual([
    'c.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('d.astro', '<>Sand</>\n')).toStrictEqual([
    'd.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('e.astro', "<p class='x' data-title='Kept'>{label}</p>\n")).toStrictEqual(
    [],
  );
  expect(markupProblems('f.astro', '<p title={label} value={count}></p>\n')).toStrictEqual([]);
  expect(markupProblems('source/copy.ts', '<p>Boas-vindas</p>\n')).toStrictEqual([]);
  expect(markupProblems('g.astro', '---\nconst open = 1;\n')).toStrictEqual([]);
  expect(markupProblems('notes.md', '<p>Sand</p>\n')).toStrictEqual([]);
});

test('html attributes are alphabetical', () => {
  expect(markupProblems('a.html', '<a href="/" class="link">{x}</a>\n')).toStrictEqual([
    'a.html must sort the attributes alphabetically on <a>',
  ]);
  expect(markupProblems('b.html', '<a class="link one" hidden href="/">{x}</a>\n')).toStrictEqual(
    [],
  );
  expect(
    markupProblems(
      'c.astro',
      '<Card class="a" title={x} />\n<a {...rest} href="/" class="b"></a>\n',
    ),
  ).toStrictEqual([]);
  expect(markupProblems('d.astro', '<input type="checkbox" checked>\n')).toStrictEqual([
    'd.astro must sort the attributes alphabetically on <input>',
  ]);
});

test('an astro page uses the Image component', () => {
  expect(markupProblems('grape.astro', '<img alt={label} src={grape}>\n')).toStrictEqual([
    'grape.astro uses img instead of the Astro Image component',
  ]);
  expect(markupProblems('grape.html', '<img alt={label} src={grape}>\n')).toStrictEqual([]);
});

test('a disabled control explains itself', () => {
  expect(markupProblems('first.astro', '<button disabled>{label}</button>\n')).toStrictEqual([
    'first.astro has a disabled control without aria-describedby',
  ]);
  expect(
    markupProblems('second.astro', '<a aria-disabled="true" href="/">{label}</a>\n'),
  ).toStrictEqual(['second.astro has a disabled control without aria-describedby']);
  expect(
    markupProblems('third.astro', '<button disabled={isClosed}>{label}</button>\n'),
  ).toStrictEqual(['third.astro has a disabled control without aria-describedby']);
  expect(markupProblems('field.astro', '<input disabled name="fruit" />\n')).toStrictEqual([
    'field.astro has a disabled control without aria-describedby',
  ]);
  const described = [
    '<button aria-describedby="reason" disabled>{label}</button>',
    '<button data-part="disabled-reason" title={hint}>{label}</button>',
    '',
  ].join('\n');
  expect(markupProblems('fourth.astro', described)).toStrictEqual([]);
});

test('a line breaks in its own block', () => {
  expect(markupProblems('field.astro', '<textarea>{a}<br>{b}</textarea>\n')).toStrictEqual([]);
  expect(markupProblems('first.astro', '<p>{first}<br />{second}</p>\n')).toStrictEqual([
    'first.astro breaks a line with <br>, put each line in a block of its own',
  ]);
});

test.each([
  '<!-- note -->\n<p>{label}</p>\n',
  '<p>{/* note */}</p>\n',
  '<p>{\n  // note\n}</p>\n',
  '<p>{label /* note */}</p>\n',
  '<p title={/* note */ label}></p>\n',
  '<p /* note */ title={label}></p>\n',
  '<ul>{items.map((item) => {\n  // note\n  return <li>{item}</li>;\n})}</ul>\n',
  '{isOpen && <p>{/* note */}</p>}\n',
  '{isOpen && <p><!-- note --></p>}\n',
  `<p title={\`\${/* note */ label}\`}></p>\n`,
  '{isOpen && <!-- note --> <p></p>}\n',
])('a comment anywhere in an astro template fails: %j', (text) => {
  expect(markupProblems('stone.astro', text)).toStrictEqual(['stone.astro has a comment']);
});

test.each([
  '<p>// 1</p>\n',
  '<p>/* 1 */</p>\n',
  '<a href="https://example.com//stone">{label}</a>\n',
  '<p data-text="<!-- 1 -->"></p>\n',
  '<p>{"<!-- 1 --> /* 1 */ // 1"}</p>\n',
  '<p>{`<!-- 1 --> /* 1 */ // 1`}</p>\n',
  '<p>{label.replace(/[/*]/u, separator)}</p>\n',
  "<p>{Object.keys(import.meta.glob('/src/stones/*.webp'))}</p>\n",
])('an astro text that looks like a comment passes: %j', (text) => {
  expect(markupProblems('stone.astro', text)).toStrictEqual([]);
});

test('a comment of a script or a style is left to the rule of that language', () => {
  const text = '<style>/* note */</style>\n<script>// note\n</script>\n';
  expect(markupProblems('stone.astro', text)).toStrictEqual([]);
});

test('an html page has no comment, and its braces are text', () => {
  expect(markupProblems('stone.html', '<p title="1"><!-- note --></p>\n')).toStrictEqual([
    'stone.html has a comment',
  ]);
  expect(markupProblems('stone.html', '<p>{/* 1 */}</p>\n')).toStrictEqual([]);
  expect(markupProblems('stone.html', '<p data-text="<!-- 1 -->"></p>\n')).toStrictEqual([]);
  expect(markupProblems('stone.html', '<textarea><!-- 1 --></textarea>\n')).toStrictEqual([]);
  expect(markupProblems('stone.html', '<svg><title><!-- note --></title></svg>\n')).toStrictEqual([
    'stone.html has a comment',
  ]);
});

test('an attribute that looks like a comment passes in a template that does not parse', () => {
  const text = '<p data-text="<!-- 1 -->">{label +}</p>\n';
  expect(markupProblems('stone.astro', text)).toStrictEqual([]);
});
