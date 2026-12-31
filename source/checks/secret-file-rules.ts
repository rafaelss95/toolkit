import type { SourceText } from '#source/checks/files';
import type { Configuration } from '#source/configuration';
import { relativePath } from '#source/checks/file-kinds';
import { configuration } from '#source/configuration';
import { isKeyFile } from '#source/git-crypt';

const EXAMPLE_PATTERN = /\.(?:example|sample|template)$/u;
const SECRET_NAME_PATTERN =
  /(?:^|\/)(?:\.dev\.vars(?:\..+)?|\.env(?:\..+)?|[^/]+\.(?:key|key\.b64|p12|pem|pfx))$/u;

export function secretFileProblems(
  root: string,
  { filePath, text }: SourceText,
  { publicKeyFiles }: Configuration = configuration(),
): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  if (publicKeyFiles.includes(path)) {
    return [];
  }
  if (isKeyFile(Buffer.from(text))) {
    return [`${filePath} holds a git-crypt key, take it out of Git and make a new key`];
  }
  return SECRET_NAME_PATTERN.test(path) && !EXAMPLE_PATTERN.test(path)
    ? [
        `${filePath} looks like a key or an environment file, take it out of Git, or name it in publicKeyFiles of toolkit.config.json when anyone may read it`,
      ]
    : [];
}
