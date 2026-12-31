import { expect, test } from 'vitest';
import { secretFileProblems } from '#source/checks/secret-file-rules';
import { defaultConfiguration } from '#source/configuration';

function problemsOf(path: string, text = 'value'): ReadonlyArray<string> {
  return secretFileProblems('/shop', { filePath: `/shop/${path}`, text });
}

test.each([
  '.dev.vars',
  '.env',
  '.env.production',
  'worker/.dev.vars.staging',
  'keys/shop.key',
  'keys/shop.key.b64',
  'keys/shop.pem',
])('a key or an environment file fails by its name: %s', (path) => {
  expect(problemsOf(path)).toStrictEqual([
    `/shop/${path} looks like a key or an environment file, take it out of Git, or name it in publicKeyFiles of toolkit.config.json when anyone may read it`,
  ]);
});

test.each(['.dev.vars.example', '.env.example', 'source/environment.ts', 'source/key.ts'])(
  'an example or a script passes: %s',
  (path) => {
    expect(problemsOf(path)).toStrictEqual([]);
  },
);

test('a git-crypt key fails under any name', () => {
  expect(problemsOf('notes.bin', '\0GITCRYPTKEY\0')).toStrictEqual([
    '/shop/notes.bin holds a git-crypt key, take it out of Git and make a new key',
  ]);
});

test('a key that the project names as public passes', () => {
  const settings = { ...defaultConfiguration(), publicKeyFiles: ['tests/test.key'] };
  const file = { filePath: '/shop/tests/test.key', text: '\0GITCRYPTKEY\0' };
  expect(secretFileProblems('/shop', file, settings)).toStrictEqual([]);
});
