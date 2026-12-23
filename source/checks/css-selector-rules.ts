import { splitTopLevel } from '#source/checks/css-text';

const COMBINATOR_PATTERN = /[\s+>~]/u;
const LETTER_PATTERN = /[a-z]/iu;
const NAME_CHARACTER_PATTERN = /[\w-]/u;
const PRELUDE_GAP_PATTERN = /[\s(]/u;
const SPACE_PATTERN = /\s+/gu;

enum FrameKind {
  CONDITIONAL = 'conditional',
  KEYFRAMES = 'keyframes',
  RULE = 'rule',
}

const PSEUDO_ELEMENT_PREFIX_LENGTH = 2;
const GLOBAL_PSEUDO_ELEMENT_PATTERN = /^::[a-z-]+(?::[a-z-]+(?:\(:[a-z-]+\))?)*$/u;
const logicalPseudoNames = new Set<string>(['has', 'is', 'not', 'where']);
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

export function selectorProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const selector of collectSelectors(text)) {
    if (selector.includes(':global(') || isClassBasedSelector(selector)) {
      continue;
    }
    problems.push(`${filePath} selector is not a class: ${selector}`);
  }
  return problems;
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
        if (isRuleSelector(prelude, frame, next)) {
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

function isRuleSelector(prelude: string, frame: FrameKind | null, next: FrameKind): boolean {
  return next === FrameKind.RULE && frame !== FrameKind.KEYFRAMES && isSelectorPrelude(prelude);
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
  if (!LETTER_PATTERN.test(character)) {
    return null;
  }
  return { hasAnchor: true, index: identifierEnd(compound, index) };
}

function frameForPrelude(prelude: string, parent: FrameKind | null): FrameKind {
  if (!prelude.startsWith('@')) {
    return FrameKind.RULE;
  }
  const [name = ''] = prelude.toLowerCase().split(PRELUDE_GAP_PATTERN);
  if (name === '@keyframes') {
    return FrameKind.KEYFRAMES;
  }
  if (name === '@font-face' || name === '@page' || parent === FrameKind.KEYFRAMES) {
    return FrameKind.RULE;
  }
  return FrameKind.CONDITIONAL;
}

function identifierEnd(text: string, start: number): number {
  let index = start;
  while (index < text.length && NAME_CHARACTER_PATTERN.test(text.charAt(index))) {
    index += 1;
  }
  return index;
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
  const normalized = selector.replaceAll(SPACE_PATTERN, ' ').trim();
  if (normalized === UNIVERSAL_RESET_SELECTOR || GLOBAL_PSEUDO_ELEMENT_PATTERN.test(normalized)) {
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

function isSelectorPrelude(prelude: string): boolean {
  return prelude.length > 0 && !prelude.startsWith('@');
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

function splitCompounds(selector: string): ReadonlyArray<string> {
  const parts: string[] = [];
  let buffer = '';
  let depth = 0;
  for (const character of selector) {
    if (character === '(' || character === '[') {
      depth += 1;
    } else if (character === ')' || character === ']') {
      depth -= 1;
    } else if (depth === 0 && COMBINATOR_PATTERN.test(character)) {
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

type PseudoRead = { argument: string; isFunctional: boolean; name: string; nextIndex: number };
