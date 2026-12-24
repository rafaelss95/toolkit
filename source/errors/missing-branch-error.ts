export class MissingBranchError extends Error {
  constructor(name: string) {
    super(
      `The ${name} branch of origin is missing, so the new tests have nothing to compare with.`,
    );
    this.name = 'MissingBranchError';
  }
}
