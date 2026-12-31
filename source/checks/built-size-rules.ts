import { gzipSync } from 'node:zlib';
import typescript from 'typescript';
import type { BuiltFile } from '#source/checks/built-file-rules';
import type { HtmlTag } from '#source/checks/html-tags';
import type { SizeLimit } from '#source/configuration';
import { isScriptFile } from '#source/checks/file-kinds';
import { htmlTags } from '#source/checks/html-tags';
import { parsedSource } from '#source/checks/syntax-tree';

const ADDRESS_PATTERN = /^(?:\.{0,2}\/|[a-z]+:)/iu;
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

function importedAddresses({ path, read }: BuiltFile): ReadonlyArray<string> {
  return parsedSource(path, read().toString('utf8')).statements.flatMap((statement) =>
    (typescript.isImportDeclaration(statement) || typescript.isExportDeclaration(statement)) &&
    statement.moduleSpecifier != null &&
    typescript.isStringLiteral(statement.moduleSpecifier)
      ? [statement.moduleSpecifier.text].filter((address) => ADDRESS_PATTERN.test(address))
      : [],
  );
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
    const path = sitePath(loadedScript(tag), addressPath(file.path));
    if (path != null) {
      paths.add(path);
    }
  }
  const scripts = scriptsByAddress(files);
  for (const path of paths) {
    const script = scripts.get(path);
    for (const address of script == null ? [] : importedAddresses(script)) {
      const imported = sitePath(address, path);
      if (imported != null && scripts.has(imported)) {
        paths.add(imported);
      }
    }
  }
  return paths;
}

function scriptsByAddress(files: ReadonlyArray<BuiltFile>): ReadonlyMap<string, BuiltFile> {
  const scripts = new Map<string, BuiltFile>();
  for (const script of files) {
    if (!isScriptFile(script.path)) {
      continue;
    }
    scripts.set(addressPath(script.path), script);
  }
  return scripts;
}

function sitePath(address: string | null, from: string): string | null {
  const url = address == null ? null : URL.parse(address, `${SITE_ORIGIN}${from}`);
  return url?.origin === SITE_ORIGIN ? url.pathname : null;
}
