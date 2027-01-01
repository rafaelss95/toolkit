import { expect, test } from 'vitest';
import { renderProblems } from '#source/checks/render-rules';

function component(markupLines: ReadonlyArray<string>): string {
  return ['---', 'const count = 0;', '---', ...markupLines, ''].join('\n');
}

test('a condition before markup is a boolean, a comparison, or a negation', () => {
  const text = component([
    '{isOpen && <p />}',
    '{!isProduction && hasExitOffer && (<p />)}',
    '{card.isDone && <p />}',
    '{count > 0 && <p />}',
    '{data != null && (<p />)}',
    "{class:list={['a', isCompact && 'b']}}",
  ]);
  expect(renderProblems('src/components/Good.astro', text)).toStrictEqual([]);
});

test('a number or an object before markup could print itself, so it fails', () => {
  const text = component(['{count && <p />}', '{isOpen && items.length && (<p />)}']);
  expect(renderProblems('src/components/Leak.astro', text)).toStrictEqual([
    'src/components/Leak.astro renders {count && ...}, which shows a 0 on the page, compare it as in count != null',
    'src/components/Leak.astro renders {items.length && ...}, which shows a 0 on the page, compare it as in items.length != null',
  ]);
});

test('one value compared with enum members twice in markup asks for a switch', () => {
  const text = component([
    '{variant === ButtonVariant.BAR && <a />}',
    '{variant === ButtonVariant.FULL && <a />}',
    '{level === DrawingLevel.DETAILED && <span />}',
  ]);
  expect(renderProblems('src/components/Variant.astro', text)).toStrictEqual([
    'src/components/Variant.astro compares variant with an enum 2 times in markup, choose with a switch',
  ]);
});

test('only Astro components with a closed frontmatter are read', () => {
  expect(renderProblems('src/scripts/maps.ts', '{count && <p />}')).toStrictEqual([]);
  expect(
    renderProblems('src/components/Open.astro', '---\nconst count = 0;\n{count && <p />}'),
  ).toStrictEqual([]);
});
