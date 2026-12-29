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

test.each([
  'try { save(); } catch {\n  // note\n}\n',
  'try { save(); } catch { /* note */ }\n',
  'try { save(); } catch {\n  report();\n  // note\n}\n',
  'try { save(); } catch /* note */ {}\n',
  'try { save(); } finally {\n  // note\n}\n',
  'function save(): void {\n  // note\n}\n',
  'function save(): void {\n  /** note */\n}\n',
  'function save(/* note */): void {}\n',
  'if (isOpen) { // note\n  save();\n}\n',
  'class Stone {\n  // note\n}\n',
  'const stones = [\n  // note\n];\n',
  'const stones = [\n  1, // note\n  2,\n];\n',
  'const stone = {\n  size: 1,\n  // note\n};\n',
  'const stone = /* note */ 1;\n',
  `const text = \`\${/* note */ stone}\`;\n`,
  'const view = <p>{/* note */}</p>;\n',
  '/** note */\nsave();\n',
  'save();\n/** note */\n',
  'save();\n/** @type {Stone} */\n',
  '/** @type {Stone} */\nconst stone = 1;\n',
  '#!/usr/bin/env node\n// note\nsave();\n',
])('a comment beside any token fails: %j', (text) => {
  expect(typescriptProblems(parsedSource('stone.tsx', text))).toStrictEqual([
    'stone.tsx has a comment',
  ]);
});

test.each([
  '#!/usr/bin/env node\nsave();\n',
  'try { save(); } catch {}\n',
  "const text = '// note /* note */';\n",
  "const address = 'https://example.com//stone';\n",
  `const text = \`// note \${stone}// note /* note */\`;\n`,
  'const pattern = /https?:\\/\\/[/*]/u;\n',
  'const ratio = width / height / depth;\n',
  'const view = <a href="//example.com">{label}</a>;\n',
])('a text that looks like a comment passes: %j', (text) => {
  expect(typescriptProblems(parsedSource('stone.tsx', text))).toStrictEqual([]);
});

test.each(['<p>// 1</p>', '<p>/* 1 */</p>', '<p>{stone}// 1</p>', '<p><b />// 1</p>'])(
  'a text of an element that looks like a comment passes: %j',
  (markup) => {
    expect(
      typescriptProblems(parsedSource('stone.tsx', `const view = ${markup};\n`)),
    ).toStrictEqual([]);
  },
);
