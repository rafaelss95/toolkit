import { expect, test } from 'vitest';
import { overrideProblems } from '#source/checks/css-override-rules';

const BREAKPOINTS = [
  '@custom-media --large-screen (min-width: 64rem);',
  '@custom-media --medium-screen (min-width: 40rem);',
  '@custom-media --narrow-layout (width < 48rem) and (height >= 30rem), (orientation: portrait);',
  '@custom-media --rail-layout (min-width: 48rem) and (orientation: landscape), (orientation: landscape) and (height < 30rem);',
  '@custom-media --short-screen (max-height: 47.5rem);',
  '@custom-media --side-layout (orientation: landscape) and (height < 30rem);',
  '@custom-media --small-screen (width < 40rem);',
  '@custom-media --tall-screen (height > 47.5rem);',
  '@custom-media --wide-layout (min-width: 48rem) and (orientation: landscape) and (height >= 30rem);',
  '',
].join('\n');

function problems(filePath: string, style: string): ReadonlyArray<string> {
  return overrideProblems(filePath, `${BREAKPOINTS}${style}`);
}

test('a declaration may not override another one on the same element', () => {
  expect(
    problems('card.css', '.card {\n  display: flex;\n}\n\n.list .card {\n  display: block;\n}\n'),
  ).toStrictEqual(['card.css sets display in ".list .card" over ".card"']);
  expect(
    problems(
      'card.css',
      '.card {\n  gap: 1rem;\n\n  @media (--medium-screen) {\n    gap: 2rem;\n  }\n}\n',
    ),
  ).toStrictEqual(['card.css sets gap in ".card" over ".card"']);
  expect(
    problems(
      'card.css',
      '.card {\n  padding: 1rem;\n}\n\n.card:hover {\n  padding-top: 2rem;\n}\n',
    ),
  ).toStrictEqual(['card.css sets padding-top in ".card:hover" over ".card"']);
  expect(
    problems(
      'card.css',
      '.gallery .card {\n  color: red;\n}\n\n.gallery[data-mode] .card {\n  color: blue;\n}\n',
    ),
  ).toStrictEqual(['card.css sets color in ".gallery[data-mode] .card" over ".gallery .card"']);
});

test('exclusive conditions keep declarations apart', () => {
  const exclusive = [
    '.card {\n  @media (--small-screen) {\n    gap: 1rem;\n  }\n\n  @media (--medium-screen) {\n    gap: 2rem;\n  }\n}',
    '.card {\n  @media (prefers-reduced-motion: no-preference) {\n    transition: opacity 0.2s;\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    transition: none;\n  }\n}',
    '.card:hover {\n  @media (hover: hover) {\n    color: red;\n  }\n}',
    '.card:not(:hover) {\n  color: blue;\n}',
    '.tab[aria-selected="false"] {\n  color: gray;\n}',
    '.tab[aria-selected="true"] {\n  color: green;\n}',
    '.list:not([data-open]) .item {\n  opacity: 0;\n}',
    '.list[data-open] .item {\n  opacity: 1;\n}',
    '.link {\n  outline: 0.125rem solid;\n}',
    '.link:focus-visible {\n  outline-offset: 0.125rem;\n}',
    '@keyframes fade {\n  from {\n    opacity: 0;\n  }\n\n  to {\n    opacity: 1;\n  }\n}',
  ].join('\n\n');
  expect(problems('card.css', exclusive)).toStrictEqual([]);
});

test('a short screen and a tall screen never overlap', () => {
  expect(
    problems(
      'list.css',
      '.card {\n  @media (--large-screen) and (--short-screen) {\n    gap: 0.5rem;\n  }\n\n  @media (--large-screen) and (--tall-screen) {\n    gap: 1.5rem;\n  }\n}\n',
    ),
  ).toStrictEqual([]);
  expect(
    problems(
      'list.css',
      '.card {\n  gap: 1rem;\n\n  @media (--short-screen) {\n    gap: 0.5rem;\n  }\n}\n',
    ),
  ).toStrictEqual(['list.css sets gap in ".card" over ".card"']);
});

test('layouts whose queries exclude each other never overlap', () => {
  expect(
    problems(
      'panel.css',
      '.panel {\n  @media (--narrow-layout) {\n    display: block;\n  }\n\n  @media (--wide-layout) {\n    display: flex;\n  }\n}\n',
    ),
  ).toStrictEqual([]);
  expect(
    problems(
      'panel.css',
      '.panel {\n  @media (--small-screen) {\n    gap: 1rem;\n  }\n\n  @media (--wide-layout) {\n    gap: 2rem;\n  }\n}\n',
    ),
  ).toStrictEqual([]);
  expect(
    problems(
      'panel.css',
      '.panel {\n  @media (--small-screen) {\n    gap: 1rem;\n  }\n\n  @media (--narrow-layout) {\n    gap: 2rem;\n  }\n}\n',
    ),
  ).toStrictEqual(['panel.css sets gap in ".panel" over ".panel"']);
});

test('a layout overlaps another one when some screen matches both', () => {
  expect(
    problems(
      'panel.css',
      '.bar {\n  @media (--wide-layout) {\n    top: 0;\n  }\n\n  @media (--side-layout) {\n    top: 1rem;\n  }\n\n  @media (--narrow-layout) {\n    top: 2rem;\n  }\n}\n',
    ),
  ).toStrictEqual([]);
  expect(
    problems(
      'panel.css',
      '.rail {\n  @media (--rail-layout) {\n    gap: 1rem;\n  }\n\n  @media (--narrow-layout) {\n    gap: 2rem;\n  }\n}\n',
    ),
  ).toStrictEqual([]);
  expect(
    problems(
      'panel.css',
      '.rail {\n  @media (--rail-layout) {\n    gap: 1rem;\n  }\n\n  @media (--side-layout) {\n    gap: 2rem;\n  }\n}\n',
    ),
  ).toStrictEqual(['panel.css sets gap in ".rail" over ".rail"']);
});

test('the project breakpoints come from its style sheets and px counts as rem', () => {
  expect(
    overrideProblems(
      'card.css',
      '@custom-media --compact (max-width: 640px);\n.card {\n  @media (--compact) {\n    gap: 1rem;\n  }\n\n  @media screen and (min-width: 41rem) {\n    gap: 2rem;\n  }\n\n  @media (--unknown) {\n    color: red;\n  }\n}\n\n.link {\n  @media not (hover: none) {\n    color: blue;\n  }\n\n  @media (hover: none) {\n    color: green;\n  }\n}\n',
    ),
  ).toStrictEqual([]);
  expect(
    overrideProblems(
      'card.css',
      '.card {\n  @media only screen and (hover) {\n    gap: 1rem;\n  }\n\n  @media (width >= 40rem) {\n    gap: 2rem;\n  }\n}\n',
    ),
  ).toStrictEqual(['card.css sets gap in ".card" over ".card"']);
});
