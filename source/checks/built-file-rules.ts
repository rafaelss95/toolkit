import { isEncryptedFile } from '#source/git-crypt';

export function lockedBuiltFileProblems(files: ReadonlyArray<BuiltFile>): ReadonlyArray<string> {
  return files.flatMap(({ path, read }) =>
    isEncryptedFile(read())
      ? [`${path} is still encrypted in the build, run toolkit open before the build`]
      : [],
  );
}

export type BuiltFile = { path: string; read: () => Buffer };
