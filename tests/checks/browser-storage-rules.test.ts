import { expect, test } from 'vitest';
import { browserStorageProblems } from '#source/checks/browser-storage-rules';

const ROOT = '/repository';
const SCRIPT = "window.localStorage.setItem('theme', 'dark');\n";

function problems(path: string, text: string): ReadonlyArray<string> {
  return browserStorageProblems(ROOT, `${ROOT}/${path}`, text);
}

test('only one file of the site touches localStorage', () => {
  expect(problems('src/scripts/browser-storage.ts', SCRIPT)).toEqual([]);
  expect(problems('src/scripts/theme.ts', SCRIPT)).toEqual([
    'src/scripts/theme.ts uses localStorage, go through src/scripts/browser-storage.ts',
  ]);
  expect(problems('src/components/Theme.astro', `<script>\n${SCRIPT}</script>\n`)).toEqual([
    'src/components/Theme.astro uses localStorage, go through src/scripts/browser-storage.ts',
  ]);
});

test('a test and a text that names localStorage stay', () => {
  expect(problems('tests/browser/theme.spec.ts', SCRIPT)).toEqual([]);
  expect(problems('src/scripts/theme.ts', "show('localStorage');\n")).toEqual([]);
  expect(problems('src/styles/theme.css', '.localStorage { gap: 1rem; }\n')).toEqual([]);
});
