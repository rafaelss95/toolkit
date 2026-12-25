import { expect, test } from 'vitest';
import { dialogTitleProblems } from '#source/checks/dialog-title-rules';

const copyFile = {
  filePath: '/shop/source/copy.ts',
  text: "export const copy = { text: { archive: 'Arquivar lote?', archiveBody: 'Arquivar o lote?', answers: 'Como funciona?', leaveDialogTitle: 'Sair agora?', save: 'Salvar' } } as const;\n",
};

test('a dialog title names the operation and never asks', () => {
  const native = {
    filePath: '/shop/src/components/Archive.astro',
    text: '<dialog>\n  <h2 class="archive-title">{copy.text.archive}</h2>\n  <p>{copy.text.archiveBody}</p>\n</dialog>\n',
  };
  const component = {
    filePath: '/shop/src/components/Answers.astro',
    text: '<Dialog class="answers" title={copy.text.answers}>\n  <h3>{copy.text.save}</h3>\n</Dialog>\n',
  };
  const hint = 'name the operation and ask in the text below';
  expect(dialogTitleProblems([copyFile, native, component])).toStrictEqual([
    `source/copy.ts asks a question in the dialog title leaveDialogTitle, ${hint}`,
    `source/copy.ts asks a question in the dialog title archive, ${hint}`,
    `source/copy.ts asks a question in the dialog title answers, ${hint}`,
  ]);
});

test('a question outside a dialog is left alone', () => {
  const page = {
    filePath: '/shop/src/pages/index.astro',
    text: '<main>\n  <h2>{copy.text.answers}</h2>\n  <dialog><h2>{copy.text.save}</h2></dialog>\n  <div role="dialog"><div>{copy.text.save}</div></div>\n  <h2>{copy.text.answers}</h2>\n</main>\n',
  };
  const calmCopy = {
    ...copyFile,
    text: "export const copy = { text: { answers: 'Como?', save: 'Salvar' } };\n",
  };
  expect(dialogTitleProblems([calmCopy, page])).toStrictEqual([]);
  expect(dialogTitleProblems([page])).toStrictEqual([]);
});
