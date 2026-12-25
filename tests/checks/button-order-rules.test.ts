import { expect, test } from 'vitest';
import { buttonOrderProblems } from '#source/checks/button-order-rules';

test('the secondary button comes before the primary one', () => {
  const markup = [
    '<div>',
    '  <Button tone={ButtonTone.PRIMARY}>{copy.text.save}</Button>',
    '  <Button tone={ButtonTone.SECONDARY}>{copy.text.cancel}</Button>',
    '</div>',
    '<div>',
    '  <p><Button tone={ButtonTone.DANGER}>{copy.text.remove}</Button></p>',
    '  <p><Button tone={ButtonTone.SECONDARY}>{copy.text.cancel}</Button></p>',
    '</div>',
  ].join('\n');
  const hint = 'puts the secondary button after the primary one, write it first';
  expect(buttonOrderProblems('Form.astro', markup)).toStrictEqual([
    `Form.astro:3 ${hint}`,
    `Form.astro:7 ${hint}`,
  ]);
  expect(buttonOrderProblems('Form.tsx', markup)).toStrictEqual([
    `Form.tsx:3 ${hint}`,
    `Form.tsx:7 ${hint}`,
  ]);
});

test('the right order, buttons of other groups, and other files are left alone', () => {
  const markup = [
    '<section>',
    '  <div><p><Button tone={ButtonTone.PRIMARY}>{copy.text.buy}</Button></p></div>',
    '  <div><p><Button tone={ButtonTone.SECONDARY}>{copy.text.see}</Button></p></div>',
    '</section>',
    '<div>',
    '  <Button tone={ButtonTone.SECONDARY}>{copy.text.cancel}</Button>',
    '  <Button tone={ButtonTone.PRIMARY}>{copy.text.save}</Button>',
    '</div>',
    '<hr><input>',
    '<div><Button tone={ButtonTone.PRIMARY} /></div>',
    '<div><p><Button tone={ButtonTone.SECONDARY} /></p></div>',
    '<p><Badge tone={BadgeTone.PRIMARY} /><Button tone={ButtonTone.SECONDARY} /></p>',
  ].join('\n');
  expect(buttonOrderProblems('Form.astro', markup)).toStrictEqual([]);
  const reversed = '<p><A tone={T.PRIMARY} /><A tone={T.SECONDARY} /></p>';
  expect(buttonOrderProblems('form.ts', reversed)).toStrictEqual([]);
  expect(
    buttonOrderProblems('Form.astro', '<A tone={T.PRIMARY} /><A tone={T.SECONDARY} />'),
  ).toStrictEqual([]);
});
