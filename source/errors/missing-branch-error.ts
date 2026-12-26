export class MissingBranchError extends Error {
  constructor(name: string, options?: ErrorOptions) {
    super(
      `The ${name} branch of origin is missing, so the changed tests have nothing to compare with.`,
      options,
    );
    this.name = 'MissingBranchError';
  }
}
