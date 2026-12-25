import type { Declaration } from 'postcss';
import { readFileSync } from 'node:fs';
import { parse } from 'postcss';
import type { SourceText } from '#source/checks/files';
import { plainValue } from '#source/checks/css-text';
import { ancestorNodes, closestRule } from '#source/checks/css-tree';
import { isAstroFile, isCssFile, isScriptFile, isTestFile } from '#source/checks/file-kinds';
import { listFiles } from '#source/checks/files';
import { runtimeVariables } from '#source/checks/runtime-variables';
import { styleSources } from '#source/checks/style-sources';

const NAME_PATTERN = /^--/u;
const READ_PATTERN = /var\(\s*(?<name>--[\w-]+)/gu;
const ROOT_PATTERN =
  /^(?:\[[^\]]*\]|:not\(\[[^\]]*\]\))*(?:html|:root|:where\((?:html|:root)\))(?:\[[^\]]*\]|:not\(\[[^\]]*\]\))*$/u;
const UNCONDITIONAL_ROOT_PATTERN = /^(?:html|:root|:where\((?:html|:root)\))$/u;
let projectValues: RootVariables | null = null;

export function isOnRoot(declaration: Declaration): boolean {
  return hasSelectors(declaration, ROOT_PATTERN);
}

export function projectRootVariables(): RootVariables {
  projectValues ??= rootVariables(
    listFiles(process.cwd()).flatMap((filePath) =>
      isAstroFile(filePath) || isCssFile(filePath) || isScriptFile(filePath)
        ? [{ filePath, text: readFileSync(filePath, 'utf8') }]
        : [],
    ),
  );
  return projectValues;
}

export function rootVariables(sourceTexts: ReadonlyArray<SourceText>): RootVariables {
  const siteTexts = sourceTexts.filter(({ filePath }) => !isTestFile(filePath));
  const values = new Map<string, string[]>();
  const localNames = new Set(runtimeVariables(siteTexts));
  const changingNames = new Set(localNames);
  for (const { filePath, text } of styleSources(siteTexts)) {
    parse(text, { from: filePath }).walkDecls(NAME_PATTERN, (declaration) => {
      const { prop, value } = declaration;
      values.set(prop, [values.get(prop) ?? [], [plainValue(value)]].flat());
      if (!isOnRoot(declaration)) {
        localNames.add(prop);
      }
      if (!isAlwaysOnRoot(declaration)) {
        changingNames.add(prop);
      }
    });
  }
  const variables = new Map<string, string>();
  for (const [name, [value = '', ...otherValues]] of values) {
    const isSameEverywhere = readNames(value).every(
      (readName) => values.has(readName) && !localNames.has(readName),
    );
    if (otherValues.length > 0 || changingNames.has(name) || !isSameEverywhere) {
      continue;
    }
    variables.set(name, value);
  }
  return variables;
}

function hasSelectors(declaration: Declaration, pattern: RegExp): boolean {
  return closestRule(declaration)?.selectors.every((selector) => pattern.test(selector)) ?? false;
}

function isAlwaysOnRoot(declaration: Declaration): boolean {
  return (
    hasSelectors(declaration, UNCONDITIONAL_ROOT_PATTERN) &&
    ancestorNodes(declaration).every(({ type }) => type !== 'atrule')
  );
}

function readNames(value: string): ReadonlyArray<string> {
  return Array.from(value.matchAll(READ_PATTERN), ({ groups }) => groups?.name ?? '');
}

export type RootVariables = ReadonlyMap<string, string>;
