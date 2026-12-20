import { expect, test } from 'vitest';
import { lineHeightProblems } from '#source/checks/line-height-rules';

test('line heights use the line height tokens', () => {
  const style = [
    '.title { line-height: var(--line-height-tight); }',
    '.body { line-height: 1.5; }',
    '.caption { line-height: 1.125rem; }',
    '.bar { line-height: var(--toolbar-height); }',
    '.card { --card-line-height: 1.4; }',
    '.reset { line-height: inherit; }',
    '.note::after { content: "line-height: 2"; }',
    '',
  ].join('\n');
  expect(lineHeightProblems('type.css', style)).toEqual([
    'type.css sets line-height with a number, use a line height token such as var(--line-height-normal)',
    'type.css sets line-height with a number, use a line height token such as var(--line-height-normal)',
    'type.css sets --card-line-height with a number, use a line height token such as var(--line-height-normal)',
  ]);
});
