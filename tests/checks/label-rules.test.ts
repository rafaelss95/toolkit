import { expect, test } from 'vitest';
import { labelProblems } from '#source/checks/label-rules';

test('a form field has a label', () => {
  const text = [
    '<label for="email">E-mail</label>',
    '<input id="email" type="email">',
    '<label>Name <input type="text"></label>',
    '<label for={fieldId}>Phone</label>',
    '<input id={fieldId} type="tel">',
    '<input aria-label={copy.text.search} type="search">',
    '<select aria-labelledby="size-title"></select>',
    '<input type="hidden" value="1">',
    '<input {...attributes}>',
    "<input type='text'>",
    '<textarea></textarea>',
    '',
  ].join('\n');
  expect(labelProblems('form.astro', text)).toStrictEqual([
    "form.astro has a form field without a label: <input type='text'>",
    'form.astro has a form field without a label: <textarea>',
  ]);
  expect(labelProblems('form.ts', '<input>')).toStrictEqual([]);
});
