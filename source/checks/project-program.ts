import { join } from 'node:path';
import typescript from 'typescript';
import type { SourceText } from '#source/checks/files';
import { componentProgramText, scriptSections } from '#source/checks/astro-sections';
import { isAstroFile, isScriptFile, normalizedPath } from '#source/checks/file-kinds';

const LINE_PATTERN = /.+/gu;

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
  const programOptions = {
    ...options,
    allowJs: true,
    moduleDetection: typescript.ModuleDetectionKind.Force,
  };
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
    const component = componentScripts.get(source.fileName);
    scripts.push({
      filePath: component?.filePath ?? source.fileName,
      isModule: component?.isModule ?? true,
      source,
    });
  }
  return { checker: program.getTypeChecker(), scripts };
}

function componentScriptsOf(
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyMap<string, ComponentScript> {
  const scripts = new Map<string, ComponentScript>();
  for (const { filePath, text } of sourceTexts) {
    if (!isAstroFile(filePath)) {
      continue;
    }
    const path = normalizedPath(filePath);
    scripts.set(`${path}.tsx`, { filePath, isModule: false, text: componentProgramText(text) });
    for (const [index, section] of scriptSections(text).entries()) {
      const lineBreaks = text.slice(0, section.start).replaceAll(LINE_PATTERN, '');
      const extension = section.kind === typescript.ScriptKind.TSX ? 'tsx' : 'ts';
      scripts.set(`${path}.${String(index)}.${extension}`, {
        filePath,
        isModule: true,
        text: `${lineBreaks}${section.text}`,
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

type ComponentScript = { filePath: string; isModule: boolean; text: string };
type ProjectScript = { filePath: string; isModule: boolean; source: typescript.SourceFile };
export type ProjectScripts = {
  checker: typescript.TypeChecker;
  scripts: ReadonlyArray<ProjectScript>;
};
