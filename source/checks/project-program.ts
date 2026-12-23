import { join } from 'node:path';
import typescript from 'typescript';
import type { SourceText } from '#source/checks/files';
import { scriptSections } from '#source/checks/astro-sections';
import { isAstroFile, isScriptFile, normalizedPath } from '#source/checks/file-kinds';

export function projectScripts(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ProjectScripts {
  const { fileNames, options } = projectConfiguration(root);
  const componentScripts = componentScriptsOf(sourceTexts);
  const scriptPaths = sourceTexts.flatMap(({ filePath }) =>
    isScriptFile(filePath) ? [filePath] : [],
  );
  const rootPaths = new Set([fileNames, scriptPaths, [...componentScripts.keys()]].flat());
  const programOptions = { ...options, allowJs: true };
  const host = typescript.createCompilerHost(programOptions, true);
  const program = typescript.createProgram([...rootPaths], programOptions, {
    ...host,
    fileExists: (path) => componentScripts.has(path) || host.fileExists(path),
    getSourceFile: (path, languageVersion) => {
      const text = componentScripts.get(path)?.text ?? host.readFile(path);
      return text == null
        ? undefined
        : typescript.createSourceFile(path, text, languageVersion, true);
    },
  });
  const scripts: ProjectScript[] = [];
  for (const source of program.getSourceFiles()) {
    if (source.isDeclarationFile || program.isSourceFileFromExternalLibrary(source)) {
      continue;
    }
    const filePath = componentScripts.get(source.fileName)?.filePath ?? source.fileName;
    scripts.push({ filePath, source });
  }
  return { checker: program.getTypeChecker(), scripts };
}

function componentScriptsOf(
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyMap<string, SourceText> {
  const scripts = new Map<string, SourceText>();
  for (const { filePath, text } of sourceTexts) {
    if (!isAstroFile(filePath)) {
      continue;
    }
    for (const [index, section] of scriptSections(text).entries()) {
      scripts.set(`${normalizedPath(filePath)}.${String(index)}.ts`, {
        filePath,
        text: section.text,
      });
    }
  }
  return scripts;
}

function projectConfiguration(root: string): typescript.ParsedCommandLine {
  const source = typescript.readJsonConfigFile(join(root, 'tsconfig.json'), (path) =>
    typescript.sys.readFile(path),
  );
  return typescript.parseJsonSourceFileConfigFileContent(source, typescript.sys, root);
}

type ProjectScript = { filePath: string; source: typescript.SourceFile };
type ProjectScripts = { checker: typescript.TypeChecker; scripts: ReadonlyArray<ProjectScript> };
