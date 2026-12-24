import { reportProblems } from '#source/checks/report';
import { gitCryptKey } from '#source/git-crypt';
import { lockPictures, openPictures } from '#source/locked-pictures';

const OPEN_OPTION = '--open';
const ROOT = process.cwd();
const { GIT_CRYPT_KEY } = process.env;

if (GIT_CRYPT_KEY == null || GIT_CRYPT_KEY.length === 0) {
  process.exitCode = reportProblems([
    'toolkit pictures needs GIT_CRYPT_KEY, the git-crypt key in base64',
  ]);
} else {
  const key = gitCryptKey(Buffer.from(GIT_CRYPT_KEY, 'base64'));
  if (process.argv.includes(OPEN_OPTION)) {
    process.stdout.write(
      openPictures(ROOT, key)
        ? 'the build starts from the pictures of an earlier one\n'
        : 'the build makes every picture\n',
    );
  } else {
    process.stdout.write(
      lockPictures(ROOT, key) ? 'the pictures are ready for the cache\n' : 'no picture to keep\n',
    );
  }
}
