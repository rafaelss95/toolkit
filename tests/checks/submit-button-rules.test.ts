import { expect, test } from 'vitest';
import { submitButtonProblems } from '#source/checks/submit-button-rules';

test('the button that sends a form always answers a press', () => {
  const markup = [
    '<form>',
    '  <button aria-describedby="reason" disabled type="submit">{copy.text.save}</button>',
    '  <Button disabled={!isValid(form) && count > 1} type="submit" />',
    "  <button aria-disabled={isBusy} type={'submit'}>{copy.text.send}</button>",
    '  <Button disabled={isBlocked({ fruit: { name } })} type="submit" />',
    '</form>',
  ].join('\n');
  const hint = 'disables the button that sends the form, let it be pressed and show the errors';
  expect(submitButtonProblems('Form.astro', markup)).toStrictEqual([
    `Form.astro:2 ${hint}`,
    `Form.astro:3 ${hint}`,
    `Form.astro:4 ${hint}`,
    `Form.astro:5 ${hint}`,
  ]);
});

test('another button, a disabled class, and other files are left alone', () => {
  const markup = [
    '<button disabled type="button">{copy.text.next}</button>',
    '<button class="save disabled" type="submit">{copy.text.save}</button>',
    '<Button data-note="disabled" type="submit" />',
    '<button aria-disabled="false" type="submit">{copy.text.save}</button>',
    '<Button disabled={false} type="submit" />',
  ].join('\n');
  expect(submitButtonProblems('Form.astro', markup)).toStrictEqual([]);
  expect(submitButtonProblems('form.css', '<button disabled type="submit">')).toStrictEqual([]);
});
