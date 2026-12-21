export class CommitSubjectError extends Error {
  constructor(subject: string) {
    super(`The commit message ${subject} is not a Conventional Commit.`);
    this.name = 'CommitSubjectError';
  }
}
