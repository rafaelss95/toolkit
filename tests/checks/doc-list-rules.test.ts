import { expect, test } from 'vitest';
import type { SourceText } from '#source/checks/files';
import { docListProblems, outdatedReadme } from '#source/checks/doc-list-rules';

const LIST = '- [Harvest](docs/harvest.md): The harvest starts in March';
const LONG_SENTENCE_WORD_COUNT = 98;
const readme = { filePath: '/farm/README.md', text: readmeText('- old') };

function doc(name: string, text: string): SourceText {
  return { filePath: `/farm/docs/${name}`, text };
}

function readmeText(list: string): string {
  return `# Farm\n\n<!-- docs -->\n\n${list}\n\n<!-- /docs -->\n\nThe end.\n`;
}

test('the list has the title and the first sentence of every doc, by title', () => {
  const files = [
    doc('a-soil.md', '# Soil\n\nThe [soil](a-soil.md#ph) rests\nin `v1.2` fields. It is dry.\n'),
    doc('grapes/red.md', '# Red grapes\n\nWho picks them?\n\n## Pickers\n'),
    doc('grapes/seeds.md', '# Red grapes without seeds\n\nThey are new.\n'),
    doc('grapes/white.md', '# Red\n\nIt is a color.\n'),
    doc('license.txt', 'Free.\n'),
    doc('z-harvest.md', '# Harvest\n\nThe harvest starts in March.\n'),
    readme,
    { filePath: '/farm/source/notes.md', text: 'No title.\n' },
  ];
  expect(docListProblems('/farm', files)).toStrictEqual([]);
  expect(outdatedReadme('/farm', files)).toStrictEqual({
    filePath: '/farm/README.md',
    text: readmeText(
      [
        '- [Harvest](docs/z-harvest.md): The harvest starts in March',
        '- [Red](docs/grapes/white.md): It is a color',
        '- [Red grapes](docs/grapes/red.md): Who picks them',
        '- [Red grapes without seeds](docs/grapes/seeds.md): They are new',
        '- [Soil](docs/a-soil.md): The soil rests in `v1.2` fields',
      ].join('\n'),
    ),
  });
});

test('a list that matches the docs stays', () => {
  const files = [
    doc('harvest.md', '# Harvest\n\nThe harvest starts in March.\n'),
    { ...readme, text: readmeText(LIST) },
  ];
  expect(outdatedReadme('/farm', files)).toBeNull();
});

test('a doc of the list needs a title and a sentence below it', () => {
  const texts = [
    'The harvest.\n',
    '# Harvest\n',
    '# Harvest\n\n## March\n',
    '# Harvest\n\n- March.\n',
  ];
  const files = texts.map((text, index) => doc(`${String(index)}.md`, text));
  expect(docListProblems('/farm', [...files, readme])).toStrictEqual(
    texts.map(
      (_text, index) =>
        `docs/${String(index)}.md needs a title and, right below it, a sentence that says what it covers, for the list of the docs in README.md`,
    ),
  );
  expect(outdatedReadme('/farm', [...files, readme])).toBeNull();
});

test('a sentence too long for the list is reported in its doc', () => {
  const files = [
    doc('harvest.md', `# Harvest\n\n${'ripe '.repeat(LONG_SENTENCE_WORD_COUNT)}.\n`),
    readme,
  ];
  expect(docListProblems('/farm', files)).toStrictEqual([
    'docs/harvest.md starts with a sentence too long for the list of the docs in README.md, split it',
  ]);
  expect(outdatedReadme('/farm', files)).toBeNull();
});

test('a list without its end is reported', () => {
  const openReadme = { ...readme, text: '<!-- docs -->\n\n- old\n' };
  expect(docListProblems('/farm', [openReadme])).toStrictEqual([
    'README.md starts the list of the docs and never ends it, add <!-- /docs -->',
  ]);
  expect(outdatedReadme('/farm', [openReadme])).toBeNull();
});

test('a project without the list writes its own', () => {
  const files = [doc('harvest.md', 'No title.\n')];
  const inlineReadme = { ...readme, text: 'It goes between `<!-- docs -->` and its end.\n' };
  const exampleReadme = { ...readme, text: '```sh\n<!-- docs -->\n<!-- /docs -->\n```\n' };
  for (const texts of [files, [...files, inlineReadme], [...files, exampleReadme]]) {
    expect(docListProblems('/farm', texts)).toStrictEqual([]);
    expect(outdatedReadme('/farm', texts)).toBeNull();
  }
});

test('an example of the list in a code block stays as it is', () => {
  const example = '```sh\n# \u{1F347}\n<!-- docs -->\n<!-- /docs -->\n```\n\n';
  const files = [
    doc('harvest.md', '# Harvest\n\nThe harvest starts in March.\n'),
    { ...readme, text: `${example}${readmeText('- old')}` },
  ];
  expect(outdatedReadme('/farm', files)?.text).toBe(`${example}${readmeText(LIST)}`);
});
