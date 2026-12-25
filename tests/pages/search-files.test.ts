import { expect, test } from 'vitest';
import { searchFileProblems } from '#source/pages/search-files';
import { fixtureSite } from '#tests/pages/fixture-site';

const ROBOTS_TEXT = 'User-agent: *\nAllow: /\n\nSitemap: https://grapes.example/sitemap.xml\n';

test('every page that search engines may read is in the sitemap', async () => {
  const siteAddress = await fixtureSite({
    '/robots.txt': textFile(ROBOTS_TEXT),
    '/sitemap.xml': textFile(
      '<urlset><url><loc>https://grapes.example/</loc></url><url><loc> https://grapes.example/ripe/ </loc></url></urlset>',
    ),
  });
  await expect(searchFileProblems(siteAddress, ['/', '/ripe/'])).resolves.toStrictEqual([]);
  await expect(searchFileProblems(siteAddress, ['/', '/sour/'])).resolves.toStrictEqual([
    'the sitemap does not list /sour/',
  ]);
});

test('a sitemap that only lists other sitemaps is followed, also when it lists itself', async () => {
  const siteAddress = await fixtureSite({
    '/pages.xml': textFile('<urlset><url><loc>https://grapes.example/</loc></url></urlset>'),
    '/robots.txt': textFile(ROBOTS_TEXT),
    '/sitemap.xml': textFile(
      '<sitemapindex><sitemap><loc>https://grapes.example/pages.xml</loc></sitemap><sitemap><loc>https://grapes.example/missing.xml</loc></sitemap><sitemap><loc>https://grapes.example/sitemap.xml</loc></sitemap></sitemapindex>',
    ),
  });
  await expect(searchFileProblems(siteAddress, ['/'])).resolves.toStrictEqual([]);
});

test('a missing file says which one', async () => {
  await expect(searchFileProblems(await fixtureSite({}), ['/'])).resolves.toStrictEqual([
    '/robots.txt is missing',
  ]);
  const withoutSitemapLine = await fixtureSite({ '/robots.txt': textFile('User-agent: *\n') });
  await expect(searchFileProblems(withoutSitemapLine, ['/'])).resolves.toStrictEqual([
    '/robots.txt must name the whole address of the sitemap',
  ]);
  const withoutSitemap = await fixtureSite({ '/robots.txt': textFile(ROBOTS_TEXT) });
  await expect(searchFileProblems(withoutSitemap, ['/'])).resolves.toStrictEqual([
    '/robots.txt names the sitemap https://grapes.example/sitemap.xml, which the site does not have',
  ]);
});

function textFile(body: string): TextFile {
  return { body, type: 'text/plain' };
}

type TextFile = { body: string; type: string };
