import { expect, test } from 'vitest';
import { parsedSource } from '#source/checks/syntax-tree';
import { valueProblems } from '#source/checks/value-rules';

test('absent values are null and object types are named', () => {
  const source = parsedSource(
    'values.ts',
    [
      'function read(): string | null {',
      '  return undefined;',
      '}',
      'let current = undefined;',
      'current = undefined;',
      'const record = { value: undefined };',
      'function inline(options: { name: string }) {}',
      'type Named = { name: string };',
      'if (current === undefined) {}',
      'if (undefined !== current) {}',
      'if (current == null) {}',
      '',
    ].join('\n'),
  );
  expect(valueProblems('values.ts', source)).toEqual([
    'values.ts returns undefined where null is required',
    'values.ts assigns undefined where null is required',
    'values.ts assigns undefined where null is required',
    'values.ts assigns undefined where null is required',
    'values.ts uses an inline object type where a named type is required',
    'values.ts compares to undefined with a strict equality operator, use == null or != null instead',
    'values.ts compares to undefined with a strict equality operator, use == null or != null instead',
  ]);
});
