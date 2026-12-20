enum CommitType {
  BUILD = 'build',
  CONTINUOUS_INTEGRATION = 'ci',
  DOCUMENTATION = 'docs',
  FEATURE = 'feat',
  FIX = 'fix',
  PERFORMANCE = 'perf',
  REFACTOR = 'refactor',
  REVERT = 'revert',
  STYLE = 'style',
  TEST = 'test',
}

export function commitTypeTokens(): ReadonlyArray<string> {
  return Object.values(CommitType);
}

export function isConventionalCommitSubject(subject: string): boolean {
  const pattern = new RegExp(
    `^(?:${commitTypeTokens().join('|')})(?:\\([a-z0-9-]+\\))?!?: \\S`,
    'u',
  );
  return pattern.test(subject);
}
