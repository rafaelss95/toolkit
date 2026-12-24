import type { Root } from 'postcss';
import type { Plugin, PostcssResult, Rule } from 'stylelint';
import { relative } from 'node:path';
import stylelint from 'stylelint';
import { breakpointProblems } from '#source/checks/breakpoint-rules';
import { componentClassProblems } from '#source/checks/component-class-rules';
import { customPropertyOrderProblems, propertyOrderProblems } from '#source/checks/css-order-rules';
import { overrideProblems } from '#source/checks/css-override-rules';
import { cssQuoteProblems } from '#source/checks/css-quote-rules';
import { cssProblems } from '#source/checks/css-rules';
import { cssSpacingProblems } from '#source/checks/css-spacing-rules';
import { cssDepthProblems } from '#source/checks/depth-rules';
import { durationProblems } from '#source/checks/duration-rules';
import { fontSizeProblems } from '#source/checks/font-size-rules';
import { globalProblems } from '#source/checks/global-rules';
import { componentHoverProblems, hoverMoveProblems } from '#source/checks/hover-move-rules';
import { hoverQueryProblems } from '#source/checks/hover-query-rules';
import { layerProblems } from '#source/checks/layer-rules';
import { letterSpacingProblems } from '#source/checks/letter-spacing-rules';
import { lineHeightProblems } from '#source/checks/line-height-rules';
import { marginProblems } from '#source/checks/margin-rules';
import { fadeProblems, reducedMotionProblems } from '#source/checks/motion-rules';
import { pressProblems } from '#source/checks/press-rules';
import { radiusProblems } from '#source/checks/radius-rules';
import { ruleOrderProblems } from '#source/checks/rule-order-rules';
import { selectedColorProblems } from '#source/checks/selected-color-rules';
import { spacingProblems } from '#source/checks/spacing-rules';
import { tokenSizeProblems } from '#source/checks/token-size-rules';
import { userSelectProblems } from '#source/checks/user-select-rules';
import { variableValueProblems } from '#source/checks/variable-value-rules';

const PLUGIN_NAMESPACE = 'toolkit';
const RULE_DOCUMENTATION_URL =
  'https://github.com/rafaelss95/toolkit/blob/main/docs/testing.md#what-each-check-enforces';
const styleChecks = [
  { check: breakpointProblems, name: 'breakpoint' },
  { check: componentClassProblems, name: 'component-class' },
  { check: componentHoverProblems, name: 'component-hover' },
  { check: customPropertyOrderProblems, name: 'custom-property-order' },
  { check: cssDepthProblems, name: 'depth' },
  { check: durationProblems, name: 'duration-token' },
  { check: fadeProblems, name: 'fade' },
  { check: fontSizeProblems, name: 'font-size-token' },
  { check: globalProblems, name: 'global-escape' },
  { check: hoverMoveProblems, name: 'hover-move' },
  { check: hoverQueryProblems, name: 'hover-query' },
  { check: layerProblems, name: 'layer-token' },
  { check: letterSpacingProblems, name: 'letter-spacing-token' },
  { check: lineHeightProblems, name: 'line-height-token' },
  { check: marginProblems, name: 'margin' },
  { check: pressProblems, name: 'press' },
  { check: propertyOrderProblems, name: 'property-order' },
  { check: radiusProblems, name: 'radius-token' },
  { check: reducedMotionProblems, name: 'reduced-motion' },
  { check: ruleOrderProblems, name: 'rule-order' },
  { check: cssSpacingProblems, name: 'rule-spacing' },
  { check: selectedColorProblems, name: 'selected-color' },
  { check: spacingProblems, name: 'spacing-token' },
  { check: cssQuoteProblems, name: 'string-quotes' },
  { check: tokenSizeProblems, name: 'token-size' },
  { check: overrideProblems, name: 'unique-declaration' },
  { check: userSelectProblems, name: 'user-select' },
  { check: cssProblems, name: 'values' },
  { check: variableValueProblems, name: 'variable-value' },
] as const satisfies ReadonlyArray<StyleCheck>;
export const stylelintPlugins: ReadonlyArray<Plugin> = styleChecks.map(({ check, name }) =>
  stylelint.createPlugin(pluginRuleName(name), styleRule(pluginRuleName(name), check)),
);
export const stylelintPluginRules: Readonly<Record<string, true>> = Object.fromEntries(
  styleChecks.map(({ name }) => [pluginRuleName(name), true]),
);

function pluginRuleName(name: string): string {
  return `${PLUGIN_NAMESPACE}/${name}`;
}

function problemMessage(filePath: string, problem: string): StyleProblem {
  const prefix = `${filePath}:`;
  if (problem.startsWith(prefix)) {
    const [lineText = '', ...words] = problem.slice(prefix.length).split(' ');
    return { lineNumber: Number(lineText), message: words.join(' ') };
  }
  const filePrefix = `${filePath} `;
  return {
    lineNumber: null,
    message: problem.startsWith(filePrefix) ? problem.slice(filePrefix.length) : problem,
  };
}

function reportProblem(
  ruleName: string,
  root: Root,
  result: PostcssResult,
  { lineNumber, message }: StyleProblem,
): void {
  const startLineNumber = root.source?.start?.line ?? 1;
  const problemLineNumber = lineNumber == null ? startLineNumber : startLineNumber + lineNumber - 1;
  stylelint.utils.report({
    end: { column: 2, line: problemLineNumber },
    message: `${message} (${ruleName})`,
    node: root,
    result,
    ruleName,
    start: { column: 1, line: problemLineNumber },
  });
}

function styleRule(ruleName: string, check: StyleCheckFunction): Rule {
  const rule: Rule = () => (root, result) => {
    const file = root.source?.input.file ?? '';
    const filePath = file.length === 0 ? '' : relative(process.cwd(), file);
    for (const problem of check(filePath, root.toString())) {
      reportProblem(ruleName, root, result, problemMessage(filePath, problem));
    }
  };
  rule.ruleName = ruleName;
  rule.messages = stylelint.utils.ruleMessages(ruleName, {});
  rule.meta = { url: RULE_DOCUMENTATION_URL };
  return rule;
}

type StyleCheck = { check: StyleCheckFunction; name: string };

type StyleCheckFunction = (filePath: string, style: string) => ReadonlyArray<string>;

type StyleProblem = { lineNumber: number | null; message: string };
