import typescript from 'typescript';
import { expect, test } from 'vitest';
import { parsedSource } from '#source/checks/syntax-tree';
import { typescriptProblems } from '#source/checks/typescript-rules';

test('typescript uses types, enums, and no comments', () => {
  const source = parsedSource(
    'shapes.tsx',
    [
      "type Kind = 'stone' | 'tower';",
      'type Mixed = string | null;',
      "enum Color { red = 'red', GREEN = 'green' }",
      "const view = <p alt={label} style={{}} title='Hello'>Merry</p>;",
      "const empty = <p title=''>{label}</p>;",
      '',
    ].join('\n'),
  );
  expect(typescriptProblems(source)).toStrictEqual([
    'shapes.tsx uses a literal union where an enum is required',
    'shapes.tsx uses a lowercase enum member red',
    'shapes.tsx uses an inline style',
    'shapes.tsx has visible text outside source/copy.ts',
    'shapes.tsx has visible text outside source/copy.ts',
  ]);
  const copy = parsedSource(
    'source/copy.ts',
    "const view = <p title='Início'>Boas-vindas</p>;\n",
    typescript.ScriptKind.TSX,
  );
  expect(typescriptProblems(copy)).toStrictEqual([]);
});

test('the attributes of an element are sorted', () => {
  const unsorted = parsedSource(
    'field.tsx',
    'const view = <Field onChange={save} label={label} />;\n',
  );
  expect(typescriptProblems(unsorted)).toStrictEqual([
    'field.tsx:1 must sort the attributes alphabetically on <Field>',
  ]);
  const sorted = parsedSource('field.tsx', 'const view = <Field isOpen label={label} />;\n');
  expect(typescriptProblems(sorted)).toStrictEqual([]);
  const spread = parsedSource(
    'field.tsx',
    'const view = <Field label={label} {...field} id={id} />;\n',
  );
  expect(typescriptProblems(spread)).toStrictEqual([]);
});

test('a comment anywhere in typescript fails', () => {
  const leading = parsedSource('leading.ts', '// note\nconst one = 1;\n');
  expect(typescriptProblems(leading)).toStrictEqual(['leading.ts has a comment']);
  const trailing = parsedSource('trailing.ts', 'const one = 1; /* note */\n');
  expect(typescriptProblems(trailing)).toStrictEqual(['trailing.ts has a comment']);
});
