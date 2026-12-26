import { constantCaseProblems } from '#source/checks/constant-case-rules';
import { readSourceTexts } from '#source/checks/files';
import { projectScripts } from '#source/checks/project-program';
import { textComparisonProblems } from '#source/checks/text-comparison-rules';

export function typedProblems(root: string): ReadonlyArray<string> {
  const project = projectScripts(root, readSourceTexts(root));
  return [constantCaseProblems(project), textComparisonProblems(project)].flat();
}
