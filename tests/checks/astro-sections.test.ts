import { expect, test } from 'vitest';
import { frontmatterSection, scriptSections, templateText } from '#source/checks/astro-sections';

test('astro sections split frontmatter, scripts, and template', () => {
  const text =
    "---\nconst title = copy.text.title;\n---\n<h1>{title}</h1>\n<script lang='tsx'>\nrun();\n</script>\n";
  expect(frontmatterSection(text)?.text).toBe('\nconst title = copy.text.title;');
  expect(scriptSections(text).map((section) => section.text)).toStrictEqual(['\nrun();\n']);
  expect(templateText(text)).toBe("<h1>{title}</h1>\n<script lang='tsx'>\nrun();\n</script>\n");
  expect(templateText('<p>{text}</p>\n')).toBe('<p>{text}</p>\n');
  expect(templateText('---\nconst open = 1;\n')).toBeNull();
  expect(frontmatterSection('<p></p>')).toBeNull();
});
