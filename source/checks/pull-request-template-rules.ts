import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isAstroFile } from '#source/checks/file-kinds';

const relativeTemplatePath = '.github/pull_request_template.md';
const BEFORE_AFTER_PATTERN = /\|\s*Before\s*\|\s*After\s*\|/u;

export function pullRequestTemplateProblems(
  root: string,
  filePaths: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const templatePath = join(root, relativeTemplatePath);
  if (
    !filePaths.some((filePath) => isAstroFile(filePath)) ||
    (existsSync(templatePath) && BEFORE_AFTER_PATTERN.test(readFileSync(templatePath, 'utf8')))
  ) {
    return [];
  }
  return [
    `${relativeTemplatePath} must ask for pictures before and after, copy it from templates of @rafaelss95/toolkit`,
  ];
}
