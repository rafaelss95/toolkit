import { expect, test } from 'vitest';
import { conventionProblems } from '#source/checks/convention-rules';
import { parsedSource } from '#source/checks/syntax-tree';

const LIMIT_NAME = ['ma', 'xCount'].join('');

test('a loop skips an iteration with continue instead of wrapping its body', () => {
  const text = [
    'for (const item of items) {',
    '  if (item.isReady) {',
    '    ready.push(item);',
    '  }',
    '}',
    'for (const item of items) if (item.isReady) ready.push(item);',
    'for (const item of items) {',
    '  if (item.isReady) {',
    '    return item;',
    '  }',
    '}',
    'while (isRunning) {',
    '  if (isReady) {',
    '    run();',
    '  } else {',
    '    wait();',
    '  }',
    '}',
    'for (const item of items) {',
    '  if (!item.isReady) {',
    '    continue;',
    '  }',
    '  ready.push(item);',
    '}',
    '',
  ].join('\n');
  expect(problems('loops.ts', text)).toEqual([
    'loops.ts wraps the loop body at line 1 in an if, skip the iteration with continue',
    'loops.ts wraps the loop body at line 6 in an if, skip the iteration with continue',
  ]);
});

test('a literal list uses as const instead of a readonly annotation', () => {
  const text = [
    "const names: ReadonlyArray<string> = ['badge', 'stone'];",
    "const kinds: readonly string[] = ['tower'] as const;",
    'const empty: ReadonlyArray<string> = [];',
    "const collected: string[] = ['stone'];",
    "const tags = ['badge', 'stone'] as const;",
    '',
  ].join('\n');
  expect(problems('lists.ts', text)).toEqual([
    'lists.ts annotates the literal list names, use as const',
    'lists.ts annotates the literal list kinds, use as const',
  ]);
});

test('callbacks use the conventional parameter names', () => {
  const text = [
    'items.sort((left, right) => left - right);',
    'items.toSorted((one, other) => one - other);',
    'items.sort(compare);',
    'items.reduce((total, item) => total + item, 0);',
    'items.reduce(function sum(accumulator, item) { return accumulator + item; }, 0);',
    '',
  ].join('\n');
  expect(problems('callbacks.ts', text)).toEqual([
    'callbacks.ts names the comparator parameters left and right instead of one and other',
    'callbacks.ts names the reduce accumulator total instead of accumulator',
  ]);
});

test('array chains are fused into one pass', () => {
  const text = [
    'const names = items.filter(isReady).map(toName);',
    'const parts = items.map(toName).flatMap(split);',
    "const joined = items.map(toName).join(', ');",
    'const sorted = items.filter(isReady).toSorted();',
    '',
  ].join('\n');
  expect(problems('chains.ts', text)).toEqual([
    'chains.ts chains map after filter at line 1, fuse them into one pass',
    'chains.ts chains flatMap after map at line 2, fuse them into one pass',
  ]);
});

test('shapes follow the conventions for spreads, indexes, strings, generics, and statics', () => {
  const text = [
    'const merged = [...first, ...second];',
    'const copied = [...first, third];',
    'const head = parts[0];',
    'parts[0] = head;',
    "const isEmpty = value === '';",
    'const isBlank = `` !== value;',
    "const isNamed = typeof value === 'string';",
    'function wrap<Item>(value: Item): Item { return value; }',
    'function keep<T>(value: T): T { return value; }',
    'type Pair<One, Other> = [One, Other];',
    'class Store {',
    '  static readonly LIMIT_COUNT = 1;',
    '  private static readonly hiddenCount = 1;',
    '  static readonly #secretCount = 1;',
    '  protected static readonly sharedCount = 1;',
    '}',
    '',
  ].join('\n');
  expect(problems('shapes.ts', text)).toEqual([
    'shapes.ts spreads two or more arrays at line 1, use flat()',
    'shapes.ts reads parts[0] at line 3, use destructuring',
    'shapes.ts compares with an empty string at line 5, use .length === 0',
    'shapes.ts compares with an empty string at line 6, use .length === 0',
    'shapes.ts names a single type parameter at line 8 instead of T',
    'shapes.ts exposes the static readonly field LIMIT_COUNT, keep it private behind a method',
  ]);
});

test('a switch has sorted cases and no default', () => {
  const text = [
    'switch (kind) {',
    "  case 'tower':",
    '    break;',
    "  case 'badge':",
    '    break;',
    '  default:',
    '    break;',
    '}',
    'switch (mode) {',
    '  case Mode.KEEP:',
    '  case Mode.NONE:',
    '    break;',
    '}',
    '',
  ].join('\n');
  expect(problems('switches.ts', text)).toEqual([
    'switches.ts has a default case in the switch at line 1',
    'switches.ts does not sort the cases of the switch at line 1',
  ]);
});

test('names spell out maximum and minimum', () => {
  const text = [
    `const ${LIMIT_NAME} = 1;`,
    'const maximumCount = 1;',
    'Math.max(1, 2);',
    'const options = { maxDiffPixelRatio: 1 };',
    'const options = { maxDiffPixels: 1 };',
    'const isTouch = navigator.maxTouchPoints > 0;',
    '',
  ].join('\n');
  expect(problems('limits.ts', text)).toEqual([
    `limits.ts names ${LIMIT_NAME} with max instead of maximum or minimum`,
  ]);
});

function problems(filePath: string, text: string): ReadonlyArray<string> {
  return conventionProblems(filePath, parsedSource(filePath, text));
}

test('a key that is a valid name is read with dot notation', () => {
  const text = [
    'const mode = gallery.dataset["mode"];',
    'const branch = process.env["BRANCH"];',
    'const label = labels["two words"];',
    'const first = row[key];',
    'type Mode = Gallery["mode"];',
    '',
  ].join('\n');
  expect(problems('modes.ts', text)).toEqual([
    'modes.ts reads gallery.dataset["mode"] at line 1, use dot notation',
    'modes.ts reads process.env["BRANCH"] at line 2, use dot notation',
  ]);
});
