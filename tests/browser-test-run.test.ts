import { expect, test } from 'vitest';
import {
  browserProjects,
  chosenTestFiles,
  filePattern,
  splitArguments,
  withDefaultOptions,
  withProjects,
} from '#source/browser-test-run';

const testFiles = ['tests/browser/grape.spec.ts', 'tests/browser/home.spec.ts'] as const;

test('a name picks its own file, and not every file in a folder with that name', () => {
  for (const name of ['home', 'home.spec.ts', 'tests/browser/home.spec.ts']) {
    expect(chosenTestFiles([name], testFiles)).toEqual({
      files: ['tests/browser/home.spec.ts'],
      problems: [],
    });
  }
  expect(chosenTestFiles([], testFiles).files).toEqual(testFiles);
});

test('a name without a file lists the ones that exist', () => {
  expect(chosenTestFiles(['grape', 'vine'], testFiles).problems).toEqual([
    'vine is not a browser test, choose from grape, home',
  ]);
});

test('the pattern of a file matches the end of its path and nothing else', () => {
  const pattern = new RegExp(filePattern('tests/browser/home.spec.ts'), 'u');
  expect(pattern.test('/home/someone/shop/tests/browser/home.spec.ts')).toBe(true);
  expect(pattern.test('/home/someone/shop/tests/browser/home-spec.ts')).toBe(false);
  expect(pattern.test('/home/someone/shop/tests/browser/grape.spec.ts')).toBe(false);
});

test('the names come first and everything from the first option on goes to Playwright', () => {
  expect(splitArguments(['home', '-g', 'grape'])).toEqual({
    names: ['home'],
    options: ['-g', 'grape'],
  });
  expect(splitArguments(['home', 'grape'])).toEqual({ names: ['home', 'grape'], options: [] });
});

test('a project tells its engine, from its own options, the shared ones, or its device', () => {
  const projects = [
    { name: 'desktop' },
    { name: 'iphone', use: { browserName: 'webkit' } },
    { name: 'ipad', use: { defaultBrowserType: 'webkit' } },
  ];
  expect(browserProjects({ projects }).map(({ engine }) => engine)).toEqual([
    'chromium',
    'webkit',
    'webkit',
  ]);
  expect(browserProjects({ projects, use: { browserName: 'firefox' } })).toEqual([
    { engine: 'firefox', name: 'desktop' },
    { engine: 'webkit', name: 'iphone' },
    { engine: 'firefox', name: 'ipad' },
  ]);
});

test('an option of the caller wins over the one the command would add', () => {
  expect(withDefaultOptions([])).toEqual(['--max-failures=10', '--reporter=dot']);
  expect(withDefaultOptions(['--reporter', 'list'])).toEqual([
    '--max-failures=10',
    '--reporter',
    'list',
  ]);
  const projects = [{ engine: 'chromium', name: 'desktop' }];
  expect(withProjects([], projects)).toEqual(['--project=desktop']);
  expect(withProjects(['--project=phone'], projects)).toEqual(['--project=phone']);
});
