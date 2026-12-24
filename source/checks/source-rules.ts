import type { ScriptSection } from '#source/checks/astro-sections';
import type { SourceText } from '#source/checks/files';
import { abbreviationProblems } from '#source/checks/abbreviation-rules';
import { aliasProblems } from '#source/checks/alias-rules';
import { styleSections } from '#source/checks/astro-sections';
import {
  blankLineAfterImportProblems,
  blankLineBetweenMemberProblems,
  blankLineInsideFunctionProblems,
  constGapProblems,
  formatterBlankLineProblems,
} from '#source/checks/blank-line-rules';
import { booleanPrefixProblems } from '#source/checks/boolean-prefix-rules';
import { breakpointFileProblems } from '#source/checks/breakpoint-rules';
import { browserStorageProblems } from '#source/checks/browser-storage-rules';
import { browserTestProblems } from '#source/checks/browser-test-rules';
import { buttonOrderProblems } from '#source/checks/button-order-rules';
import { classProblems } from '#source/checks/class-rules';
import { comparatorProblems } from '#source/checks/comparator-rules';
import { componentDialogProblems } from '#source/checks/component-dialog-rules';
import { componentLengthProblems } from '#source/checks/component-length-rules';
import { componentPropProblems } from '#source/checks/component-prop-rules';
import { conditionProblems } from '#source/checks/condition-rules';
import { controlFlowProblems } from '#source/checks/control-flow-rules';
import { conventionProblems } from '#source/checks/convention-rules';
import { copyNumberProblems } from '#source/checks/copy-number-rules';
import { copyProblems } from '#source/checks/copy-rules';
import { missingKeyframeNames } from '#source/checks/css-rules';
import { formatterCssProblems } from '#source/checks/css-spacing-rules';
import { cssVariableProblems } from '#source/checks/css-variable-rules';
import { folderDepthProblems } from '#source/checks/depth-rules';
import { dialogTitleProblems } from '#source/checks/dialog-title-rules';
import { emptyResultProblems } from '#source/checks/empty-result-rules';
import { enumMapProblems } from '#source/checks/enum-map-rules';
import { errorProblems } from '#source/checks/error-rules';
import { fileExtensionProblems } from '#source/checks/file-extension-rules';
import {
  isAstroFile,
  isCssFile,
  isMarkupFile,
  isModuleImportFile,
} from '#source/checks/file-kinds';
import { filenameProblems } from '#source/checks/filename-rules';
import { readSourceTexts } from '#source/checks/files';
import { flakyTestProblems } from '#source/checks/flaky-test-rules';
import { formatterOptionProblems } from '#source/checks/formatter-rules';
import { functionStyleProblems } from '#source/checks/function-style-rules';
import { generatedAttributeProblems } from '#source/checks/generated-attribute-rules';
import { hexColorProblems } from '#source/checks/hex-color-rules';
import { hrefProblems } from '#source/checks/href-rules';
import { identifierProblems } from '#source/checks/identifier-rules';
import { importPathProblems } from '#source/checks/import-path-rules';
import { importCycleProblems, relativeImportProblems } from '#source/checks/import-rules';
import { keyNumberProblems } from '#source/checks/key-number-rules';
import { labelProblems } from '#source/checks/label-rules';
import { languageProblems } from '#source/checks/language-rules';
import { listParameterProblems } from '#source/checks/list-parameter-rules';
import { markupProblems } from '#source/checks/markup-rules';
import { nativeControlProblems } from '#source/checks/native-control-rules';
import { oxlintConfigurationProblems } from '#source/checks/oxlint-rules';
import { packageProblems } from '#source/checks/package-rules';
import { pageCoverageProblems } from '#source/checks/page-coverage-rules';
import { partNameProblems } from '#source/checks/part-name-rules';
import { pluralProblems } from '#source/checks/plural-rules';
import { polarityScriptProblems, polarityStyleProblems } from '#source/checks/polarity-rules';
import { proseProblems } from '#source/checks/prose-rules';
import { pullRequestTemplateProblems } from '#source/checks/pull-request-template-rules';
import { quantityNameProblems } from '#source/checks/quantity-rules';
import { quoteProblems } from '#source/checks/quote-rules';
import { referenceProblems } from '#source/checks/reference-rules';
import { regularExpressionProblems } from '#source/checks/regular-expression-rules';
import { renderProblems } from '#source/checks/render-rules';
import { repositoryProblems } from '#source/checks/repository-rules';
import { scriptElementProblems } from '#source/checks/script-element-rules';
import { submitButtonProblems } from '#source/checks/submit-button-rules';
import { svgProblems } from '#source/checks/svg-rules';
import { switchCaseBraceProblems } from '#source/checks/switch-case-rules';
import { parsedSource, scriptTexts } from '#source/checks/syntax-tree';
import { testConfigurationProblems } from '#source/checks/test-configuration-rules';
import { testCopyProblems } from '#source/checks/test-copy-rules';
import { testFileProblems, testRunnerProblems } from '#source/checks/test-file-rules';
import { themeProblems } from '#source/checks/theme-rules';
import { tokenNameProblems } from '#source/checks/token-name-rules';
import { typescriptProblems } from '#source/checks/typescript-rules';
import { valueProblems } from '#source/checks/value-rules';
import { vocabularyProblems } from '#source/checks/vocabulary-rules';
import { workflowProblems } from '#source/checks/workflow-rules';

export function checkSourceRules(root: string): ReadonlyArray<string> {
  const sourceTexts = readSourceTexts(root);
  const filePaths = sourceTexts.map(({ filePath }) => filePath);
  const styles: string[] = [];
  const problems = [
    oxlintConfigurationProblems(root),
    breakpointFileProblems(sourceTexts),
    componentLengthProblems(root, sourceTexts),
    importCycleProblems(root, sourceTexts),
    importPathProblems(root),
    copyProblems(root, sourceTexts),
    identifierProblems(sourceTexts),
    cssVariableProblems(sourceTexts),
    dialogTitleProblems(sourceTexts),
    generatedAttributeProblems(root),
    hexColorProblems(root, sourceTexts),
    folderDepthProblems(root, filePaths),
    filenameProblems(root, filePaths),
    pageCoverageProblems(root, sourceTexts),
    partNameProblems(sourceTexts),
    pullRequestTemplateProblems(root, filePaths),
    repositoryProblems(root, sourceTexts),
    testCopyProblems(sourceTexts),
    testFileProblems(root, filePaths),
    tokenNameProblems(root, sourceTexts),
  ].flat();
  for (const file of sourceTexts) {
    problems.push(...fileProblems(root, file));
    styles.push(...styleTexts(file));
  }
  for (const name of missingKeyframeNames(styles.join('\n'))) {
    problems.push(`CSS animation ${name} has no keyframes`);
  }
  return problems;
}

function fileProblems(root: string, { filePath, text }: SourceText): ReadonlyArray<string> {
  return [
    isModuleImportFile(filePath) ? relativeImportProblems(filePath, text) : [],
    abbreviationProblems(filePath, text),
    blankLineAfterImportProblems(filePath, text),
    blankLineBetweenMemberProblems(filePath, text),
    blankLineInsideFunctionProblems(filePath, text),
    formatterBlankLineProblems(filePath, text),
    formatterCssProblems(filePath, text),
    formatterOptionProblems(filePath, text),
    browserStorageProblems(root, filePath, text),
    browserTestProblems(filePath, text),
    buttonOrderProblems(filePath, text),
    classProblems(filePath, text),
    componentDialogProblems(filePath, text),
    componentPropProblems(filePath, text),
    constGapProblems(filePath, text),
    fileExtensionProblems(filePath, text),
    flakyTestProblems(filePath, text),
    hrefProblems(filePath, text),
    keyNumberProblems(root, filePath, text),
    labelProblems(filePath, text),
    languageProblems(filePath, text),
    markupProblems(filePath, text),
    nativeControlProblems(root, filePath, text),
    packageProblems(filePath, text),
    proseProblems(filePath, text),
    quoteProblems(filePath, text),
    referenceProblems(filePath, text),
    renderProblems(filePath, text),
    scriptElementProblems(root, filePath, text),
    submitButtonProblems(filePath, text),
    svgProblems(root, filePath, text),
    switchCaseBraceProblems(filePath, text),
    testRunnerProblems(filePath, text),
    themeProblems(filePath, text),
    vocabularyProblems(filePath, text),
    workflowProblems(filePath, text),
    isCssFile(filePath) || isMarkupFile(filePath) ? polarityStyleProblems(filePath, text) : [],
    scriptTexts(filePath, text).flatMap((script) => scriptProblems(filePath, script)),
  ].flat();
}

function scriptProblems(filePath: string, { kind, text }: ScriptSection): ReadonlyArray<string> {
  const source = parsedSource(filePath, text, kind);
  return [
    aliasProblems(filePath, source),
    booleanPrefixProblems(filePath, source),
    comparatorProblems(filePath, source),
    conditionProblems(filePath, source),
    controlFlowProblems(filePath, source),
    copyNumberProblems(filePath, source),
    conventionProblems(filePath, source),
    emptyResultProblems(filePath, source),
    enumMapProblems(filePath, source),
    errorProblems(filePath, source),
    functionStyleProblems(filePath, source),
    listParameterProblems(filePath, source),
    pluralProblems(filePath, source),
    polarityScriptProblems(filePath, source),
    quantityNameProblems(filePath, source),
    regularExpressionProblems(filePath, source),
    testConfigurationProblems(filePath, source),
    typescriptProblems(filePath, source),
    valueProblems(filePath, source),
  ].flat();
}

function styleTexts({ filePath, text }: SourceText): ReadonlyArray<string> {
  if (isCssFile(filePath)) {
    return [text];
  }
  return isAstroFile(filePath) ? styleSections(text) : [];
}
