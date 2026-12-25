import { join } from 'node:path';
import { expect, test } from 'vitest';
import { checkSourceRules } from '#source/checks/source-rules';
import { writeTree } from '#tests/temporary-files';

test('a site file is checked by every rule that applies to it', () => {
  const root = writeTree({
    'package.json': '{ "scripts": {} }\n',
    'src/components/Card.astro': [
      '---',
      ['import { copy } from "', '../copy.ts";'].join(''),
      'const label = copy.text.label;',
      '---',
      "<div class='card' data-part='card'>{label}</div>",
      '<style>',
      '  .card { animation: glow 1s; color: var(--color-gold); }',
      '  .card { gap: 1rem; }',
      '</style>',
      '',
    ].join('\n'),
    'src/styles/main.css':
      ':root {\n  --color-gold: gold;\n}\n\n@media (max-width: 45rem) {\n  .a .b .c .d {}\n}\n',
    'src/styles/theme.css': '.vine {}\r\n',
  });
  expect(checkSourceRules(root)).toStrictEqual([
    '.oxlintrc.json is missing',
    '.github/pull_request_template.md must ask for pictures before and after, copy it from templates of @rafaelss95/toolkit',
    `${join(root, 'package.json')} does not check the format, run toolkit check in a script`,
    `${join(root, 'src/components/Card.astro')} uses a relative import ../copy.ts`,
    `${join(root, 'src/styles/theme.css')} must use lf line endings`,
    'CSS animation glow has no keyframes',
  ]);
});
