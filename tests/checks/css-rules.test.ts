import { expect, test } from 'vitest';
import { cssProblems, missingKeyframeNames } from '#source/checks/css-rules';

test('a style sheet uses rem and variables', () => {
  const style = [
    '.card { margin: 0.5rem; }',
    '/* note */',
    '.title { padding: 4px; font-size: 1em; }',
    '.stone { color: red; background-color: var(--color-gold); fill: currentColor; }',
    ".tower { background-image: url('tower.svg'); border-color: rgb(0 0 0); }",
    '.glow { background-image: linear-gradient(var(--color-gold), var(--color-red)); }',
    '.stripes { background-image: repeating-linear-gradient(var(--color-gold) 0 1rem, transparent 1rem 2rem); }',
    '.shine { background-image: radial-gradient(#fff, var(--color-red)); }',
    '.ribbon { font-family: var(--font-body); }',
    '.label { font-family: serif; }',
    '.frame { border: 0.1rem solid var(--color-gold); border-radius: 1rem; }',
    '.edge { border: thin solid #000; }',
    '',
  ].join('\n');
  expect(cssProblems('style.css', style)).toStrictEqual([
    'style.css has a comment',
    'style.css uses px or em instead of rem',
    'style.css color must use a CSS variable',
    'style.css border-color must use a CSS variable',
    'style.css background-image must use a CSS variable',
    'style.css font-family must use a CSS variable',
    'style.css border must use rem and a CSS variable',
  ]);
  expect(cssProblems('type.css', '.kicker { letter-spacing: 0.16em; }\n')).toStrictEqual([]);
  expect(cssProblems('tokens.css', ':root { --letter-spacing-wide: 0.05em; }\n')).toStrictEqual([]);
  expect(cssProblems('tokens.css', ':root { --space-wide: 0.05em; }\n')).toStrictEqual([
    'tokens.css uses px or em instead of rem',
  ]);
  expect(cssProblems('type.css', '.kicker { letter-spacing: 1px; }\n')).toStrictEqual([
    'type.css uses px or em instead of rem',
  ]);
  expect(cssProblems('type.css', '@media (min-width: 40em) { .a { gap: 1rem; } }\n')).toStrictEqual(
    ['type.css uses px or em instead of rem'],
  );
});

test('a selector is a class or document state', () => {
  const style = [
    '*, *::before, *::after { box-sizing: border-box; }',
    ':root { --color-gold: gold; }',
    '#hero { gap: 1rem; }',
    '* { margin: 0; }',
    '.card:hover, .card > .title, .link[href] { gap: 1rem; }',
    ':hover { gap: 1rem; }',
    '.list :is(.item, .row):not(#first) { gap: 1rem; }',
    '.button::before:focus-visible { gap: 1rem; }',
    '::view-transition-old(root) { gap: 1rem; }',
    ':global(.runtime) { gap: 1rem; }',
    '@media (prefers-reduced-motion: reduce) { .sand { animation: none; } }',
    '@keyframes fall { from { opacity: 0; } to { opacity: 1; } }',
    '@font-face { font-display: swap; }',
    "@import 'base.css';",
    '.parent { & .child { gap: 1rem; } }',
    '.span { gap: 1rem }',
    '::selection { gap: 1rem; }',
    '::-webkit-scrollbar-thumb:hover { gap: 1rem; }',
    '::-webkit-scrollbar-thumb:not(:hover) { gap: 1rem; }',
    '.card ::selection { gap: 1rem; }',
    '.list > :not(:last-child), .row:nth-child(2) { gap: 1rem; }',
    '',
  ].join('\n');
  expect(cssProblems('selectors.css', style)).toStrictEqual([
    'selectors.css selector is not a class: #hero',
    'selectors.css selector is not a class: *',
    'selectors.css selector is not a class: .list :is(.item, .row):not(#first)',
    'selectors.css selector is not a class: .card ::selection',
  ]);
});

test('a selector never names an element, except the document itself', () => {
  const selectors = [
    'h3',
    '.card h3',
    'button:hover',
    '.list > li::before',
    '.card:not(:has(textarea))',
    ':where(a[href])',
    ':global(p)',
    'main:nth-child(odd)',
    '.icon SVG',
    '.row:nth-child(2n of button)',
    '.row:nth-child(odd of .card:nth-last-child(1 of button))',
  ];
  for (const selector of selectors) {
    expect(cssProblems('part.css', `${selector} { gap: 1rem; }\n`)).toStrictEqual([
      `part.css selector names an element, use a class: ${selector}`,
    ]);
  }
  expect(cssProblems('part.css', '.card { h3 { gap: 1rem; } }\n')).toStrictEqual([
    'part.css selector names an element, use a class: h3',
  ]);
  const kept = [
    'html, body { margin: 0; }',
    "html[data-theme='dark'] .card { gap: 1rem; }",
    '.row:nth-child(odd) { gap: 1rem; }',
    '.row:nth-child(2n + 1) { gap: 1rem; }',
    '.row:not([aria-label="A bunch of grapes"]) { gap: 1rem; }',
    '.row:nth-last-child(odd of .shown) { gap: 1rem; }',
    '.text:lang(pt) { gap: 1rem; }',
    '::view-transition-old(card) { gap: 1rem; }',
    '',
  ].join('\n');
  expect(cssProblems('part.css', kept)).toStrictEqual([]);
});

test('a font names itself only where it is declared', () => {
  const declared =
    "@font-face { font-family: 'Body Font'; src: url('body.woff2') format('woff2'); }";
  expect(cssProblems('fonts.css', `${declared}\n`)).toStrictEqual([]);
  expect(
    cssProblems('fonts.css', `${declared}\n.label { font-family: 'Body Font'; }\n`),
  ).toStrictEqual(['fonts.css font-family must use a CSS variable']);
});

test('every animation name has keyframes', () => {
  const style = [
    '@keyframes fall { to { opacity: 1; } }',
    '.sand { animation: fall 2s ease-in infinite, sparkle 1s; }',
    '.stone { animation-name: twinkle; animation: none; }',
    '.badge { animation: var(--ring) 1s; }',
    '.tower { animation: sparkle 1s; }',
    '',
  ].join('\n');
  expect(missingKeyframeNames(style)).toStrictEqual(['sparkle', 'twinkle']);
});

test.each([
  '.card { /* note */ }\n',
  '.card { gap: 1rem; /* note */ }\n',
  '.card { gap: /* note */ 1rem; }\n',
  '.card /* note */ .title { gap: 1rem; }\n',
  String.raw`.card { content: "\\"; } /* note */`,
  String.raw`.card { content: '\\'; /* note */ }`,
  String.raw`.card\" { gap: 1rem; } /* note */`,
  '.card { background-image: url(/stone.png); /* note */ }\n',
  '.card { background-image: url("/stone.png" /* note */); }\n',
])('a comment anywhere in a style sheet fails: %j', (style) => {
  expect(cssProblems('style.css', style)).toContain('style.css has a comment');
});

test.each([
  '.card { content: "/* note */"; }\n',
  String.raw`.card { content: "\"/* note */"; }`,
  '.card { background-image: url(/stones/*.png); }\n',
  '.card { background-image: URL( /stones/*.png ); }\n',
  '.card { background-image: url("/stones/*.png"); }\n',
])('a style that looks like a comment passes: %j', (style) => {
  expect(cssProblems('style.css', style)).not.toContain('style.css has a comment');
});

test('a string that ends in a backslash does not hide the rules after it', () => {
  const style = String.raw`.card { content: "\\"; } .title { color: red; }`;
  expect(cssProblems('style.css', style)).toContain('style.css color must use a CSS variable');
});
