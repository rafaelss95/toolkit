import { parse } from '@astrojs/compiler-rs';
import type { JsonRecord } from '#source/json-values';
import { templateText, withoutEmbeddedBlocks } from '#source/checks/astro-sections';
import { isAttributeOrder } from '#source/checks/attribute-order';
import { isAstroFile, isCopyFile, isMarkupFile } from '#source/checks/file-kinds';
import { configuration } from '#source/configuration';
import { isRecord, listAt, textAt, valueAt } from '#source/json-values';

const COMMENT_START = '<!--';
const HTML_COMMENT_OR_LITERAL_PATTERN =
  /<!--|<(textarea|title)\b[^>]*>[\s\S]*?<\/\1>|<[a-z](?:"[^"]*"|'[^']*'|[^"'>])*>/giu;
const IMAGE_PATTERN = /<img\b/u;
const KEPT_TEXT_PATTERN = /<(pre|textarea)\b[^>]*>[\s\S]*?<\/\1>/giu;
const LINE_BREAK_PATTERN = /<br\b/iu;
const STYLE_ATTRIBUTE_PATTERN = /\bstyle\s*=/iu;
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
  const template = isMarkupFile(filePath) && !isCopyFile(filePath) ? templateText(text) : null;
  if (template == null) {
    return [];
  }
  const markup = withoutEmbeddedBlocks(template);
  const unsortedTag = firstUnsortedTag(markup);
  const findings = [
    {
      isFound: isAstroFile(filePath) ? hasAstroComment(markup) : hasHtmlComment(markup),
      problem: 'has a comment',
    },
    { isFound: STYLE_ATTRIBUTE_PATTERN.test(markup), problem: 'uses an inline style' },
    {
      isFound: hasVisibleCopyNode(parse(markup).ast.body),
      problem: `has visible text outside ${configuration().copyFile}`,
    },
    { isFound: hasBlankLine(template), problem: 'has a blank line inside html' },
    {
      isFound: LINE_BREAK_PATTERN.test(markup.replaceAll(KEPT_TEXT_PATTERN, '')),
      problem: 'breaks a line with <br>, put each line in a block of its own',
    },
    {
      isFound: isAstroFile(filePath) && IMAGE_PATTERN.test(markup),
      problem: 'uses img instead of the Astro Image component',
    },
    {
      isFound: hasUndescribedDisabledControl(markup),
      problem: 'has a disabled control without aria-describedby',
    },
    {
      isFound: unsortedTag != null,
      problem: `must sort the attributes alphabetically on <${unsortedTag ?? ''}>`,
    },
  ];
  return findings.flatMap(({ isFound, problem }) => (isFound ? [`${filePath} ${problem}`] : []));
}

function hasAstroComment(markup: string): boolean {
  const result = parse(markup);
  if (listAt(result, ['diagnostics']).length > 0 && markup.includes(COMMENT_START)) {
    return true;
  }
  return listAt(result, ['ast', 'comments']).length > 0 || hasCommentNode(result.ast.body);
}

function hasBlankLine(template: string): boolean {
  const lines = template.replaceAll(EMBEDDED_BLOCK_LINE_PATTERN, '').split('\n');
  return lines.some((line, index) => line.trim().length === 0 && index < lines.length - 1);
}

function attributeNames(attributes: string): ReadonlyArray<string> {
  const names: string[] = [];
  for (const [, name = ''] of attributes
    .replaceAll(ATTRIBUTE_VALUE_PATTERN, '')
    .matchAll(ATTRIBUTE_NAME_PATTERN)) {
    names.push(name);
  }
  return names;
}

function firstUnsortedTag(markup: string): string | null {
  for (const [, tagName = '', attributes = ''] of markup.matchAll(TAG_PATTERN)) {
    if (attributes.includes('{...')) {
      continue;
    }
    if (!isAttributeOrder(attributeNames(attributes))) {
      return tagName;
    }
  }
  return null;
}

function hasCommentNode(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => hasCommentNode(item));
  }
  return (
    isRecord(value) &&
    (value.type === 'AstroComment' || Object.values(value).some((item) => hasCommentNode(item)))
  );
}

function hasHtmlComment(markup: string): boolean {
  return [...markup.matchAll(HTML_COMMENT_OR_LITERAL_PATTERN)].some(
    ([match]) => match === COMMENT_START,
  );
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

function hasVisibleCopyNode(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => hasVisibleCopyNode(item));
  }
  if (!isRecord(value)) {
    return false;
  }
  switch (value.type) {
    case 'JSXElement':
      return hasVisibleElementCopy(value);
    case 'JSXExpressionContainer':
      return isVisibleStringExpression(valueAt(value, ['expression']));
    case 'JSXFragment':
      return hasVisibleCopyNode(value.children);
    case 'JSXText':
      return hasLetters(textAt(value, ['value']));
  }
  return false;
}

function hasVisibleElementCopy(element: JsonRecord): boolean {
  const name = textAt(element, ['openingElement', 'name', 'name'])?.toLowerCase();
  if (name === 'script' || name === 'style') {
    return false;
  }
  return (
    listAt(element, ['openingElement', 'attributes']).some((attribute) =>
      isVisibleAttribute(attribute),
    ) || hasVisibleCopyNode(element.children)
  );
}

function isVisibleAttribute(attribute: unknown): boolean {
  const name = textAt(attribute, ['name', 'name'])?.toLowerCase();
  if (name == null || name.startsWith('data-')) {
    return false;
  }
  const plainName = name.replaceAll('-', '');
  return (
    (plainName === 'value' || VISIBLE_ATTRIBUTE_SUFFIX_PATTERN.test(plainName)) &&
    isVisibleStringExpression(valueAt(attribute, ['value']))
  );
}

function isVisibleStringExpression(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }
  switch (value.type) {
    case 'JSXExpressionContainer':
      return isVisibleStringExpression(valueAt(value, ['expression']));
    case 'Literal':
      return hasLetters(textAt(value, ['value']));
    case 'TemplateLiteral':
      return listAt(value, ['quasis']).some((quasi) =>
        hasLetters(textAt(quasi, ['value', 'cooked'])),
      );
  }
  return false;
}
