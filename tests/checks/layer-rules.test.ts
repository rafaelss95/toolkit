import { expect, test } from 'vitest';
import { layerProblems } from '#source/checks/layer-rules';

test('z-index and layer properties use the layer tokens', () => {
  const style = [
    '.header { z-index: var(--header-layer, var(--layer-header)); }',
    '.tooltip { z-index: 40; }',
    '.shell { --header-layer: 1; --card-layer: var(--layer-raised); }',
    '.track { z-index: 0; }',
    '.below { z-index: -1; }',
    '.note::after { content: "z-index: 9"; }',
    '',
  ].join('\n');
  expect(layerProblems('stack.css', style)).toEqual([
    'stack.css sets z-index with a number, use a layer token such as var(--layer-raised)',
    'stack.css sets --header-layer with a number, use a layer token such as var(--layer-raised)',
    'stack.css sets z-index with a number, use a layer token such as var(--layer-raised)',
  ]);
});
