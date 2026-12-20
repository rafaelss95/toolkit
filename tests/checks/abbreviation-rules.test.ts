import { expect, test } from 'vitest';
import { abbreviationProblems } from '#source/checks/abbreviation-rules';

const abbreviatedButton = ['b', 'tn'].join('');
const abbreviatedStart = ['in', 'it'].join('');

test('names are written in full', () => {
  const text = [
    `const ${abbreviatedButton}Label = 1;`,
    `const ${abbreviatedButton}Label = 2;`,
    `${abbreviatedStart}Sand();`,
    'const initial = new RequestInit();',
    "const image = '<img src=\"/a.png\">' + 'img';",
    'const policy = "img-src \'self\'";',
    "const link = 'https://example.com/msg';",
    "const color = '#c0ffee1a';",
    "const hook = 'commit-msg';",
    'const { default: posthog } = await import("posthog-js");',
    'posthog.init(projectKey);',
    '',
  ].join('\n');
  expect(abbreviationProblems('labels.ts', text)).toEqual([
    `labels.ts uses the abbreviation ${abbreviatedButton}`,
    `labels.ts uses the abbreviation ${abbreviatedStart}`,
  ]);
  expect(abbreviationProblems('source/copy.ts', text)).toEqual([]);
  expect(abbreviationProblems('notes.md', text)).toEqual([]);
});
