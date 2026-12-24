import type { TestProject } from '#source/test-projects';

const TESTS_IN_ONE_PART = 480;

export function newTestParts(projects: ReadonlyArray<TestProject>): ReadonlyArray<NewTestPart> {
  return projects.flatMap(({ name, testCount }) => {
    const partCount = Math.ceil(testCount / TESTS_IN_ONE_PART);
    return [...Array.from({ length: partCount }).keys()].map((index) => ({
      project: name,
      shard: `${String(index + 1)}/${String(partCount)}`,
    }));
  });
}

type NewTestPart = { project: string; shard: string };
