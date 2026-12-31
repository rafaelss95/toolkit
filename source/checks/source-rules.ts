import type { ScriptSection } from '#source/checks/astro-sections';
import type { SourceText } from '#source/checks/files';
import { abbreviationProblems } from '#source/checks/abbreviation-rules';
import { aliasProblems } from '#source/checks/alias-rules';
import { blankLineBetweenMemberProblems } from '#source/checks/blank-line-rules';
import { booleanPrefixProblems } from '#source/checks/boolean-prefix-rules';
import { breakpointFileProblems } from '#source/checks/breakpoint-rules';
import { browserStorageProblems } from '#source/checks/browser-storage-rules';
import { browserTestProblems } from '#source/checks/browser-test-rules';
import { buttonOrderProblems } from '#source/checks/button-order-rules';
import { centeredIconProblems } from '#source/checks/centered-icon-rules';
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
import { cssVariableProblems } from '#source/checks/css-variable-rules';
import { dashProblems } from '#source/checks/dash-rules';
import { folderDepthProblems } from '#source/checks/depth-rules';
import { dialogTitleProblems } from '#source/checks/dialog-title-rules';
import { docLinkProblems } from '#source/checks/doc-link-rules';
import { emptyResultProblems } from '#source/checks/empty-result-rules';
import { enumMapProblems } from '#source/checks/enum-map-rules';
import { errorProblems } from '#source/checks/error-rules';
import { fileExtensionProblems } from '#source/checks/file-extension-rules';
import {
  isCssFile,
  isMarkupFile,
  isModuleImportFile,
  relativePath,
} from '#source/checks/file-kinds';
import { filenameProblems } from '#source/checks/filename-rules';
import { readSourceTexts } from '#source/checks/files';
import { flakyTestProblems } from '#source/checks/flaky-test-rules';
import { formatterOptionProblems, formatterScriptProblems } from '#source/checks/formatter-rules';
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
import { lineEndingProblems } from '#source/checks/line-ending-rules';
import { listParameterProblems } from '#source/checks/list-parameter-rules';
import { markupProblems } from '#source/checks/markup-rules';
import { motionQueryProblems } from '#source/checks/motion-rules';
import { nativeControlProblems } from '#source/checks/native-control-rules';
import { oxlintConfigurationProblems } from '#source/checks/oxlint-rules';
import { packageProblems } from '#source/checks/package-rules';
import { pageCoverageProblems } from '#source/checks/page-coverage-rules';
import { partNameProblems } from '#source/checks/part-name-rules';
import { pluralProblems } from '#source/checks/plural-rules';
import { polarityScriptProblems, polarityStyleProblems } from '#source/checks/polarity-rules';
import { promiseProblems } from '#source/checks/promise-rules';
import { proseProblems } from '#source/checks/prose-rules';
import { pullRequestTemplateProblems } from '#source/checks/pull-request-template-rules';
import { quantityNameProblems } from '#source/checks/quantity-rules';
import { quoteProblems } from '#source/checks/quote-rules';
import { reexportProblems } from '#source/checks/reexport-rules';
import { referenceProblems } from '#source/checks/reference-rules';
import { regularExpressionProblems } from '#source/checks/regular-expression-rules';
import { renderProblems } from '#source/checks/render-rules';
import { repositoryProblems } from '#source/checks/repository-rules';
import { scriptElementProblems } from '#source/checks/script-element-rules';
import { secretFileProblems } from '#source/checks/secret-file-rules';
import { styleSources } from '#source/checks/style-sources';
import { submitButtonProblems } from '#source/checks/submit-button-rules';
import { svgProblems } from '#source/checks/svg-rules';
import { switchCaseBraceProblems } from '#source/checks/switch-case-rules';
import { parsedSource, scriptTexts } from '#source/checks/syntax-tree';
import { testConfigurationProblems } from '#source/checks/test-configuration-rules';
import { testCopyProblems } from '#source/checks/test-copy-rules';
import { testFileProblems, testRunnerProblems } from '#source/checks/test-file-rules';
import { testLookupProblems } from '#source/checks/test-lookup-rules';
import { textStyleProblems } from '#source/checks/text-style-rules';
import { themeProblems } from '#source/checks/theme-rules';
import { tokenNameProblems } from '#source/checks/token-name-rules';
import { typescriptProblems } from '#source/checks/typescript-rules';
import { valueProblems } from '#source/checks/value-rules';
import { vocabularyProblems } from '#source/checks/vocabulary-rules';
import { workflowProblems } from '#source/checks/workflow-rules';
import { configuration } from '#source/configuration';
import { encryptedPathsIn } from '#source/encrypted-files';

export function checkSourceRules(root: string): ReadonlyArray<string> {
  const sourceTexts = readSourceTexts(root);
  const filePaths = sourceTexts.map(({ filePath }) => filePath);
  const problems = [
    oxlintConfigurationProblems(root),
    breakpointFileProblems(sourceTexts),
    centeredIconProblems(sourceTexts, configuration().centeredIcons),
    componentLengthProblems(root, sourceTexts),
    importCycleProblems(root, sourceTexts),
    importPathProblems(root),
    copyProblems(root, sourceTexts),
    identifierProblems(sourceTexts),
    cssVariableProblems(sourceTexts),
    dialogTitleProblems(sourceTexts),
    docLinkProblems(root, sourceTexts),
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
    testLookupProblems(sourceTexts),
    tokenNameProblems(root, sourceTexts),
  ].flat();
  const encryptedPaths = encryptedPathsIn(
    root,
    filePaths.map((filePath) => relativePath(root, filePath)),
  );
  for (const file of sourceTexts) {
    const isEncrypted = encryptedPaths.has(relativePath(root, file.filePath));
    problems.push(...fileProblems(root, file), ...openFileProblems(root, file, isEncrypted));
  }
  const styles = styleSources(sourceTexts).map(({ text }) => text);
  for (const name of missingKeyframeNames(styles.join('\n'))) {
    problems.push(`CSS animation ${name} has no keyframes`);
  }
  return problems;
}

function fileProblems(root: string, { filePath, text }: SourceText): ReadonlyArray<string> {
  return [
    isModuleImportFile(filePath) ? relativeImportProblems(filePath, text) : [],
    abbreviationProblems(filePath, text),
    formatterOptionProblems(filePath, text),
    formatterScriptProblems(filePath, text),
    browserStorageProblems(root, filePath, text),
    browserTestProblems(filePath, text),
    buttonOrderProblems(filePath, text),
    classProblems(filePath, text),
    componentDialogProblems(filePath, text),
    componentPropProblems(filePath, text),
    fileExtensionProblems(filePath, text),
    flakyTestProblems(filePath, text),
    hrefProblems(filePath, text),
    keyNumberProblems(root, filePath, text),
    labelProblems(filePath, text),
    languageProblems(filePath, text),
    lineEndingProblems(filePath, text),
    markupProblems(filePath, text),
    nativeControlProblems(root, filePath, text),
    packageProblems(filePath, text),
    proseProblems(filePath, text),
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
    scriptTexts(filePath, text).flatMap((script) => scriptProblems(root, filePath, script)),
  ].flat();
}

function openFileProblems(
  root: string,
  file: SourceText,
  isEncrypted: boolean,
): ReadonlyArray<string> {
  return [
    dashProblems(file, isEncrypted),
    quoteProblems(file, isEncrypted),
    isEncrypted ? [] : secretFileProblems(root, file),
  ].flat();
}

function scriptProblems(
  root: string,
  filePath: string,
  { kind, text }: ScriptSection,
): ReadonlyArray<string> {
  const source = parsedSource(filePath, text, kind);
  return [
    blankLineBetweenMemberProblems(source),
    aliasProblems(source),
    booleanPrefixProblems(source),
    comparatorProblems(source),
    conditionProblems(source),
    controlFlowProblems(source),
    copyNumberProblems(source),
    conventionProblems(source),
    emptyResultProblems(source),
    enumMapProblems(source),
    errorProblems(source),
    functionStyleProblems(source),
    listParameterProblems(source),
    motionQueryProblems(source),
    pluralProblems(source),
    polarityScriptProblems(source),
    promiseProblems(source),
    quantityNameProblems(source),
    reexportProblems(root, source),
    regularExpressionProblems(source),
    testConfigurationProblems(source),
    textStyleProblems(source),
    typescriptProblems(source),
    valueProblems(source),
  ].flat();
}
