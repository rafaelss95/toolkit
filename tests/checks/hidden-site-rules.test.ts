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

test('each file that lets a search engine in fails', () => {
  expect(
    problemsOf({
      _headers: '/*\n  X-Frame-Options: DENY\n',
      'index.html': '<meta name="robots"><meta content="noindex" name="other">',
      'robots.txt': 'User-agent: *\nDisallow: /private\n',
    }),
  ).toStrictEqual([
    '_headers does not say "X-Robots-Tag: noindex, nofollow", so search engines could list the site',
    'robots.txt does not say "Disallow: /", so search engines could list the site',
    'index.html has no <meta content="noindex, nofollow" name="robots">, so search engines could list it',
  ]);
  expect(problemsOf({})).toStrictEqual([
    '_headers is missing from the build, so search engines could list the site',
    'robots.txt is missing from the build, so search engines could list the site',
  ]);
});
