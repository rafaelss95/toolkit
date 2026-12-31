import { expect, test } from 'vitest';
import { hiddenSiteProblems } from '#source/checks/hidden-site-rules';

const hiddenSite = {
  _headers: '/*\n  X-Robots-Tag: noindex, nofollow\n',
  'guest/index.html': "<meta name='robots' content='noindex'>",
  'index.html': '<meta content="noindex, nofollow" name="robots" />',
  'robots.txt': 'User-agent: *\nDisallow: /\n',
};

function problemsOf(contents: Readonly<Record<string, string>>): ReadonlyArray<string> {
  return hiddenSiteProblems(
    Object.entries(contents).map(([path, text]) => ({ path, read: () => Buffer.from(text) })),
  );
}

test('a site that tells every search engine to stay away passes', () => {
  expect(problemsOf(hiddenSite)).toStrictEqual([]);
});

test.each([
  { 'index.html': '<meta name=robots content=noindex>' },
  {
    'robots.txt': '# Private\nUser-agent: ExampleBot\n\nUser-agent: *\nDisallow: / # all\nAllow:\n',
  },
  {
    _headers: '/assets/*\n  Cache-Control: max-age=60\n\n/*\n# Private\n  X-Robots-Tag: noindex\n',
  },
])('another way to say the same passes: %o', (changed) => {
  expect(problemsOf({ ...hiddenSite, ...changed })).toStrictEqual([]);
});

test.each([
  { 'index.html': '<!-- <meta content="noindex" name="robots"> -->' },
  { 'index.html': '<meta content="noindex" data-name="robots">' },
  { 'robots.txt': 'User-agent: ExampleBot\nDisallow: /\nUser-agent: *\nAllow: /\n' },
  { 'robots.txt': 'User-agent: *\nDisallow: /\nUser-agent: ExampleBot\nDisallow:\n' },
  { 'robots.txt': 'User-agent: ExampleBot\nDisallow: /\n' },
  { _headers: '/admin/*\n  X-Robots-Tag: noindex, nofollow\n' },
])('a rule for a part of the site, or one that is not read, fails: %o', (changed) => {
  expect(problemsOf({ ...hiddenSite, ...changed })).toHaveLength(1);
});

test('each file that lets a search engine in fails', () => {
  expect(
    problemsOf({
      _headers: '/*\n  X-Frame-Options: DENY\n',
      'index.html': '<meta name="robots"><meta content="noindex" name="other">',
      'robots.txt': 'User-agent: *\nDisallow: /private\n',
    }),
  ).toStrictEqual([
    '_headers does not say "X-Robots-Tag: noindex, nofollow" for the whole site, so search engines could list it',
    'robots.txt does not say "Disallow: /" for the whole site, so search engines could list it',
    'index.html has no <meta content="noindex, nofollow" name="robots">, so search engines could list it',
  ]);
  expect(problemsOf({})).toStrictEqual([
    '_headers is missing from the build, so search engines could list the site',
    'robots.txt is missing from the build, so search engines could list the site',
  ]);
});
