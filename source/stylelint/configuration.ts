import type { Config } from 'stylelint';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isRecord } from '#source/json-values';
import { stylelintPluginRules, stylelintPlugins } from '#source/stylelint/plugins';

const rulesFileName = '.stylelintrc.json';
const sharedRulesPath = join(import.meta.dirname, '..', '..', rulesFileName);

export function stylelintConfiguration(root: string): Config {
  const ownPath = join(root, rulesFileName);
  const parsed: unknown = existsSync(ownPath)
    ? JSON.parse(readFileSync(ownPath, 'utf8'))
    : { extends: [sharedRulesPath] };
  const rulesConfiguration: Config = isStylelintConfiguration(parsed) ? parsed : {};
  return {
    ...rulesConfiguration,
    plugins: [rulesConfiguration.plugins ?? [], stylelintPlugins].flat(),
    rules: { ...rulesConfiguration.rules, ...stylelintPluginRules },
  };
}

function isStylelintConfiguration(value: unknown): value is Config {
  return isRecord(value);
}
