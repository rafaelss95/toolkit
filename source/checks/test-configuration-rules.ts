import { basename } from 'node:path';
import typescript from 'typescript';

const MINIMUM_COVERAGE_IN_PERCENT = 90;
const PLAYWRIGHT_CONFIGURATION_NAME = 'playwright.config.ts';
const VITEST_CONFIGURATION_NAME = 'vitest.config.ts';
const coverageKinds = ['branches', 'functions', 'lines', 'statements'] as const;
const playwrightOptions = ['failOnFlakyTests', 'forbidOnly'] as const;

export function testConfigurationProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  switch (basename(filePath)) {
    case PLAYWRIGHT_CONFIGURATION_NAME:
      return playwrightProblems(filePath, source);
    case VITEST_CONFIGURATION_NAME:
      return vitestProblems(filePath, source);
  }
  return [];
}

function assignedValues(node: typescript.Node, name: string): ReadonlyArray<typescript.Expression> {
  const values: typescript.Expression[] = [];
  const visit = (child: typescript.Node): void => {
    if (
      typescript.isPropertyAssignment(child) &&
      typescript.isIdentifier(child.name) &&
      child.name.text === name
    ) {
      values.push(child.initializer);
    }
    typescript.forEachChild(child, visit);
  };
  visit(node);
  return values;
}

function constantNumbers(source: typescript.SourceFile): ReadonlyMap<string, number> {
  const numbers = new Map<string, number>();
  for (const statement of source.statements) {
    if (!typescript.isVariableStatement(statement)) {
      continue;
    }
    for (const { initializer, name } of statement.declarationList.declarations) {
      const value = initializer == null ? null : withoutWrapper(initializer);
      if (value == null || !typescript.isNumericLiteral(value) || !typescript.isIdentifier(name)) {
        continue;
      }
      numbers.set(name.text, Number(value.text));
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
    ? node.properties.flatMap((property) =>
        typescript.isPropertyAssignment(property) &&
        typescript.isIdentifier(property.name) &&
        property.name.text === name
          ? [property.initializer]
          : [],
      )
    : [];
}

function playwrightProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  return playwrightOptions.flatMap((option) =>
    isTrue(source, option) ? [] : [`${filePath} must set ${option} to true`],
  );
}

function vitestProblems(filePath: string, source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  const constants = constantNumbers(source);
  const thresholds = assignedValues(source, 'thresholds');
  for (const kind of coverageKinds) {
    const values = thresholds.flatMap((threshold) => ownValues(threshold, kind));
    const isLow = values.some((value) => {
      const plainValue = withoutWrapper(value);
      const number = typescript.isIdentifier(plainValue)
        ? constants.get(plainValue.text)
        : Number(plainValue.getText(source));
      return number != null && number < MINIMUM_COVERAGE_IN_PERCENT;
    });
    if (values.length > 0 && !isLow) {
      continue;
    }
    problems.push(
      `${filePath} must fail under ${String(MINIMUM_COVERAGE_IN_PERCENT)}% coverage of ${kind}`,
    );
  }
  if (!assignedValues(source, 'sequence').some((sequence) => isTrue(sequence, 'shuffle'))) {
    problems.push(`${filePath} must shuffle the order of the tests`);
  }
  return problems;
}

function withoutWrapper(expression: typescript.Expression): typescript.Expression {
  return typescript.isAsExpression(expression) ||
    typescript.isParenthesizedExpression(expression) ||
    typescript.isSatisfiesExpression(expression)
    ? withoutWrapper(expression.expression)
    : expression;
}
