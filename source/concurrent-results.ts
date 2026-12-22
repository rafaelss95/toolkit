export async function concurrentResults<T>(
  tasks: ReadonlyArray<ConcurrentTask<T>>,
  laneCount: number,
): Promise<ReadonlyArray<T>> {
  const results: T[] = [];
  const queue = tasks.entries();
  const lanes = Array.from({ length: laneCount }, async () => {
    for (const [index, task] of queue) {
      results[index] = await task();
    }
  });
  await Promise.all(lanes);
  return results;
}

export type ConcurrentTask<T> = () => Promise<T>;
