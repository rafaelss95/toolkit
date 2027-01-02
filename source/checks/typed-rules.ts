import { arrowBraceProblems } from '#source/checks/arrow-brace-rules';
import { collectionProblems } from '#source/checks/collection-rules';
import { constantCaseProblems } from '#source/checks/constant-case-rules';
import { readSourceTexts } from '#source/checks/files';
import { listCopyProblems } from '#source/checks/list-copy-rules';
import { listNameProblems } from '#source/checks/list-name-rules';
import { listSearchProblems } from '#source/checks/list-search-rules';
import { projectScripts } from '#source/checks/project-program';
import { textComparisonProblems } from '#source/checks/text-comparison-rules';
import { textConversionProblems } from '#source/checks/text-conversion-rules';

export function typedProblems(root: string): ReadonlyArray<string> {
  const project = projectScripts(root, readSourceTexts(root));
  return [
    arrowBraceProblems(project),
    collectionProblems(project),
    constantCaseProblems(project),
    listCopyProblems(project),
    listNameProblems(project),
    listSearchProblems(project),
    textComparisonProblems(project),
    textConversionProblems(project),
  ].flat();
}
