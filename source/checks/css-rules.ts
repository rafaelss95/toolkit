import { selectorProblems } from '#source/checks/css-selector-rules';
import { blankedStrings, hasCssComment, withoutComments } from '#source/checks/css-text';

const ANIMATION_PATTERN = /animation(?:-name)?\s*:\s*([^;}{]+)/giu;
const KEYFRAMES_PATTERN = /@keyframes\s+([a-z0-9_-]+)/giu;
const NUMBER_START_PATTERN = /^[\d.-]/u;
const REM_LENGTH_PATTERN = /\d*\.?\d+rem\b/giu;
const VALUE_GAP_PATTERN = /[,\s]+/u;
const WORD_PATTERN = /[a-z]+/giu;
const allowedBorderWords = new Set<string>([
  'currentcolor',
  'dashed',
  'dotted',
  'double',
  'groove',
  'hidden',
  'inset',
  'none',
  'outset',
  'ridge',
  'solid',
  'transparent',
]);
const allowedColorWords = new Set<string>([
  'currentcolor',
  'inherit',
  'initial',
  'none',
  'revert',
  'revert-layer',
  'transparent',
  'unset',
]);
export const animationKeywords = new Set<string>([
  'alternate',
  'alternate-reverse',
  'backwards',
  'both',
  'ease',
  'ease-in',
  'ease-in-out',
  'ease-out',
  'forwards',
  'infinite',
  'linear',
  'none',
  'normal',
  'paused',
  'reverse',
  'running',
  'step-end',
  'step-start',
]);
const COLOR_FUNCTION_PATTERN = /\b(?:hsl|hsla|hwb|lab|lch|oklab|oklch|rgb|rgba)\(/iu;
const colorPropertyNames = new Set<string>([
  'accent-color',
  'background-color',
  'background-image',
  'border-color',
  'caret-color',
  'color',
  'column-rule-color',
  'fill',
  'outline-color',
  'stroke',
  'text-decoration-color',
]);
const DECLARATION_PATTERN = /([a-z-]+)\s*:\s*([^;{}]+)/giu;
const FONT_FACE_PATTERN = /@font-face\s*\{[^{}]*\}/giu;
const gradientPrefixes = [
  'color-mix(',
  'conic-gradient(',
  'linear-gradient(',
  'radial-gradient(',
  'repeating-conic-gradient(',
  'repeating-linear-gradient(',
  'repeating-radial-gradient(',
] as const;
const HEX_COLOR_PATTERN = /#[0-9a-f]{3,8}\b/iu;
const PIXEL_OR_EM_PATTERN = /\d(?:px|em)\b/iu;
const PIXEL_PATTERN = /\dpx\b/iu;
const VARIABLE_PATTERN = /var\([^)]*\)/gu;

export function cssProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  const stripped = blankedStrings(text);
  if (hasCssComment(text)) {
    problems.push(`${filePath} has a comment`);
  }
  const declarations = declarationsIn(stripped);
  if (declarations.some(({ property, value }) => hasForbiddenUnit(property, value))) {
    problems.push(`${filePath} uses px or em instead of rem`);
  }
  return [
    problems,
    colorProblems(filePath, declarations),
    fontProblems(filePath, declarationsIn(stripped.replaceAll(FONT_FACE_PATTERN, ''))),
    borderProblems(filePath, declarations),
    selectorProblems(filePath, text),
  ].flat();
}

export function missingKeyframeNames(text: string): ReadonlyArray<string> {
  const stripped = withoutComments(blankedStrings(text));
  const defined = new Set<string>();
  for (const [, name = ''] of stripped.matchAll(KEYFRAMES_PATTERN)) {
    defined.add(name.toLowerCase());
  }
  const missing = new Set<string>();
  for (const [, value = ''] of stripped.matchAll(ANIMATION_PATTERN)) {
    for (const token of value.split(VALUE_GAP_PATTERN)) {
      const name = token.trim().toLowerCase();
      if (isAnimationName(name) && !defined.has(name)) {
        missing.add(name);
      }
    }
  }
  return [...missing];
}

function borderProblems(
  filePath: string,
  declarations: ReadonlyArray<CssDeclaration>,
): ReadonlyArray<string> {
  const isInvalid = declarations.some(
    ({ property, value }) => isBorderProperty(property) && isInvalidBorderValue(value),
  );
  return isInvalid ? [`${filePath} border must use rem and a CSS variable`] : [];
}

function colorProblems(
  filePath: string,
  declarations: ReadonlyArray<CssDeclaration>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { property, value } of declarations) {
    if (!colorPropertyNames.has(property) || isVariableColor(property, value)) {
      continue;
    }
    problems.push(`${filePath} ${property} must use a CSS variable`);
  }
  return problems;
}

function declarationsIn(text: string): ReadonlyArray<CssDeclaration> {
  const declarations: CssDeclaration[] = [];
  for (const [, property = '', value = ''] of text.matchAll(DECLARATION_PATTERN)) {
    declarations.push({ property: property.toLowerCase(), value: value.trim() });
  }
  return declarations;
}

function fontProblems(
  filePath: string,
  declarations: ReadonlyArray<CssDeclaration>,
): ReadonlyArray<string> {
  const hasLiteralFont = declarations.some(
    ({ property, value }) => property === 'font-family' && !value.toLowerCase().startsWith('var('),
  );
  return hasLiteralFont ? [`${filePath} font-family must use a CSS variable`] : [];
}

function hasForbiddenUnit(property: string, value: string): boolean {
  const isLetterSpacing = property === 'letter-spacing' || property.startsWith('--letter-spacing-');
  const pattern = isLetterSpacing ? PIXEL_PATTERN : PIXEL_OR_EM_PATTERN;
  return pattern.test(value);
}

function isAnimationName(name: string): boolean {
  const isWord = name.length > 0 && !name.startsWith('!') && !name.includes('(');
  return isWord && !animationKeywords.has(name) && !NUMBER_START_PATTERN.test(name);
}

function isBorderProperty(property: string): boolean {
  return property === 'border' || (property.startsWith('border-') && !property.endsWith('-radius'));
}

function isInvalidBorderValue(value: string): boolean {
  const remaining = value.replaceAll(VARIABLE_PATTERN, ' ').replaceAll(REM_LENGTH_PATTERN, ' ');
  if (HEX_COLOR_PATTERN.test(remaining) || COLOR_FUNCTION_PATTERN.test(remaining)) {
    return true;
  }
  const words = remaining.match(WORD_PATTERN) ?? [];
  return words.some((word) => !allowedBorderWords.has(word.toLowerCase()));
}

function isVariableColor(property: string, value: string): boolean {
  const normalized = value.toLowerCase();
  if (normalized.startsWith('var(') || allowedColorWords.has(normalized)) {
    return true;
  }
  if (property === 'background-image' && normalized.startsWith('url(')) {
    return true;
  }
  if (!gradientPrefixes.some((prefix) => normalized.startsWith(prefix))) {
    return false;
  }
  const remaining = value.replaceAll(VARIABLE_PATTERN, ' ');
  return !HEX_COLOR_PATTERN.test(remaining) && !COLOR_FUNCTION_PATTERN.test(remaining);
}

type CssDeclaration = { property: string; value: string };
