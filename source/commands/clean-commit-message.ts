import { readFileSync, writeFileSync } from 'node:fs';
import { reportProblems } from '#source/checks/report';
import { withoutAttribution } from '#source/tool-attribution';

const firstCommandArgumentIndex = 2;
const [messagePath] = process.argv.slice(firstCommandArgumentIndex);
if (messagePath == null) {
  process.exitCode = reportProblems([
    'toolkit commit-message needs the path of the commit message',
  ]);
} else {
  writeFileSync(messagePath, withoutAttribution(readFileSync(messagePath, 'utf8')));
}
