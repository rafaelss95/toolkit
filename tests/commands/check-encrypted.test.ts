import { expect, test } from 'vitest';
import { startRepository } from '#tests/git-repository';
import { secretTree } from '#tests/secret-tree';
import { writeTree } from '#tests/temporary-files';
import { runToolkit } from '#tests/toolkit-command';

test('a secret file committed in plain text fails, and a project without secrets passes', () => {
  const failing = runToolkit(secretTree(), ['encrypted']);
  expect(failing.status).toBe(1);
  expect(failing.stdout).toContain('secret/pears.txt is committed without encryption');
  const plain = writeTree({ 'shop.txt': 'shop' });
  startRepository(plain);
  expect(runToolkit(plain, ['encrypted']).status).toBe(0);
});
