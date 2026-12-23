import type { Config } from 'stylelint';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isRecord } from '#source/json-values';
import { stylelintPluginRules, stylelintPlugins } from '#source/stylelint/plugins';

const RULES_FILE_NAME = '.stylelintrc.json';
const SHARED_RULES_PATH = join(import.meta.dirname, '..', '..', RULES_FILE_NAME);

export function stylelintConfiguration(root: string): Config {
  const ownPath = join(root, RULES_FILE_NAME);
  const parsed: unknown = existsSync(ownPath)
    ? JSON.parse(readFileSync(ownPath, 'utf8'))
    : { extends: [SHARED_RULES_PATH] };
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
