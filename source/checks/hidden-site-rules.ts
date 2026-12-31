import type { BuiltFile } from '#source/checks/built-file-rules';
import { isHtmlFile } from '#source/checks/file-kinds';
import { htmlTags } from '#source/checks/html-tags';

const AGENT_FIELD = 'user-agent';
const COMMENT_PATTERN = /#.*$/gmu;
const EVERY_PAGE = '/*';
const EVERY_ROBOT = '*';
const FIELD_PATTERN = /^\s*(?<name>[\w-]+)\s*:\s*(?<value>.*?)\s*$/u;
const groupFields = new Set<string>(['allow', 'disallow', AGENT_FIELD]);
const HEADER_COMMENT_PATTERN = /^\s*#.*$/gmu;
const HEADER_PATTERN = /^\s+x-robots-tag\s*:.*\bnoindex\b/iu;
const HIDDEN_CONTENT_PATTERN = /\bnoindex\b/iu;
const INDENT_PATTERN = /^\s/u;
const siteFiles = [
  { isClosed: isEveryPageHidden, path: '_headers', text: 'X-Robots-Tag: noindex, nofollow' },
  { isClosed: isEveryRobotRefused, path: 'robots.txt', text: 'Disallow: /' },
] as const;

export function hiddenSiteProblems(files: ReadonlyArray<BuiltFile>): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { isClosed, path, text } of siteFiles) {
    const file = files.find((candidate) => candidate.path === path);
    if (file == null) {
      problems.push(`${path} is missing from the build, so search engines could list the site`);
    } else if (!isClosed(file.read().toString('utf8'))) {
      problems.push(
        `${path} does not say "${text}" for the whole site, so search engines could list it`,
      );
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

function isEveryPageHidden(headers: string): boolean {
  let route = '';
  for (const line of headers.replaceAll(HEADER_COMMENT_PATTERN, '').split('\n')) {
    if (route === EVERY_PAGE && HEADER_PATTERN.test(line)) {
      return true;
    }
    if (line.trim().length > 0 && !INDENT_PATTERN.test(line)) {
      route = line.trim();
    }
  }
  return false;
}

function isEveryRobotRefused(robots: string): boolean {
  const groups = robotGroups(robots);
  return (
    groups.some((fields) =>
      fields.some(({ name, value }) => name === AGENT_FIELD && value === EVERY_ROBOT),
    ) && groups.every((fields) => isSiteRefused(fields))
  );
}

function isPageHidden(page: string): boolean {
  return htmlTags(page).some(
    ({ attributes, name }) =>
      name === 'meta' &&
      attributes.get('name')?.toLowerCase() === 'robots' &&
      HIDDEN_CONTENT_PATTERN.test(attributes.get('content') ?? ''),
  );
}

function isSiteRefused(fields: ReadonlyArray<RobotField>): boolean {
  return (
    fields.some(({ name, value }) => name === 'disallow' && value === '/') &&
    !fields.some(({ name, value }) => name === 'allow' && value.length > 0)
  );
}

function robotFields(robots: string): ReadonlyArray<RobotField> {
  const lines = robots.replaceAll(COMMENT_PATTERN, '').split('\n');
  return lines.flatMap((line) => {
    const { name, value = '' } = FIELD_PATTERN.exec(line)?.groups ?? {};
    const field = name?.toLowerCase() ?? '';
    return groupFields.has(field) ? [{ name: field, value }] : [];
  });
}

function robotGroups(robots: string): ReadonlyArray<ReadonlyArray<RobotField>> {
  const groups: RobotField[][] = [];
  let previousName = '';
  for (const field of robotFields(robots)) {
    if (field.name === AGENT_FIELD && previousName !== AGENT_FIELD) {
      groups.push([]);
    }
    groups.at(-1)?.push(field);
    previousName = field.name;
  }
  return groups;
}

type RobotField = { name: string; value: string };
