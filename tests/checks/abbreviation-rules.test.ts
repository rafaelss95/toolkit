import { expect, test } from 'vitest';
import { abbreviationProblems } from '#source/checks/abbreviation-rules';

const ABBREVIATED_BUTTON = ['b', 'tn'].join('');
const ABBREVIATED_START = ['in', 'it'].join('');

test('names are written in full', () => {
  const text = [
    `const ${ABBREVIATED_BUTTON}Label = 1;`,
    `const ${ABBREVIATED_BUTTON}Label = 2;`,
    `${ABBREVIATED_START}Sand();`,
    'const initial = new RequestInit();',
    "const image = '<img src=\"/a.png\">' + 'img';",
    'const policy = "img-src \'self\'";',
    "const link = 'https://example.com/msg';",
    "const color = '#c0ffee1a';",
    "const hook = 'commit-msg';",
    'const { default: posthog } = await import("posthog-js");',
    'posthog.init(projectKey);',
    'const options = { allowJs: true };',
    '',
  ].join('\n');
  expect(abbreviationProblems('labels.ts', text)).toStrictEqual([
    `labels.ts uses the abbreviation ${ABBREVIATED_BUTTON}`,
    `labels.ts uses the abbreviation ${ABBREVIATED_START}`,
  ]);
  expect(abbreviationProblems('source/copy.ts', text)).toStrictEqual([]);
  expect(abbreviationProblems('notes.md', text)).toStrictEqual([]);
});
