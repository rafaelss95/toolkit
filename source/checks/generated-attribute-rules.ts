import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { configurationAt } from '#source/configuration';
import { gitText } from '#source/file-identities';
import { hasSavedScreenshots, SCREENSHOT_FOLDER } from '#source/screenshot-report';

const ATTRIBUTES_FILE_NAME = '.gitattributes';
const GENERATED_ATTRIBUTES = '-merge linguist-generated';

export function generatedAttributeProblems(root: string): ReadonlyArray<string> {
  const files = configurationAt(root).generatedFiles.flatMap((output) => output.files);
  const trackedFiles = files.filter((file) => !isIgnored(root, file));
  if (hasSavedScreenshots(root)) {
    trackedFiles.push(`${SCREENSHOT_FOLDER}/`);
  }
  const attributesPath = join(root, ATTRIBUTES_FILE_NAME);
  const lines = new Set(
    existsSync(attributesPath) ? readFileSync(attributesPath, 'utf8').split('\n') : [],
  );
  const problems: string[] = [];
  for (const file of trackedFiles) {
    const line = `${file.endsWith('/') ? `${file}**` : file} ${GENERATED_ATTRIBUTES}`;
    if (lines.has(line)) {
      continue;
    }
    problems.push(`${ATTRIBUTES_FILE_NAME} does not mark ${file} as generated, add "${line}"`);
  }
  return problems;
}

function isIgnored(root: string, path: string): boolean {
  return gitText(root, ['check-ignore', '--no-index', path]) != null;
}
