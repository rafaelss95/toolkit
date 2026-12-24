import { StoppedPageError } from '#source/errors/stopped-page-error';

export async function namedProblems(
  pageLabel: string,
  problems: Promise<ReadonlyArray<string>>,
): Promise<ReadonlyArray<string>> {
  try {
    return await problems;
  } catch (error) {
    throw new StoppedPageError(pageLabel, { cause: error });
  }
}
