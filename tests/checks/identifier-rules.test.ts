import { expect, test } from 'vitest';
import { identifierProblems } from '#source/checks/identifier-rules';

const ELEMENT_LOOKUP = ['document.getElement', "ById('hero')"].join('');
const HASH_SELECTOR = ["querySelector('", "#hero')"].join('');

test('an id is the skip target or the target of a reference', () => {
  const sourceTexts = [
    {
      filePath: 'page.astro',
      text: [
        '<main id="content"></main>',
        '<label for="email"></label><input id="email">',
        '<div id="loose"></div>',
        '<svg><use href="#stone"></use><path fill="url(#glow)"></path><g id="stone"></g><g id="glow"></g></svg>',
        '<button aria-controls="menu panel"></button><ul id="menu"></ul>',
        '<a href="/#order"></a><section id="order"></section><section id="faq"></section>',
        '',
      ].join('\n'),
    },
    {
      filePath: 'menu.ts',
      text: `${ELEMENT_LOOKUP};\n${HASH_SELECTOR};\ndocument.querySelector('#menu');\n`,
    },
    { filePath: 'links.ts', text: 'export const faqHref = "/#faq";\n' },
    { filePath: 'style.css', text: '#menu { color: #fff; }\n#loose { color: #abcdef12; }\n' },
    { filePath: 'main.css', text: '@import "#styles/reset.css";\n' },
    { filePath: 'notes.md', text: '<div id="ignored"></div>\n' },
  ];
  expect(identifierProblems(sourceTexts)).toStrictEqual([
    'page.astro gives loose an id',
    'menu.ts uses getElementById',
    'menu.ts selects #hero',
    'style.css selects #loose',
  ]);
});

test('a markup file gives an id once', () => {
  const sourceTexts = [
    {
      filePath: 'form.astro',
      text: '<label for="email"></label><input id="email"><p id="email"></p>\n',
    },
  ];
  expect(identifierProblems(sourceTexts)).toStrictEqual([
    'form.astro gives email an id more than once',
  ]);
});
