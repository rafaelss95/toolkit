import { isAstroFile } from '#source/checks/file-kinds';

const FRONTMATTER_PATTERN = /^---\n([\s\S]*?)\n---/u;
const PROPS_TYPE_PATTERN = /type Props = \{([\s\S]*?)\};/u;
const CLASS_PASS_PATTERN = /<([A-Z][A-Za-z0-9]*)\b[^>]*?\sclass(?::list)?=/gsu;
const DYNAMIC_TAG_PATTERN = /const ([A-Z][A-Za-z0-9]*) = [^;\n]*\? '[a-z]+' : '[a-z]+';/gu;
const RENAMED_TAG_PATTERN = /:\s*([A-Z][A-Za-z0-9]*)/gu;
const TAG_FUNCTION_PATTERN = /const \{([^}]*)\} = [a-z]\w*Tags\(/gu;
const elementComponents = new Set<string>(['Image', 'Picture']);
const CLASS_PROP_PATTERN = /^\s*class\??\s*:/mu;
const BOOLEAN_PROP_PATTERN = /^\s*\w+\??\s*:\s*boolean\s*;/gmu;
const MAXIMUM_BOOLEAN_PROP_COUNT = 1;
const PROPS_CAST_PATTERN = /\bAstro\.props\s+as\b/u;
const PROPS_NAME_PATTERN = /^(?:export )?(?:interface|type) Props\b|^import\b[^;]*\bProps\s*[,}]/mu;
const PROPS_READ_PATTERN = /\bAstro\.props\b/u;

export function componentPropProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isAstroFile(filePath)) {
    return [];
  }
  const { frontmatter, frontmatterBlock, props } = componentParts(text);
  const problems = [
    propNameProblems(filePath, text, frontmatter),
    propTypeProblems(filePath, props),
  ].flat();
  const dynamicTags = dynamicTagsOf(frontmatter);
  for (const [, component = ''] of text
    .slice(frontmatterBlock.length)
    .matchAll(CLASS_PASS_PATTERN)) {
    if (elementComponents.has(component) || dynamicTags.has(component)) {
      continue;
    }
    problems.push(`${filePath} passes a class to ${component}, give it a prop instead`);
  }
  return problems;
}

function componentParts(text: string): ComponentParts {
  const [frontmatterBlock = '', frontmatter = ''] = FRONTMATTER_PATTERN.exec(text) ?? [];
  const [, props = ''] = PROPS_TYPE_PATTERN.exec(frontmatter) ?? [];
  return { frontmatter, frontmatterBlock, props };
}

function dynamicTagsOf(frontmatter: string): ReadonlySet<string> {
  const dynamicTags = new Set(
    Array.from(frontmatter.matchAll(DYNAMIC_TAG_PATTERN), ([, name = '']) => name),
  );
  for (const [, names = ''] of frontmatter.matchAll(TAG_FUNCTION_PATTERN)) {
    for (const [, name = ''] of names.matchAll(RENAMED_TAG_PATTERN)) {
      dynamicTags.add(name);
    }
  }
  return dynamicTags;
}

function propNameProblems(
  filePath: string,
  text: string,
  frontmatter: string,
): ReadonlyArray<string> {
  const problems: string[] = [];
  if (PROPS_READ_PATTERN.test(text) && !PROPS_NAME_PATTERN.test(frontmatter)) {
    problems.push(
      `${filePath} reads Astro.props without a type named Props, the only name that Astro checks`,
    );
  }
  if (PROPS_CAST_PATTERN.test(text)) {
    problems.push(`${filePath} casts Astro.props, name its type Props and drop the as`);
  }
  return problems;
}

function propTypeProblems(filePath: string, props: string): ReadonlyArray<string> {
  const problems: string[] = [];
  if (CLASS_PROP_PATTERN.test(props)) {
    problems.push(`${filePath} accepts a class prop, take a prop that names the choice instead`);
  }
  const booleanPropCount = [...props.matchAll(BOOLEAN_PROP_PATTERN)].length;
  if (booleanPropCount > MAXIMUM_BOOLEAN_PROP_COUNT) {
    problems.push(
      `${filePath} takes ${String(booleanPropCount)} boolean props, pick the look with an enum and keep at most one boolean for a state`,
    );
  }
  return problems;
}

type ComponentParts = { frontmatter: string; frontmatterBlock: string; props: string };
