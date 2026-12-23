import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { checkSourceRules } from '#source/checks/source-rules';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const emDashCodePoint = 0x20_14;
const repositoryCheckTimeoutInMilliseconds = 30_000;
const writtenRulePaths = [
  '.github/pull_request_template.md',
  'AGENTS.md',
  'README.md',
  'docs/coding-standards.md',
  'docs/lint-exceptions.md',
  'docs/testing.md',
] as const;

test(
  'the repository follows its own source rules',
  () => {
    expect(checkSourceRules(repositoryRoot())).toEqual([]);
  },
  repositoryCheckTimeoutInMilliseconds,
);

test('a site file is checked by every rule that applies to it', () => {
  const root = writeTree({
    'package.json': '{ "scripts": {} }',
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
    'src/scripts/menu.ts': 'const isOpen = true;\n\nconst COUNT = 1;\n',
    'src/styles/main.css':
      ':root {\n  --color-gold: gold;\n}\n\n@media (max-width: 45rem) {\n  .a .b .c .d {}\n}\n',
  });
  expect(checkSourceRules(root)).toEqual([
    '.oxlintrc.json is missing',
    '.github/pull_request_template.md must ask for pictures before and after, copy it from templates of @rafaelss95/toolkit',
    `${join(root, 'package.json')} does not check blank lines inside functions`,
    `${join(root, 'package.json')} does not check Astro formatting`,
    `${join(root, 'src/components/Card.astro')} uses a relative import ../copy.ts`,
    `${join(root, 'src/components/Card.astro')} must keep a blank line after the import block`,
    `${join(root, 'src/scripts/menu.ts')} names the constant COUNT in upper case, write it in camelCase`,
    `${join(root, 'src/scripts/menu.ts')} has a blank line between const declarations`,
    'CSS animation glow has no keyframes',
  ]);
});

test('the written rules keep prose free of an em dash or a semicolon', () => {
  for (const path of writtenRulePaths) {
    const prose = readFileSync(join(repositoryRoot(), path), 'utf8').replaceAll(/`[^`]*`/gu, '');
    expect(prose).not.toContain(String.fromCodePoint(emDashCodePoint));
    expect(prose).not.toContain(';');
    expect(prose).not.toContain(['ch', 'ore'].join(''));
  }
});
