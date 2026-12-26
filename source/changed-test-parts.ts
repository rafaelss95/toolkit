import type { TestProject } from '#source/test-projects';

const TESTS_IN_ONE_PART = 360;
const WEBKIT_TESTS_IN_ONE_PART = 150;

export function changedTestParts(
  projects: ReadonlyArray<TestProject>,
): ReadonlyArray<ChangedTestPart> {
  return projects.flatMap(({ browserName, name, testCount }) => {
    const partSize = browserName === 'webkit' ? WEBKIT_TESTS_IN_ONE_PART : TESTS_IN_ONE_PART;
    const partCount = Math.ceil(testCount / partSize);
    return [...Array.from({ length: partCount }).keys()].map((index) => ({
      project: name,
      shard: `${String(index + 1)}/${String(partCount)}`,
    }));
  });
}

type ChangedTestPart = { project: string; shard: string };
