import { expect, test } from 'vitest';
import { writeTree } from '#tests/temporary-files';
import { runToolkit } from '#tests/toolkit-command';

function deliver(root: string, token: string): Delivery {
  const { status, stdout } = runToolkit(root, ['deliver'], { TOOLKIT_TOKEN: token });
  return { output: stdout, status };
}

test('a project without a delivery has nothing to send', () => {
  expect(deliver(writeTree({}), 'token')).toStrictEqual({
    output: 'toolkit.config.json sets no delivery\n',
    status: 0,
  });
});

test('a delivery needs the token, and skips files that the run did not make', () => {
  const delivery = { files: ['out/menu.pdf'], repository: 'shop/private' };
  const root = writeTree({ 'toolkit.config.json': JSON.stringify({ delivery }) });
  expect(deliver(root, '').status).toBe(1);
  expect(deliver(root, 'token')).toStrictEqual({
    output: 'no file to deliver was made in this run\n',
    status: 0,
  });
});

test('two files to deliver with the same name stop the delivery', () => {
  const delivery = { files: ['a/menu.pdf', 'b/menu.pdf'], repository: 'shop/private' };
  const root = writeTree({ 'toolkit.config.json': JSON.stringify({ delivery }) });
  expect(deliver(root, 'token')).toStrictEqual({
    output: 'delivery names menu.pdf more than once, give each file its own name\n',
    status: 1,
  });
});

type Delivery = { output: string; status: number | null };
