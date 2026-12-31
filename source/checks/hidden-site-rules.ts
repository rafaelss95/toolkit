import type { BuiltFile } from '#source/checks/built-file-rules';
import { isHtmlFile } from '#source/checks/file-kinds';

const CLOSED_SITE_PATTERN = /^disallow:\s*\/\s*$/imu;
const HEADER_PATTERN = /^\s+x-robots-tag:.*\bnoindex\b/imu;
const META_PATTERN = /<meta\b[^>]*>/giu;
const HIDDEN_CONTENT_PATTERN = /\bcontent=["'][^"']*\bnoindex\b/iu;
const ROBOTS_NAME_PATTERN = /\bname=["']robots["']/iu;
const siteFiles = [
  { path: '_headers', pattern: HEADER_PATTERN, text: 'X-Robots-Tag: noindex, nofollow' },
  { path: 'robots.txt', pattern: CLOSED_SITE_PATTERN, text: 'Disallow: /' },
] as const;

export function hiddenSiteProblems(files: ReadonlyArray<BuiltFile>): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { path, pattern, text } of siteFiles) {
    const file = files.find((candidate) => candidate.path === path);
    if (file == null) {
      problems.push(`${path} is missing from the build, so search engines could list the site`);
    } else if (!pattern.test(file.read().toString('utf8'))) {
      problems.push(`${path} does not say "${text}", so search engines could list the site`);
    }
  }
  for (const { path, read } of files) {
    if (!isHtmlFile(path) || isPageHidden(read().toString('utf8'))) {
      continue;
    }
    problems.push(
      `${path} has no <meta content="noindex, nofollow" name="robots">, so search engines could list it`,
    );
  }
  return problems;
}

function isPageHidden(page: string): boolean {
  return Array.from(page.matchAll(META_PATTERN), ([tag]) => tag).some(
    (tag) => ROBOTS_NAME_PATTERN.test(tag) && HIDDEN_CONTENT_PATTERN.test(tag),
  );
}
