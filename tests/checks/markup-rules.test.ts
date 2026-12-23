import { expect, test } from 'vitest';
import { markupProblems } from '#source/checks/markup-rules';

const COMMENT_OPENING = ['<', '!--'].join('');
const INTERPOLATION = ['$', '{label}'].join('');

test('markup has no comment, inline style, literal copy, or blank line', () => {
  const text = [
    '---',
    'const label = copy.text.label;',
    '---',
    `${COMMENT_OPENING} note -->`,
    '<section class="hero" style="color: red">',
    '  Welcome aboard',
    '',
    "  <img alt='Sand' src='/sand.png'>",
    "  <p title={label}>{'Hello there'}</p>",
    `  <p aria-label={\`Grape ${INTERPOLATION}\`}>{label}</p>`,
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
  expect(markupProblems('hero.astro', text)).toEqual([
    'hero.astro has a comment',
    'hero.astro uses an inline style',
    'hero.astro has visible text outside source/copy.ts',
    'hero.astro has a blank line inside html',
    'hero.astro uses img instead of the Astro Image component',
  ]);
});

test('blank lines inside preformatted text and a text area stay', () => {
  expect(markupProblems('page.astro', '<pre>one\n\ntwo</pre>\n')).toEqual([
    'page.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('page.astro', '<textarea>one\n\ntwo</textarea>\n')).toEqual([
    'page.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('page.astro', '<div>\n\n<p></p>\n<pre>one\n\ntwo</pre>\n</div>\n')).toEqual(
    [
      'page.astro has visible text outside source/copy.ts',
      'page.astro has a blank line inside html',
    ],
  );
});

test('visible copy is found in attributes, expressions, and fragments', () => {
  expect(markupProblems('a.astro', "<Image alt='Sand' src={sand} />\n")).toEqual([
    'a.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('b.astro', "<p>{'Ho'}</p>\n")).toEqual([
    'b.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('c.astro', '<p title={`Grape`}></p>\n')).toEqual([
    'c.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('d.astro', '<>Sand</>\n')).toEqual([
    'd.astro has visible text outside source/copy.ts',
  ]);
  expect(markupProblems('e.astro', "<p class='x' data-title='Kept'>{label}</p>\n")).toEqual([]);
  expect(markupProblems('f.astro', '<p title={label} value={count}></p>\n')).toEqual([]);
  expect(markupProblems('source/copy.ts', '<p>Boas-vindas</p>\n')).toEqual([]);
  expect(markupProblems('g.astro', '---\nconst open = 1;\n')).toEqual([]);
  expect(markupProblems('notes.md', '<p>Sand</p>\n')).toEqual([]);
});

test('html attributes are alphabetical', () => {
  expect(markupProblems('a.html', '<a href="/" class="link">{x}</a>\n')).toEqual([
    'a.html must sort the attributes alphabetically on <a>',
  ]);
  expect(markupProblems('b.html', '<a class="link one" hidden href="/">{x}</a>\n')).toEqual([]);
  expect(
    markupProblems(
      'c.astro',
      '<Card class="a" title={x} />\n<a {...rest} href="/" class="b"></a>\n',
    ),
  ).toEqual([]);
  expect(markupProblems('d.astro', '<input type="checkbox" checked>\n')).toEqual([
    'd.astro must sort the attributes alphabetically on <input>',
  ]);
});

test('an astro page uses the Image component', () => {
  expect(markupProblems('grape.astro', '<img alt={label} src={grape}>\n')).toEqual([
    'grape.astro uses img instead of the Astro Image component',
  ]);
  expect(markupProblems('grape.html', '<img alt={label} src={grape}>\n')).toEqual([]);
});

test('a disabled control explains itself', () => {
  expect(markupProblems('first.astro', '<button disabled>{label}</button>\n')).toEqual([
    'first.astro has a disabled control without aria-describedby',
  ]);
  expect(markupProblems('second.astro', '<a aria-disabled="true" href="/">{label}</a>\n')).toEqual([
    'second.astro has a disabled control without aria-describedby',
  ]);
  expect(markupProblems('third.astro', '<button disabled={isClosed}>{label}</button>\n')).toEqual([
    'third.astro has a disabled control without aria-describedby',
  ]);
  expect(markupProblems('field.astro', '<input disabled name="fruit" />\n')).toEqual([
    'field.astro has a disabled control without aria-describedby',
  ]);
  const described = [
    '<button aria-describedby="reason" disabled>{label}</button>',
    '<button data-part="disabled-reason" title={hint}>{label}</button>',
    '',
  ].join('\n');
  expect(markupProblems('fourth.astro', described)).toEqual([]);
});

test('a line breaks in its own block', () => {
  expect(markupProblems('field.astro', '<textarea>{a}<br>{b}</textarea>\n')).toEqual([]);
  expect(markupProblems('first.astro', '<p>{first}<br />{second}</p>\n')).toEqual([
    'first.astro breaks a line with <br>, put each line in a block of its own',
  ]);
});
