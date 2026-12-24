import { newTestParts } from '#source/new-test-parts';
import { newTestOptions } from '#source/new-tests';
import { setStepOutput } from '#source/shell';
import { testProjects } from '#source/test-projects';

const ROOT = process.cwd();
const names: unknown = JSON.parse(process.env.PLAYWRIGHT_PROJECTS ?? '[]');
const projectOptions = Array.isArray(names) ? names.map((name) => `--project=${String(name)}`) : [];
const parts = newTestParts(testProjects(ROOT, [projectOptions, newTestOptions(ROOT)].flat()));
if (parts.length === 0) {
  setStepOutput('parts', '[]');
} else {
  const lines = parts.map(({ project, shard }) => `${project} runs its new tests in part ${shard}`);
  process.stdout.write(`${lines.join('\n')}\n`);
  setStepOutput('parts', JSON.stringify(parts));
}
