import { basename } from 'node:path';
import typescript from 'typescript';
import { numberFrom, numberOrNull } from '#helpers/parsed-number.js';
import {
  descendants,
  isNamedVariable,
  isTopLevelVariable,
  withoutWrapper,
} from '#source/checks/syntax-tree';

const MINIMUM_COVERAGE_IN_PERCENT = 90;
const PLAYWRIGHT_CONFIGURATION_NAME = 'playwright.config.ts';
const VITEST_CONFIGURATION_NAME = 'vitest.config.ts';
const coverageKinds = ['branches', 'functions', 'lines', 'statements'] as const;
const playwrightOptions = ['failOnFlakyTests', 'forbidOnly'] as const;

export function testConfigurationProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  switch (basename(source.fileName)) {
    case PLAYWRIGHT_CONFIGURATION_NAME:
      return playwrightProblems(source);
    case VITEST_CONFIGURATION_NAME:
      return vitestProblems(source);
  }
  return [];
}

function assignedValues(node: typescript.Node, name: string): ReadonlyArray<typescript.Expression> {
  return descendants(node).flatMap((child) => valueNamed(child, name) ?? []);
}

function valueNamed(node: typescript.Node, name: string): typescript.Expression | null {
  return typescript.isPropertyAssignment(node) &&
    typescript.isIdentifier(node.name) &&
    node.name.text === name
    ? node.initializer
    : null;
}

function constantNumbers(source: typescript.SourceFile): ReadonlyMap<string, number> {
  const numbers = new Map<string, number>();
  for (const node of descendants(source)) {
    if (!isNamedVariable(node) || !isTopLevelVariable(node) || node.initializer == null) {
      continue;
    }
    const value = withoutWrapper(node.initializer);
    if (typescript.isNumericLiteral(value)) {
      numbers.set(node.name.text, numberFrom(value.text));
    }
  }
  return numbers;
}

function isTrue(node: typescript.Node, name: string): boolean {
  const values = assignedValues(node, name);
  return (
    values.length > 0 && values.every(({ kind }) => kind === typescript.SyntaxKind.TrueKeyword)
  );
}

function ownValues(
  node: typescript.Expression,
  name: string,
): ReadonlyArray<typescript.Expression> {
  return typescript.isObjectLiteralExpression(node)
    ? node.properties.flatMap((property) => valueNamed(property, name) ?? [])
    : [];
}

function playwrightProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  return playwrightOptions.flatMap((option) =>
    isTrue(source, option) ? [] : [`${source.fileName} must set ${option} to true`],
  );
}

function writtenNumber(source: typescript.SourceFile, node: typescript.Expression): number | null {
  return numberOrNull(typescript.isNumericLiteral(node) ? node.text : node.getText(source));
}

function vitestProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  const constants = constantNumbers(source);
  const thresholds = assignedValues(source, 'thresholds');
  for (const kind of coverageKinds) {
    const values = thresholds.flatMap((threshold) => ownValues(threshold, kind));
    const isLow = values.some((value) => {
      const plainValue = withoutWrapper(value);
      const number = typescript.isIdentifier(plainValue)
        ? constants.get(plainValue.text)
        : writtenNumber(source, plainValue);
      return number != null && number < MINIMUM_COVERAGE_IN_PERCENT;
    });
    if (values.length > 0 && !isLow) {
      continue;
    }
    problems.push(
      `${source.fileName} must fail under ${String(MINIMUM_COVERAGE_IN_PERCENT)}% coverage of ${kind}`,
    );
  }
  if (!assignedValues(source, 'sequence').some((sequence) => isTrue(sequence, 'shuffle'))) {
    problems.push(`${source.fileName} must shuffle the order of the tests`);
  }
  return problems;
}
