const ROBOTS_PATH = '/robots.txt';
const LOCATION_PATTERN = /<loc>\s*([^<]+?)\s*<\/loc>/gu;
const SITEMAP_LINE_PATTERN = /^sitemap:\s*(\S+)\s*$/imu;

export async function searchFileProblems(
  siteAddress: string,
  indexedPaths: ReadonlyArray<string>,
): Promise<ReadonlyArray<string>> {
  const robots = await siteText(siteAddress, ROBOTS_PATH);
  if (robots == null) {
    return [`${ROBOTS_PATH} is missing`];
  }
  const [, sitemapAddress = ''] = SITEMAP_LINE_PATTERN.exec(robots) ?? [];
  if (!URL.canParse(sitemapAddress)) {
    return [`${ROBOTS_PATH} must name the whole address of the sitemap`];
  }
  const listedPaths = await sitemapPaths(siteAddress, new URL(sitemapAddress).pathname);
  if (listedPaths == null) {
    return [`${ROBOTS_PATH} names the sitemap ${sitemapAddress}, which the site does not have`];
  }
  return indexedPaths.flatMap((path) =>
    listedPaths.includes(path) ? [] : [`the sitemap does not list ${path}`],
  );
}

async function sitemapPaths(
  siteAddress: string,
  path: string,
  openedPaths: ReadonlyArray<string> = [],
): Promise<ReadonlyArray<string> | null> {
  const text = openedPaths.includes(path) ? null : await siteText(siteAddress, path);
  if (text == null) {
    return null;
  }
  const paths: string[] = [];
  for (const [, address = ''] of text.matchAll(LOCATION_PATTERN)) {
    const { pathname } = new URL(address, siteAddress);
    if (!text.includes('<sitemapindex')) {
      paths.push(pathname);
      continue;
    }
    const innerPaths = await sitemapPaths(siteAddress, pathname, [openedPaths, path].flat());
    paths.push(...(innerPaths ?? []));
  }
  return paths;
}

async function siteText(siteAddress: string, path: string): Promise<string | null> {
  const response = await fetch(new URL(path, siteAddress));
  return response.ok ? response.text() : null;
}
