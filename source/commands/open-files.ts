import { reportProblems } from '#source/checks/report';
import { lockedPaths, openFiles } from '#source/encrypted-files';
import { gitCryptKey } from '#source/git-crypt';

const root = process.cwd();
const { GIT_CRYPT_KEY, GITHUB_ACTIONS } = process.env;

function openProblems(locked: ReadonlyArray<string>): ReadonlyArray<string> {
  if (locked.length === 0) {
    return [];
  }
  if (GITHUB_ACTIONS === 'true') {
    return ['run toolkit unlock before the build, so git keeps encrypting the secret files'];
  }
  if (GIT_CRYPT_KEY == null || GIT_CRYPT_KEY.length === 0) {
    return [
      `${String(locked.length)} secret files are encrypted: set GIT_CRYPT_KEY, the git-crypt key in base64, or run git-crypt unlock`,
    ];
  }
  const opened = openFiles(root, gitCryptKey(Buffer.from(GIT_CRYPT_KEY, 'base64')));
  process.stdout.write(`opened ${String(opened.length)} secret files\n`);
  return [];
}

process.exitCode = reportProblems(openProblems(lockedPaths(root)));
