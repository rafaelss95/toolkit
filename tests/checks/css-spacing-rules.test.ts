import { expect, test } from 'vitest';
import {
  cssSpacingProblems,
  formatterCssProblems,
  normalizeCssSpacing,
} from '#source/checks/css-spacing-rules';

const COMMENT_OPENING = ['/', '*'].join('');

test('css keeps one blank line between rules', () => {
  const style =
    '.one {\n  gap: 1rem;\n}\n.two {\n\n  .three {\n    gap: 1rem;\n  }\n\n\n  .four {}\n}\n';
  expect(normalizeCssSpacing(style)).toBe(
    '.one {\n  gap: 1rem;\n}\n\n.two {\n  .three {\n    gap: 1rem;\n  }\n\n  .four {}\n}\n',
  );
  expect(cssSpacingProblems('style.css', style)).toEqual([
    'style.css must keep one blank line between CSS rules at line 4',
  ]);
  const kept = `${COMMENT_OPENING} note */\n.one {\n  content: "a;b{";\n}\n\n@media print {\n  .two { gap: 1rem }\n}\n`;
  expect(cssSpacingProblems('style.css', kept)).toEqual([]);
  expect(normalizeCssSpacing('.one{}  .two{}')).toBe('.one{}\n\n.two{}');
  expect(normalizeCssSpacing(`${COMMENT_OPENING} open`)).toBe(`${COMMENT_OPENING} open`);
  const imports = '@import "#styles/reset.css";\n@import "#styles/theme.css";\n\n.one {}\n';
  expect(cssSpacingProblems('main.css', imports)).toEqual([]);
  expect(normalizeCssSpacing('@import "a.css";\n\n@import "b.css";\n.one {}\n')).toBe(
    '@import "a.css";\n@import "b.css";\n\n.one {}\n',
  );
});

test('the formatter leaves css and astro blank lines alone', () => {
  expect(
    formatterCssProblems('.oxfmtrc.json', '{ "ignorePatterns": ["*.astro", "*.css"] }'),
  ).toEqual([]);
  expect(formatterCssProblems('.oxfmtrc.json', '{ "ignorePatterns": ["*.css"] }')).toEqual([
    '.oxfmtrc.json lets the formatter change CSS blank lines',
  ]);
  expect(formatterCssProblems('.oxfmtrc.json', '{}')).toEqual([
    '.oxfmtrc.json lets the formatter change CSS blank lines',
  ]);
  expect(formatterCssProblems('package.json', '"tsx scripts/format-astro.ts --check"')).toEqual([]);
  expect(formatterCssProblems('package.json', '{}')).toEqual([
    'package.json does not check Astro formatting',
  ]);
  expect(formatterCssProblems('tsconfig.json', '{}')).toEqual([]);
});
