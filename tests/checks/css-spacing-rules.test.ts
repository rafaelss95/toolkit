import { expect, test } from 'vitest';
import { cssSpacingProblems, normalizeCssSpacing } from '#source/checks/css-spacing-rules';

test('css keeps one blank line between rules', () => {
  const style =
    '.one {\n  gap: 1rem;\n}\n.two {\n\n  .three {\n    gap: 1rem;\n  }\n\n\n  .four {}\n}\n';
  expect(normalizeCssSpacing(style)).toBe(
    '.one {\n  gap: 1rem;\n}\n\n.two {\n  .three {\n    gap: 1rem;\n  }\n\n  .four {}\n}\n',
  );
  expect(cssSpacingProblems('style.css', style)).toStrictEqual([
    'style.css must keep one blank line between CSS rules at line 4',
  ]);
  const kept =
    '/* note */\n.one {\n  content: "a;b{";\n}\n\n@media print {\n  .two { gap: 1rem }\n}\n';
  expect(cssSpacingProblems('style.css', kept)).toStrictEqual([]);
  expect(normalizeCssSpacing('.one{}  .two{}')).toBe('.one{}\n\n.two{}');
  const imports = '@import "#styles/reset.css";\n@import "#styles/theme.css";\n\n.one {}\n';
  expect(cssSpacingProblems('main.css', imports)).toStrictEqual([]);
  expect(normalizeCssSpacing('@import "a.css";\n\n@import "b.css";\n.one {}\n')).toBe(
    '@import "a.css";\n@import "b.css";\n\n.one {}\n',
  );
});

test('a gap that holds more than whitespace is left alone', () => {
  const hack = '.card {\n  color: red;\n  *zoom: 1;\n}\n';
  expect(normalizeCssSpacing(hack)).toBe(hack);
});
