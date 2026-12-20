import { commitTypeTokens, isConventionalCommitSubject } from '#source/checks/commit-type';

export function commitMessageProblems(text: string): ReadonlyArray<string> {
  const [firstLine = ''] = text.split('\n');
  const subject = firstLine.trim();
  if (isConventionalCommitSubject(subject)) {
    return [];
  }
  return [
    'Commit subject must be a Conventional Commit.',
    `Allowed types: ${commitTypeTokens().join(', ')}`,
    `Got: ${subject}`,
  ];
}
