import { join } from 'node:path';

export function repositoryRoot(): string {
  return join(import.meta.dirname, '..');
}
