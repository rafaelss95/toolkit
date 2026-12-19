import { blankedStrings, splitTopLevel, withoutComments } from '#source/checks/css-text';

enum FrameKind {
  CONDITIONAL = 'conditional',
  KEYFRAMES = 'keyframes',
  RULE = 'rule',
}

const PSEUDO_ELEMENT_PREFIX_LENGTH = 2;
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
const animationKeywords = new Set<string>([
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
const colorFunctionPattern = /\b(?:hsl|hsla|hwb|lab|lch|oklab|oklch|rgb|rgba)\(/iu;
const colorPropertyNames = new Set<string>([
  'accent-color',
  'background',
  'background-color',
  'border-color',
  'caret-color',
  'color',
  'column-rule-color',
  'fill',
  'outline-color',
  'stroke',
  'text-decoration-color',
]);
const declarationPattern = /([a-z-]+)\s*:\s*([^;{}]+)/giu;
const gradientPrefixes = [
  'color-mix(',
  'conic-gradient(',
  'linear-gradient(',
  'radial-gradient(',
] as const;
const hexColorPattern = /#[0-9a-f]{3,8}\b/iu;
const globalPseudoElementPattern = /^::[a-z-]+(?::[a-z-]+(?:\(:[a-z-]+\))?)*$/u;
const logicalPseudoNames = new Set<string>(['has', 'is', 'not', 'where']);
const pixelOrEmPattern = /\d(?:px|em)\b/iu;
const pixelPattern = /\dpx\b/iu;
const statePseudoNames = new Set<string>([
  'active',
  'after',
  'before',
  'checked',
  'disabled',
  'empty',
  'first-child',
  'focus',
  'focus-visible',
  'focus-within',
  'hover',
  'last-child',
  'nth-child',
  'nth-last-child',
  'only-child',
  'optional',
  'placeholder-shown',
  'required',
  'root',
  'target',
]);
const UNIVERSAL_RESET_SELECTOR = '*, *::before, *::after';
const variablePattern = /var\([^)]*\)/gu;

export function cssProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  const stripped = blankedStrings(text);
  if (stripped.includes('/*') || /(?:^|[^:])\/\//mu.test(stripped)) {
    problems.push(`${filePath} has a comment`);
  }
  const declarations = declarationsIn(stripped);
  if (declarations.some(({ property, value }) => hasForbiddenUnit(property, value))) {
    problems.push(`${filePath} uses px or em instead of rem`);
  }
  return [
    problems,
    colorProblems(filePath, declarations),
    fontProblems(filePath, declarations),
    borderProblems(filePath, declarations),
    selectorProblems(filePath, withoutComments(stripped)),
  ].flat();
}

export function missingKeyframeNames(text: string): ReadonlyArray<string> {
  const stripped = withoutComments(blankedStrings(text));
  const defined = new Set<string>();
  for (const [, name = ''] of stripped.matchAll(/@keyframes\s+([a-z0-9_-]+)/giu)) {
    defined.add(name.toLowerCase());
  }
  const missing = new Set<string>();
  for (const [, value = ''] of stripped.matchAll(/animation(?:-name)?\s*:\s*([^;}{]+)/giu)) {
    for (const token of value.split(/[,\s]+/u)) {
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

function collectSelectors(text: string): ReadonlyArray<string> {
  const selectors: string[] = [];
  const frames: FrameKind[] = [];
  let buffer = '';
  for (const character of text) {
    const frame = frames.at(-1) ?? null;
    switch (character) {
      case '{': {
        const prelude = buffer.trim();
        const next = frameForPrelude(prelude, frame);
        if (
          next === FrameKind.RULE &&
          frame !== FrameKind.KEYFRAMES &&
          isSelectorPrelude(prelude)
        ) {
          selectors.push(prelude);
        }
        frames.push(next);
        buffer = '';
        continue;
      }
      case '}':
        frames.pop();
        buffer = '';
        continue;
    }
    if (frame === FrameKind.RULE || frame === FrameKind.KEYFRAMES) {
      continue;
    }
    buffer = character === ';' ? '' : `${buffer}${character}`;
  }
  return selectors;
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

function compoundStep(compound: string, index: number, hasAnchor: boolean): CompoundStep | null {
  const character = compound.charAt(index);
  if (character === '#' || character === '*') {
    return null;
  }
  switch (character) {
    case '&':
      return { hasAnchor: true, index: index + 1 };
    case '.': {
      const next = identifierEnd(compound, index + 1);
      return next === index + 1 ? null : { hasAnchor: true, index: next };
    }
    case ':':
      return pseudoStep(compound, index, hasAnchor);
    case '[': {
      const end = compound.indexOf(']', index);
      return end === -1 ? null : { hasAnchor: true, index: end + 1 };
    }
  }
  if (!/[a-z]/iu.test(character)) {
    return null;
  }
  return { hasAnchor: true, index: identifierEnd(compound, index) };
}

function declarationsIn(text: string): ReadonlyArray<CssDeclaration> {
  const declarations: CssDeclaration[] = [];
  for (const [, property = '', value = ''] of text.matchAll(declarationPattern)) {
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

function frameForPrelude(prelude: string, parent: FrameKind | null): FrameKind {
  if (!prelude.startsWith('@')) {
    return FrameKind.RULE;
  }
  const [name = ''] = prelude.toLowerCase().split(/[\s(]/u);
  if (name === '@keyframes') {
    return FrameKind.KEYFRAMES;
  }
  if (name === '@font-face' || name === '@page' || parent === FrameKind.KEYFRAMES) {
    return FrameKind.RULE;
  }
  return FrameKind.CONDITIONAL;
}

function hasForbiddenUnit(property: string, value: string): boolean {
  const isLetterSpacing = property === 'letter-spacing' || property.startsWith('--letter-spacing-');
  const pattern = isLetterSpacing ? pixelPattern : pixelOrEmPattern;
  return pattern.test(value);
}

function identifierEnd(text: string, start: number): number {
  let index = start;
  while (index < text.length && /[\w-]/u.test(text.charAt(index))) {
    index += 1;
  }
  return index;
}

function isAnimationName(name: string): boolean {
  return (
    name.length > 0 &&
    !name.startsWith('!') &&
    !name.includes('(') &&
    !animationKeywords.has(name) &&
    !/^[\d.-]/u.test(name)
  );
}

function isBorderProperty(property: string): boolean {
  return property === 'border' || (property.startsWith('border-') && !property.endsWith('-radius'));
}

function isClassBasedCompound(compound: string): boolean {
  let index = 0;
  let hasAnchor = false;
  while (index < compound.length) {
    const step = compoundStep(compound, index, hasAnchor);
    if (step == null) {
      return false;
    }
    ({ hasAnchor, index } = step);
  }
  return hasAnchor;
}

function isClassBasedSelector(selector: string): boolean {
  const normalized = selector.replaceAll(/\s+/gu, ' ').trim();
  if (normalized === UNIVERSAL_RESET_SELECTOR || globalPseudoElementPattern.test(normalized)) {
    return true;
  }
  const complexes = splitTopLevel(selector);
  return (
    complexes.length > 0 &&
    complexes.every((complex) => {
      const compounds = splitCompounds(complex);
      return compounds.length > 0 && compounds.every((compound) => isClassBasedCompound(compound));
    })
  );
}

function isInvalidBorderValue(value: string): boolean {
  const remaining = value.replaceAll(variablePattern, ' ').replaceAll(/\d*\.?\d+rem\b/giu, ' ');
  if (hexColorPattern.test(remaining) || colorFunctionPattern.test(remaining)) {
    return true;
  }
  const words = remaining.match(/[a-z]+/giu) ?? [];
  return words.some((word) => !allowedBorderWords.has(word.toLowerCase()));
}

function isSelectorPrelude(prelude: string): boolean {
  return prelude.length > 0 && !prelude.startsWith('@');
}

function isVariableColor(property: string, value: string): boolean {
  const normalized = value.toLowerCase();
  if (normalized.startsWith('var(') || allowedColorWords.has(normalized)) {
    return true;
  }
  if (property === 'background' && normalized.startsWith('url(')) {
    return true;
  }
  if (!gradientPrefixes.some((prefix) => normalized.startsWith(prefix))) {
    return false;
  }
  const remaining = value.replaceAll(variablePattern, ' ');
  return !hexColorPattern.test(remaining) && !colorFunctionPattern.test(remaining);
}

function pseudoStep(compound: string, index: number, hasAnchor: boolean): CompoundStep | null {
  const pseudo = readPseudo(compound, index);
  if (pseudo == null) {
    return null;
  }
  if (pseudo.isFunctional && logicalPseudoNames.has(pseudo.name)) {
    return isClassBasedSelector(pseudo.argument)
      ? { hasAnchor: true, index: pseudo.nextIndex }
      : null;
  }
  if (statePseudoNames.has(pseudo.name) || pseudo.name.startsWith('view-transition')) {
    return { hasAnchor: true, index: pseudo.nextIndex };
  }
  return hasAnchor ? { hasAnchor, index: pseudo.nextIndex } : null;
}

function readPseudo(text: string, start: number): PseudoRead | null {
  const prefixLength = text.charAt(start + 1) === ':' ? PSEUDO_ELEMENT_PREFIX_LENGTH : 1;
  const nameStart = start + prefixLength;
  const nameEnd = identifierEnd(text, nameStart);
  if (nameEnd === nameStart) {
    return null;
  }
  const name = text.slice(nameStart, nameEnd).toLowerCase();
  if (text.charAt(nameEnd) !== '(') {
    return { argument: '', isFunctional: false, name, nextIndex: nameEnd };
  }
  let depth = 1;
  let index = nameEnd + 1;
  while (index < text.length && depth > 0) {
    switch (text.charAt(index)) {
      case '(':
        depth += 1;
        break;
      case ')':
        depth -= 1;
        break;
    }
    index += 1;
  }
  if (depth !== 0) {
    return null;
  }
  return {
    argument: text.slice(nameEnd + 1, index - 1),
    isFunctional: true,
    name,
    nextIndex: index,
  };
}

function selectorProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const selector of collectSelectors(text)) {
    if (selector.includes(':global(') || isClassBasedSelector(selector)) {
      continue;
    }
    problems.push(`${filePath} selector is not a class: ${selector}`);
  }
  return problems;
}

function splitCompounds(selector: string): ReadonlyArray<string> {
  const parts: string[] = [];
  let buffer = '';
  let depth = 0;
  for (const character of selector) {
    if (character === '(' || character === '[') {
      depth += 1;
    } else if (character === ')' || character === ']') {
      depth -= 1;
    } else if (depth === 0 && /[\s+>~]/u.test(character)) {
      parts.push(buffer.trim());
      buffer = '';
      continue;
    }
    buffer += character;
  }
  parts.push(buffer.trim());
  return parts.filter((part) => part.length > 0);
}

type CompoundStep = { hasAnchor: boolean; index: number };

type CssDeclaration = { property: string; value: string };

type PseudoRead = { argument: string; isFunctional: boolean; name: string; nextIndex: number };
