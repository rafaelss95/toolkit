import { join } from 'node:path';
import type { ProjectScripts } from '#source/checks/project-program';
import { readSourceTexts } from '#source/checks/files';
import { projectScripts } from '#source/checks/project-program';
import { writeTree } from '#tests/temporary-files';

export function typedTreeProblems(
  files: Readonly<Record<string, string>>,
  problemsOf: (project: ProjectScripts) => ReadonlyArray<string>,
): ReadonlyArray<string> {
  const root = writeTree({
    'tsconfig.json': JSON.stringify({
      compilerOptions: { lib: ['es2022'], paths: { '#*': ['./*'] }, strict: true, types: [] },
      include: ['*.ts'],
    }),
    ...files,
  });
  const project = projectScripts(root, readSourceTexts(root));
  return problemsOf(project).map((problem) => problem.replace(join(root, '/'), ''));
}
