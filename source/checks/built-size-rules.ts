import { gzipSync } from 'node:zlib';
import type { BuiltFile } from '#source/checks/built-file-rules';
import type { SizeLimit } from '#source/configuration';

const BYTES_PER_KILOBYTE = 1024;
const PAGE_SCRIPT_PATTERN = /\b(?:href|src)=["']\/(?<path>[^"'/][^"']*\.js)["']/gu;
const REGULAR_EXPRESSION_CHARACTERS = /[$()+.?[\\\]^{|}]/gu;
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
      if (!scripts.has(path) && !patterns.some((pattern) => pattern.test(path))) {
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

function filePattern(name: string): RegExp {
  const escaped = name.replaceAll(REGULAR_EXPRESSION_CHARACTERS, String.raw`\$&`);
  return new RegExp(`^${escaped.replaceAll(WILDCARD_PATTERN, '[^/]*')}$`, 'u');
}

function pageScripts(files: ReadonlyArray<BuiltFile>, page: string | null): ReadonlySet<string> {
  const text =
    files
      .find(({ path }) => path === page)
      ?.read()
      .toString('utf8') ?? '';
  return new Set(
    Array.from(text.matchAll(PAGE_SCRIPT_PATTERN), ({ groups }) => groups?.path ?? ''),
  );
}
