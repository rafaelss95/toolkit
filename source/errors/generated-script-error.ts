export class GeneratedScriptError extends Error {
  constructor(fileName: string) {
    super(`Every item of generatedFiles in ${fileName} needs a script.`);
    this.name = 'GeneratedScriptError';
  }
}
