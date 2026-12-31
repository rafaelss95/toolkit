import { gzipSync } from 'node:zlib';
import type { BuiltFile } from '#source/checks/built-file-rules';
import type { HtmlTag } from '#source/checks/html-tags';
import type { SizeLimit } from '#source/configuration';
import { htmlTags } from '#source/checks/html-tags';

const BYTES_PER_KILOBYTE = 1024;
const REGULAR_EXPRESSION_CHARACTERS = /[$()+.?[\\\]^{|}]/gu;
const SITE_ORIGIN = 'https://site.invalid';
const SPACE_PATTERN = /\s+/u;
const WILDCARD_PATTERN = /\*+/gu;

export function builtSizeProblems(
  files: ReadonlyArray<BuiltFile>,
  limits: ReadonlyArray<SizeLimit>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { files: names, kilobytes, name, page } of limits) {
    const patterns = names.map((pattern) => filePattern(pattern));
    const scripts = pageScripts(files, page);
    let size = 0;
    let fileCount = 0;
    for (const { path, read } of files) {
      if (!scripts.has(addressPath(path)) && !patterns.some((pattern) => pattern.test(path))) {
        continue;
      }
      size += gzipSync(read()).length;
      fileCount += 1;
    }
    const sentKilobytes = Math.ceil(size / BYTES_PER_KILOBYTE);
    if (fileCount === 0) {
      problems.push(`${name} is not in the build, so its size has no limit`);
    } else if (sentKilobytes > kilobytes) {
      problems.push(
        `${name} takes ${String(sentKilobytes)} kilobytes compressed, more than ${String(kilobytes)}`,
      );
    }
  }
  return problems;
}

function addressPath(path: string): string {
  const url = new URL(SITE_ORIGIN);
  url.pathname = path;
  return url.pathname;
}

function filePattern(name: string): RegExp {
  const escaped = name.replaceAll(REGULAR_EXPRESSION_CHARACTERS, String.raw`\$&`);
  return new RegExp(`^${escaped.replaceAll(WILDCARD_PATTERN, '[^/]*')}$`, 'u');
}

function loadedScript({ attributes, name }: HtmlTag): string | null {
  if (name === 'script') {
    return attributes.get('src') ?? null;
  }
  const relations = (attributes.get('rel') ?? '').toLowerCase().split(SPACE_PATTERN);
  const isScriptLink =
    relations.includes('modulepreload') ||
    (relations.includes('preload') && attributes.get('as') === 'script');
  return name === 'link' && isScriptLink ? (attributes.get('href') ?? null) : null;
}

function pageScripts(files: ReadonlyArray<BuiltFile>, page: string | null): ReadonlySet<string> {
  const file = files.find(({ path }) => path === page);
  const paths = new Set<string>();
  if (file == null) {
    return paths;
  }
  for (const tag of htmlTags(file.read().toString('utf8'))) {
    const address = loadedScript(tag);
    const url = address == null ? null : URL.parse(address, `${SITE_ORIGIN}/${file.path}`);
    if (url?.origin === SITE_ORIGIN) {
      paths.add(url.pathname);
    }
  }
  return paths;
}
