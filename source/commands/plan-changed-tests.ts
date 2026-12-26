import { changedTestParts } from '#source/changed-test-parts';
import { changedTestOptions } from '#source/changed-tests';
import { setStepOutput } from '#source/shell';
import { testProjects } from '#source/test-projects';

const ROOT = process.cwd();
const names: unknown = JSON.parse(process.env.PLAYWRIGHT_PROJECTS ?? '[]');
const projectOptions = Array.isArray(names) ? names.map((name) => `--project=${String(name)}`) : [];
const testArguments = [projectOptions, '--no-deps', changedTestOptions(ROOT)].flat();
const parts = changedTestParts(testProjects(ROOT, testArguments));
if (parts.length === 0) {
  setStepOutput('parts', '[]');
} else {
  const lines = parts.map(
    ({ project, shard }) => `${project} runs its changed tests in part ${shard}`,
  );
  process.stdout.write(`${lines.join('\n')}\n`);
  setStepOutput('parts', JSON.stringify(parts));
}
