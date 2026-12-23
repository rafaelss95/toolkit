import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { configurationAt } from '#source/configuration';
import { gitText } from '#source/file-identities';

const attributesFileName = '.gitattributes';
const generatedAttributes = '-merge linguist-generated';
const screenshotFolder = 'tests/screenshots/';

export function generatedAttributeProblems(root: string): ReadonlyArray<string> {
  const files = configurationAt(root).generatedFiles.flatMap((output) => output.files);
  const trackedFiles = files.filter((file) => !isIgnored(root, file));
  if (existsSync(join(root, screenshotFolder))) {
    trackedFiles.push(screenshotFolder);
  }
  const attributesPath = join(root, attributesFileName);
  const lines = new Set(
    existsSync(attributesPath) ? readFileSync(attributesPath, 'utf8').split('\n') : [],
  );
  const problems: string[] = [];
  for (const file of trackedFiles) {
    const line = `${file.endsWith('/') ? `${file}**` : file} ${generatedAttributes}`;
    if (lines.has(line)) {
      continue;
    }
    problems.push(`${attributesFileName} does not mark ${file} as generated, add "${line}"`);
  }
  return problems;
}

function isIgnored(root: string, path: string): boolean {
  return gitText(root, ['check-ignore', '--no-index', path]) != null;
}
