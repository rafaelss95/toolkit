import { expect, test } from 'vitest';
import { collectionProblems } from '#source/checks/collection-rules';
import { typedTreeProblems } from '#tests/typed-tree';

const PROBLEM_PATTERN =
  /^(?<place>\S+) writes .+ for a collection that nothing changes, use (?<type>.+)$/u;

function steadyTypes(files: Readonly<Record<string, string>>): ReadonlyArray<string> {
  return typedTreeProblems(files, collectionProblems).map((problem) =>
    problem.replace(PROBLEM_PATTERN, '$<place> $<type>'),
  );
}

function steadyTypesOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return steadyTypes({ 'fruit.ts': lines.join('\n') });
}

test('a collection that nothing changes is read only, wherever its type is written', () =>
  expect(
    steadyTypesOf([
      'type Shelf = { jars: string[]; prices?: Map<string, number> };',
      'function first(names: string[] | null): string | null { return names?.at(0) ?? null; }',
      'class Basket { grapes: Set<string> = new Set(); }',
      "const colors: ('red' | 'white')[] = ['red'];",
      'async function load(): Promise<string[]> { return []; }',
      'type Names = string[];',
      'type Crate = { names: Names };',
      "let latest: ('red' | 'white')[] = ['red'];",
      'type Count = (weights: number[]) => number;',
    ]),
  ).toStrictEqual([
    'fruit.ts:1 ReadonlyArray<string>',
    'fruit.ts:1 ReadonlyMap<string, number>',
    'fruit.ts:2 ReadonlyArray<string>',
    'fruit.ts:3 ReadonlySet<string>',
    'fruit.ts:4 as const instead of the type',
    'fruit.ts:5 ReadonlyArray<string>',
    'fruit.ts:6 ReadonlyArray<string>',
    "fruit.ts:8 ReadonlyArray<'red' | 'white'>",
    'fruit.ts:9 ReadonlyArray<number>',
  ]));

test('the message names the type and what to write instead', () =>
  expect(
    typedTreeProblems({ 'fruit.ts': 'type Shelf = { jars: string[] };' }, collectionProblems),
  ).toStrictEqual([
    'fruit.ts:1 writes string[] for a collection that nothing changes, use ReadonlyArray<string>',
  ]));

test('a collection that the code builds or changes stays as it is', () =>
  expect(
    steadyTypesOf([
      'function build(): ReadonlyArray<string> {',
      '  const names: string[] = [];',
      "  names.push('grape');",
      '  return names;',
      '}',
      "function replace(names: string[]): void { names[0] = 'grape'; }",
      'function clear(names: string[]): void { names.length = 0; }',
      'function count(totals: number[]): void { totals[0] += 1; totals[1]++; --totals[2]; }',
      'function drop(names: string[]): void { delete names[0]; }',
      "function price(prices: Map<string, number>): void { prices.set('grape', 1); }",
      "function add(names: Set<string> | null): void { names?.add('grape'); }",
      'function order(names: string[]): void { (names as string[]).sort(); }',
    ]),
  ).toStrictEqual([]));

test('a change is found through another file, another name, and a key', () =>
  expect(
    steadyTypes({
      'basket.ts': [
        "import type { Shelf } from '#shelf';",
        "export function fill(shelf: Shelf, side: 'left' | 'right'): void {",
        '  const { jars, lids: covers } = shelf;',
        '  const alias = jars;',
        "  alias.push('red');",
        "  covers.add('red');",
        "  shelf[side].push('red');",
        '}',
        'type Visit = (names: string[]) => void;',
        "export const visit: Visit = (names) => { names.push('red'); };",
      ].join('\n'),
      'shelf.ts':
        'export type Shelf = { jars: string[]; left: string[]; lids: Set<string>; right: string[] };',
    }),
  ).toStrictEqual([]));

test('a collection handed to a place that changes it stays as it is', () =>
  expect(
    steadyTypesOf([
      "function add(names: string[]): void { names.push('grape'); }",
      'function hand(names: string[]): void { add(names); }',
      'type Box = { names: string[] };',
      "function fill(box: Box): void { box.names.push('grape'); }",
      'function pack(names: string[], others: string[]): void { fill({ names }); fill({ names: others }); }',
      'function listed(): string[] { return []; }',
      "listed().push('grape');",
      'const pick = (names: string[] | null): string[] => names ?? [];',
      "pick(null).push('grape');",
      'let level = [1];',
      'function next(): number[] { return [2]; }',
      'level = next();',
      'level.push(3);',
      'function copy(names: string[]): Promise<string[]> { return Promise.resolve(names); }',
      "void copy([]).then((names) => names.push('grape'));",
      "async function grow(): Promise<void> { (await copy([])).push('grape'); }",
    ]),
  ).toStrictEqual([]));

test('a type that holds itself does not stop the check', () =>
  expect(
    steadyTypesOf([
      'type Tree = string | Tree[];',
      'type Later = string | Promise<Later> | number[];',
      'type Shelf = { later: Later; tree: Tree };',
    ]),
  ).toStrictEqual(['fruit.ts:2 ReadonlyArray<number>', 'fruit.ts:1 ReadonlyArray<Tree>']));

test('a change inside a method, a default, a constructor, or an overload counts', () =>
  expect(
    steadyTypesOf([
      'type Filler = { fill: (names: string[]) => void; pour(names: string[]): void };',
      'export const filler: Filler = {',
      "  fill(names) { names.push('red'); },",
      "  pour(names: string[]) { names.push('red'); },",
      '};',
      'type Visit = (names?: string[]) => void;',
      "export const visit: Visit = (names = []) => { names.push('red'); };",
      'type Maker = new (names: string[]) => object;',
      'class Basket {',
      '  constructor(names: string[]);',
      '  constructor(names: string[], size?: number);',
      "  constructor(names: string[]) { names.push('red'); }",
      '}',
      'export const maker: Maker = Basket;',
      'export function add(names: string[]): void;',
      'export function add(names: string[], count: number): void;',
      "export function add(names: string[]): void { names.push('red'); }",
    ]),
  ).toStrictEqual([]));

test('a change counts behind a quoted name, a nullable type, a this, and a class expression', () =>
  expect(
    steadyTypesOf([
      'type Filler = { fill(names: string[]): void; jars: string[]; pour(names: string[]): void };',
      'export const filler: Filler | null = {',
      "  'fill'(names) { names.push('red'); },",
      '  jars: [],',
      "  ['pour'](names) { names.push('red'); },",
      '};',
      "export function grow({ jars }: Filler): void { jars.push('red'); }",
      'export function pack(names: string[]): Filler | null {',
      "  return { fill: () => {}, 'jars': names, pour: () => {} };",
      '}',
      'type Visit = (this: object, names?: string[]) => void;',
      'export const visit: Visit = function (this: object, names = []) {',
      "  names.push('red');",
      '};',
      "function add(this: object, names: string[]): void { names.push('red'); }",
      'export function hand(names: string[]): void { add.call({}, names); }',
      'type Maker = new (names: string[]) => object;',
      'export const maker: Maker = class {',
      "  constructor(names: string[]) { names.push('red'); }",
      '};',
    ]),
  ).toStrictEqual([]));

test('a change is found through a computed key and a generic call', () =>
  expect(
    steadyTypesOf([
      'type Shelf = { jars: string[]; lids: string[] };',
      'export function fill(shelf: Shelf): void {',
      "  const { ['jars']: jars, 'lids': lids } = shelf;",
      "  jars.push('red');",
      "  lids.push('red');",
      '}',
      'function same<T>(value: T): T { return value; }',
      'export async function grow(names: string[], others: string[]): Promise<void> {',
      '  const later = await Promise.resolve(names);',
      "  later.push('red');",
      '  const kept = same(others);',
      "  kept.push('red');",
      '}',
    ]),
  ).toStrictEqual([]));

test('a collection that only goes around is read only in every place', () =>
  expect(
    steadyTypesOf([
      'function size(names: string[]): number { return names.length; }',
      'function hand(names: string[]): number { return names.length > 1 ? hand(names) : size(names); }',
      'const copies = [new Set<string>()];',
      'function unique(names: string[]): number { return new Set(names).size + copies.length; }',
      'function show(...names: string[]): string { return [...names].sort().join(); }',
    ]),
  ).toStrictEqual([
    'fruit.ts:1 ReadonlyArray<string>',
    'fruit.ts:2 ReadonlyArray<string>',
    'fruit.ts:4 ReadonlyArray<string>',
    'fruit.ts:5 ReadonlyArray<string>',
  ]));

test('a collection that a library asks for stays as it is', () =>
  expect(
    steadyTypes({
      'fruit.ts': [
        "import type { Options } from '#library';",
        "import { Sequencer, run, start } from '#library';",
        'type Timing = { times: number[] };',
        'function timing(): Timing { return { times: [1] }; }',
        'start(timing());',
        'function names(): string[] { return []; }',
        'run(names);',
        'type Page = { tags: string[] };',
        'async function page(): Promise<Page | string> { return { tags: [] }; }',
        'export const options: Options = { page };',
        'export class Order extends Sequencer {',
        '  override names: string[] = [];',
        '  override shard(files: string[]): Promise<string[]> { return Promise.resolve(files); }',
        '}',
      ].join('\n'),
      'library.d.ts': [
        'export type Options = { page: () => Promise<string | { tags: string[] }> };',
        'export declare function run(names: () => string[]): void;',
        'export declare function start(timing: { times?: number[] }): void;',
        'export declare class Sequencer {',
        '  names: string[];',
        '  shard(files: string[]): Promise<string[]>;',
        '}',
      ].join('\n'),
    }),
  ).toStrictEqual([]));
