import { nameWords } from '#source/checks/name-words';

const CHILDREN_ENDING = 'children';
const DESCRIBING_ENDING_PATTERN = /(?:ed|ing)$/u;
const MEASURE_PATTERN = /In(?:[A-Z][a-z]+){1,2}$/u;
const NEGATIVE_PREFIX_PATTERN = /^un/u;
const MARK_PATTERN = /^(?:\d+|[a-rt-z])$/u;
const collectiveWords = new Set<string>([
  'batch',
  'cast',
  'chain',
  'cluster',
  'collection',
  'column',
  'couple',
  'criteria',
  'cycle',
  'data',
  'everyone',
  'evidence',
  'family',
  'feet',
  'grid',
  'group',
  'history',
  'kin',
  'list',
  'matrix',
  'media',
  'men',
  'order',
  'pair',
  'palette',
  'path',
  'people',
  'point',
  'position',
  'queue',
  'radii',
  'range',
  'row',
  'sequence',
  'stack',
  'teeth',
  'trail',
  'women',
]);
const describingWords = new Set<string>([
  'above',
  'across',
  'active',
  'after',
  'all',
  'alone',
  'any',
  'apart',
  'around',
  'available',
  'before',
  'below',
  'beside',
  'born',
  'both',
  'bought',
  'broken',
  'built',
  'certain',
  'chosen',
  'close',
  'closest',
  'current',
  'distinct',
  'drawn',
  'earlier',
  'extra',
  'few',
  'firm',
  'first',
  'flat',
  'former',
  'found',
  'fourth',
  'free',
  'fresh',
  'given',
  'held',
  'here',
  'hidden',
  'idle',
  'inner',
  'inside',
  'kept',
  'known',
  'largest',
  'last',
  'late',
  'later',
  'left',
  'lit',
  'long',
  'longest',
  'loose',
  'lost',
  'lower',
  'made',
  'many',
  'more',
  'near',
  'newer',
  'newest',
  'next',
  'none',
  'old',
  'older',
  'oldest',
  'open',
  'other',
  'outer',
  'outside',
  'own',
  'paid',
  'quiet',
  'read',
  'ready',
  'rest',
  'right',
  'same',
  'second',
  'seen',
  'sent',
  'separate',
  'short',
  'shown',
  'single',
  'smallest',
  'sold',
  'some',
  'spoken',
  'still',
  'strange',
  'taken',
  'third',
  'together',
  'told',
  'upper',
  'usual',
  'visible',
  'weak',
  'written',
]);
const linkingWords = new Set<string>([
  'by',
  'for',
  'from',
  'in',
  'of',
  'on',
  'to',
  'with',
  'without',
]);
const singularWords = new Set<string>([
  'alias',
  'analysis',
  'atlas',
  'axis',
  'basis',
  'bonus',
  'building',
  'bus',
  'campus',
  'canvas',
  'census',
  'corpus',
  'crisis',
  'drawing',
  'evening',
  'feed',
  'focus',
  'gas',
  'greeting',
  'heading',
  'hypothesis',
  'king',
  'lens',
  'listing',
  'morning',
  'painting',
  'radius',
  'rating',
  'ring',
  'seed',
  'setting',
  'speed',
  'spring',
  'status',
  'string',
  'thing',
  'virus',
  'warning',
  'wing',
]);

export function isPlural(name: string): boolean {
  const word = mainWord(name);
  if (word == null || collectiveWords.has(word)) {
    return true;
  }
  if (singularWords.has(word)) {
    return false;
  }
  return (
    word.endsWith(CHILDREN_ENDING) ||
    isDescribing(word) ||
    (word.endsWith('s') && !word.endsWith('ss'))
  );
}

function isDescribing(word: string): boolean {
  return (
    DESCRIBING_ENDING_PATTERN.test(word) ||
    describingWords.has(word) ||
    describingWords.has(word.replace(NEGATIVE_PREFIX_PATTERN, ''))
  );
}

function mainWord(name: string): string | null {
  const words = nameWords(name.replace(MEASURE_PATTERN, '')).filter(
    (word) => !MARK_PATTERN.test(word),
  );
  const linkIndex = words.findIndex((word) => linkingWords.has(word));
  const mainWords = linkIndex === -1 ? words : words.slice(0, linkIndex);
  return mainWords.at(-1) ?? null;
}
