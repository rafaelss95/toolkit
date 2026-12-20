import { parse } from '@astrojs/compiler-rs';
import type { AstroNode } from '#source/checks/astro-tree';
import {
  hasUnclosedFrontmatter,
  templateText,
  withoutEmbeddedBlocks,
} from '#source/checks/astro-sections';
import { isAstroNode, nodeProperty, nodeType, stringProperty } from '#source/checks/astro-tree';
import { isAstroFile, isCopyFile, isMarkupFile } from '#source/checks/file-kinds';
import { configuration } from '#source/configuration';

const MINIMUM_ATTRIBUTE_COUNT = 2;
const ATTRIBUTE_NAME_PATTERN = /(?:^|\s)([@A-Za-z_:][\w:.@-]*)(?=\s|=|$)/gu;
const ARIA_DISABLED_PATTERN = /\saria-disabled="true"/u;
const ATTRIBUTE_VALUE_PATTERN = /"[^"]*"|'[^']*'|\{[^}]*\}/gu;
const DISABLED_PATTERN = /\sdisabled(?:[\s=>]|\/>|$)/u;
const EMBEDDED_BLOCK_LINE_PATTERN = /\n?<(pre|script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>\n?/giu;
const LETTER_PATTERN = /\p{L}/u;
const CONTROL_TAG_PATTERN = /<(?:a|button|input|select|textarea)\b[^>]*>/gu;
const TAG_PATTERN = /<([A-Za-z][\w.-]*)\b([^<>]*?)\/?>/gu;
const VISIBLE_ATTRIBUTE_SUFFIX_PATTERN =
  /(?:alt|caption|confirmation|description|error|heading|hint|label|message|placeholder|prompt|reason|roledescription|status|summary|text|title|tooltip|valuetext)$/u;

export function markupProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath) || isCopyFile(filePath) || hasUnclosedFrontmatter(text)) {
    return [];
  }
  const template = templateText(text) ?? '';
  const markup = withoutEmbeddedBlocks(template);
  const problems: string[] = [];
  if (markup.includes('<!--')) {
    problems.push(`${filePath} has a comment`);
  }
  if (/\bstyle\s*=/iu.test(markup)) {
    problems.push(`${filePath} uses an inline style`);
  }
  if (hasVisibleCopyNode(parse(markup).ast.body)) {
    problems.push(`${filePath} has visible text outside ${configuration().copyFile}`);
  }
  const lines = template.replaceAll(EMBEDDED_BLOCK_LINE_PATTERN, '').split('\n');
  if (lines.some((line, index) => line.trim().length === 0 && index < lines.length - 1)) {
    problems.push(`${filePath} has a blank line inside html`);
  }
  if (/<br\b/iu.test(markup.replaceAll(/<(pre|textarea)\b[^>]*>[\s\S]*?<\/\1>/giu, ''))) {
    problems.push(`${filePath} breaks a line with <br>, put each line in a block of its own`);
  }
  if (isAstroFile(filePath) && /<img\b/u.test(markup)) {
    problems.push(`${filePath} uses img instead of the Astro Image component`);
  }
  if (hasUndescribedDisabledControl(markup)) {
    problems.push(`${filePath} has a disabled control without aria-describedby`);
  }
  const unsortedTag = firstUnsortedTag(markup);
  if (unsortedTag != null) {
    problems.push(`${filePath} must sort the attributes alphabetically on <${unsortedTag}>`);
  }
  return problems;
}

function attributeNames(attributes: string): ReadonlyArray<string> {
  const names: string[] = [];
  for (const [, name = ''] of attributes
    .replaceAll(ATTRIBUTE_VALUE_PATTERN, '')
    .matchAll(ATTRIBUTE_NAME_PATTERN)) {
    names.push(name.toLowerCase());
  }
  return names;
}

function firstUnsortedTag(markup: string): string | null {
  for (const [, tagName = '', attributes = ''] of markup.matchAll(TAG_PATTERN)) {
    if (attributes.includes('{...')) {
      continue;
    }
    const names = attributeNames(attributes);
    if (names.length < MINIMUM_ATTRIBUTE_COUNT) {
      continue;
    }
    const sortedNames = names.toSorted((one, other) => one.localeCompare(other, 'en'));
    if (names.some((name, index) => name !== sortedNames[index])) {
      return tagName;
    }
  }
  return null;
}

function hasUndescribedDisabledControl(markup: string): boolean {
  for (const [tag] of markup.matchAll(CONTROL_TAG_PATTERN)) {
    const isDisabled =
      DISABLED_PATTERN.test(tag.replaceAll(ATTRIBUTE_VALUE_PATTERN, '')) ||
      ARIA_DISABLED_PATTERN.test(tag);
    if (isDisabled && !tag.includes('aria-describedby')) {
      return true;
    }
  }
  return false;
}

function hasLetters(text: string | null): boolean {
  return text != null && LETTER_PATTERN.test(text);
}

function hasVisibleAttribute(value: unknown): boolean {
  if (!Array.isArray(value)) {
    return false;
  }
  return value.some((attribute) => {
    const name = stringProperty(nodeProperty(attribute, 'name'), 'name')?.toLowerCase();
    if (name == null || name.startsWith('data-')) {
      return false;
    }
    const plainName = name.replaceAll('-', '');
    if (plainName !== 'value' && !VISIBLE_ATTRIBUTE_SUFFIX_PATTERN.test(plainName)) {
      return false;
    }
    return isVisibleStringExpression(nodeProperty(attribute, 'value'));
  });
}

function hasVisibleCopyNode(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => hasVisibleCopyNode(item));
  }
  if (!isAstroNode(value)) {
    return false;
  }
  switch (nodeType(value)) {
    case 'JSXElement':
      return hasVisibleElementCopy(value);
    case 'JSXExpressionContainer':
      return isVisibleStringExpression(nodeProperty(value, 'expression'));
    case 'JSXFragment':
      return hasVisibleCopyNode(value.children);
    case 'JSXText':
      return hasLetters(stringProperty(value, 'value'));
  }
  return false;
}

function hasVisibleElementCopy(element: AstroNode): boolean {
  const openingElement = nodeProperty(element, 'openingElement');
  const name = stringProperty(nodeProperty(openingElement, 'name'), 'name')?.toLowerCase();
  if (name === 'script' || name === 'style') {
    return false;
  }
  return hasVisibleAttribute(openingElement?.attributes) || hasVisibleCopyNode(element.children);
}

function isVisibleStringExpression(value: unknown): boolean {
  if (!isAstroNode(value)) {
    return false;
  }
  switch (nodeType(value)) {
    case 'JSXExpressionContainer':
      return isVisibleStringExpression(nodeProperty(value, 'expression'));
    case 'Literal':
      return hasLetters(stringProperty(value, 'value'));
    case 'TemplateLiteral': {
      const quasis = value.quasis;
      return (
        Array.isArray(quasis) &&
        quasis.some((quasi) => hasLetters(stringProperty(nodeProperty(quasi, 'value'), 'cooked')))
      );
    }
  }
  return false;
}
