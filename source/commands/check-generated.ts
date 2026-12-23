import type { GeneratedSettings } from '#source/configuration';
import { reportProblems } from '#source/checks/report';
import { configuration } from '#source/configuration';
import {
  baseFingerprint,
  changedGeneratedFiles,
  currentFingerprint,
  scriptsOfFile,
} from '#source/generated-files';
import { hasSameLook, isPictureFile } from '#source/generated-looks';
import { runPackageScript } from '#source/package-scripts';
import { runCommand } from '#source/shell';

const MAXIMUM_PASS_COUNT = 3;
const BASE_REF = process.env.GENERATED_BASE_REF ?? 'origin/main';
const IS_CHECK = process.argv.includes('--check');
const { generatedFiles: outputs } = configuration();
const ROOT = process.cwd();
const lastFingerprints = new Map<string, string>(
  outputs.map((output) => [output.script, baseFingerprint(ROOT, output, BASE_REF)]),
);

function hasRunAgain(output: GeneratedSettings): boolean {
  if (currentFingerprint(ROOT, output) === lastFingerprints.get(output.script)) {
    return false;
  }
  runPackageScript(ROOT, output.script);
  keepCommittedLooks();
  lastFingerprints.set(output.script, currentFingerprint(ROOT, output));
  return true;
}

function keepCommittedLooks(): void {
  for (const file of changedGeneratedFiles(ROOT, outputs)) {
    if (!isPictureFile(file) || !hasSameLook(ROOT, file)) {
      continue;
    }
    runCommand({ parameters: ['checkout', '--quiet', '--', file], program: 'git', root: ROOT });
    process.stdout.write(`${file} looks the same, so the committed file stays\n`);
  }
}

for (let passNumber = 1; passNumber <= MAXIMUM_PASS_COUNT; passNumber += 1) {
  const ranAgain = outputs.filter((output) => hasRunAgain(output));
  if (ranAgain.length === 0) {
    break;
  }
}
const changedFiles = changedGeneratedFiles(ROOT, outputs);
if (IS_CHECK) {
  process.exitCode = reportProblems(
    changedFiles.map(
      (file) =>
        `${file} changes when ${scriptsOfFile(file, outputs).join(' and ')} runs again, commit what toolkit generated makes`,
    ),
  );
} else {
  process.stdout.write(`${[...changedFiles, 'the generated files are up to date'].join('\n')}\n`);
}
