import { copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startRepository } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';

const FIXTURE_FOLDER = join(import.meta.dirname, 'fixtures/git-crypt');
const ENCRYPTED_PATH = join(FIXTURE_FOLDER, 'grapes.encrypted');
export const encrypted = readFileSync(ENCRYPTED_PATH);
export const keyFile = readFileSync(join(FIXTURE_FOLDER, 'test.key'));
export const SECRET_TEXT = 'Grapes picked this morning\n';

export function secretTree(): string {
  const root = writeTree({
    '.gitattributes': 'secret/** filter=git-crypt diff=git-crypt\n',
    'secret/pears.txt': 'pears',
    'shop.txt': 'shop',
  });
  copyFileSync(ENCRYPTED_PATH, join(root, 'secret/grapes.txt'));
  startRepository(root);
  return root;
}
