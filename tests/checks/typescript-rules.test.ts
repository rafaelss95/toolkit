import typescript from 'typescript';
import { expect, test } from 'vitest';
import { parsedSource } from '#source/checks/syntax-tree';
import { typescriptProblems } from '#source/checks/typescript-rules';

test('typescript uses types, enums, and no comments', () => {
  const source = parsedSource(
    'shapes.tsx',
    [
      'interface Shape { name: string }',
      "type Kind = 'stone' | 'tower';",
      'type Mixed = string | null;',
      "enum Color { red = 'red', GREEN = 'green' }",
      "const view = <p style={{}} title='Hello' alt={label}>Merry</p>;",
      "const empty = <p title=''>{label}</p>;",
      '',
    ].join('\n'),
  );
  expect(typescriptProblems('shapes.tsx', source)).toEqual([
    'shapes.tsx uses an interface where a type is required',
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
  expect(typescriptProblems('source/copy.ts', copy)).toEqual([]);
});

test('a comment anywhere in typescript fails', () => {
  const leading = parsedSource('leading.ts', ['/', '/ note', '\nconst one = 1;\n'].join(''));
  expect(typescriptProblems('leading.ts', leading)).toEqual(['leading.ts has a comment']);
  const trailing = parsedSource('trailing.ts', ['const one = 1; /', '* note *', '/\n'].join(''));
  expect(typescriptProblems('trailing.ts', trailing)).toEqual(['trailing.ts has a comment']);
});
