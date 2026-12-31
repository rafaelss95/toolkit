import { expect, test } from 'vitest';
import { centeredIconProblems } from '#source/checks/centered-icon-rules';

const settings = { classes: ['lock'], marks: ['lockMarkup()'] };
const markupFiles = [
  {
    filePath: 'source/page.html',
    text: '<button class="opener wide"><svg></svg>Open</button><a class="plain">Read</a><a data-class="noted"><svg></svg>See</a>',
  },
  {
    filePath: 'source/menu.ts',
    text: [
      ['const menu = `<a class="item">$', '{GRAPE_ICON}Grapes</a>'].join(''),
      ['<label class="secret">$', '{lockMarkup()}Pears</label>`;'].join(''),
    ].join(''),
  },
  {
    filePath: 'src/card.astro',
    text: [
      "<a class:list={['listed', { open: isOpen, wide: isWide }]} href='/'><GrapeIcon /></a>",
      "<button className={isOpen ? 'shown' : 'closed'}><GrapeIcon /></button>",
      '<div class="card wide">Grapes</div>',
    ].join(''),
  },
  { filePath: 'tests/menu.test.ts', text: '<a class="tested"><svg></svg>Open</a>' },
];

function problemsOf(style: string): ReadonlyArray<string> {
  return centeredIconProblems(
    [...markupFiles, { filePath: 'source/page.css', text: style }],
    settings,
  );
}

test.each([
  '.list .opener { align-items: end; }',
  '.wide:hover { display: block; }',
  'button.opener.pressed { display: block; }',
  '.listed { display: block; }',
  '.listed.wide { display: block; }',
  '.closed { display: block; }',
  '.other, .item { display: inline-block; }',
  '.secret { @media (width >= 48rem) { display: block; } }',
  '.opener { color: red; &:hover { display: inline; } }',
])('a rule that takes an icon off the center of its text fails: %s', (style) => {
  expect(problemsOf(style)).toHaveLength(1);
  expect(problemsOf(style).join('')).toContain('off the center of its text');
});

test.each([
  '.opener svg { vertical-align: middle; }',
  '.opener > svg { margin-top: 0.125rem; }',
  '.lock { translate: 0 -1px; }',
  '.plain svg { transform: translateY(1px); }',
])('a rule that moves an icon by hand fails: %s', (style) => {
  expect(problemsOf(style)).toHaveLength(1);
  expect(problemsOf(style).join('')).toContain('moves the icon');
});

test.each([
  '.noted { display: block; }',
  '.opener::before { display: block; }',
  '.opener { color: red; &::before { display: block; } }',
  '.opener { align-items: center; display: flex; }',
  '.plain, .tested { display: block; }',
  '.card.wide, div.wide { display: block; }',
  '.opener svg { margin-top: 0; transform: rotate(180deg); }',
  '.lock { position: absolute; top: -0.25rem; }',
  '.opener { display: flex; .note { display: block; } }',
])('a rule that keeps the icons in the center passes: %s', (style) => {
  expect(problemsOf(style)).toStrictEqual([]);
});

test('a project that does not ask for centered icons keeps its own places', () => {
  const file = { filePath: 'source/page.css', text: '.opener { display: block; }' };
  expect(centeredIconProblems([...markupFiles, file], null)).toStrictEqual([]);
});
