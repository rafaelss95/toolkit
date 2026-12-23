import { isAstroFile } from '#source/checks/file-kinds';

const classPassPattern = /<([A-Z][A-Za-z0-9]*)\b[^>]*?\sclass(?::list)?=/gsu;
const dynamicTagPattern = /const ([A-Z][A-Za-z0-9]*) = [^;\n]*\? '[a-z]+' : '[a-z]+';/gu;
const renamedTagPattern = /:\s*([A-Z][A-Za-z0-9]*)/gu;
const tagFunctionPattern = /const \{([^}]*)\} = [a-z]\w*Tags\(/gu;
const elementComponents = new Set<string>(['Image', 'Picture']);
const classPropPattern = /^\s*class\??\s*:/mu;
const booleanPropPattern = /^\s*\w+\??\s*:\s*boolean\s*;/gmu;
const maximumBooleanPropCount = 1;

export function componentPropProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isAstroFile(filePath)) {
    return [];
  }
  const { frontmatter, frontmatterBlock, props } = componentParts(text);
  const problems = [...propTypeProblems(filePath, props)];
  const dynamicTags = dynamicTagsOf(frontmatter);
  for (const [, component = ''] of text.slice(frontmatterBlock.length).matchAll(classPassPattern)) {
    if (elementComponents.has(component) || dynamicTags.has(component)) {
      continue;
    }
    problems.push(`${filePath} passes a class to ${component}, give it a prop instead`);
  }
  return problems;
}

function componentParts(text: string): ComponentParts {
  const [frontmatterBlock = '', frontmatter = ''] = /^---\n([\s\S]*?)\n---/u.exec(text) ?? [];
  const [, props = ''] = /type Props = \{([\s\S]*?)\};/u.exec(frontmatter) ?? [];
  return { frontmatter, frontmatterBlock, props };
}

function dynamicTagsOf(frontmatter: string): ReadonlySet<string> {
  const dynamicTags = new Set(
    Array.from(frontmatter.matchAll(dynamicTagPattern), ([, name = '']) => name),
  );
  for (const [, names = ''] of frontmatter.matchAll(tagFunctionPattern)) {
    for (const [, name = ''] of names.matchAll(renamedTagPattern)) {
      dynamicTags.add(name);
    }
  }
  return dynamicTags;
}

function propTypeProblems(filePath: string, props: string): ReadonlyArray<string> {
  const problems: string[] = [];
  if (classPropPattern.test(props)) {
    problems.push(`${filePath} accepts a class prop, take a prop that names the choice instead`);
  }
  const booleanPropCount = [...props.matchAll(booleanPropPattern)].length;
  if (booleanPropCount > maximumBooleanPropCount) {
    problems.push(
      `${filePath} takes ${String(booleanPropCount)} boolean props, pick the look with an enum and keep at most one boolean for a state`,
    );
  }
  return problems;
}

type ComponentParts = { frontmatter: string; frontmatterBlock: string; props: string };
