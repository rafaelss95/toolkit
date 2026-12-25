import { expect, test } from 'vitest';
import { inlineScriptProblems } from '#source/checks/inline-script-rules';

test('an inline script that keeps its line breaks is found', () => {
  const markup = [
    '<script type="module">\nconst fruit = "grapes";\nconsole.log(fruit);\n</script>',
    '<SCRIPT>\n// the season\nstart()</SCRIPT>',
    '<script>start(\n  `ripe`)</script>',
  ].join('\n');
  expect(inlineScriptProblems('dist/index.html', markup)).toStrictEqual([
    'dist/index.html has an inline script that the build did not compact, "const fruit = "grapes";"',
    'dist/index.html has an inline script that the build did not compact, "// the season"',
    'dist/index.html has an inline script that the build did not compact, "start("',
  ]);
});

test('a compact script, data, and a script file are left alone', () => {
  const markup = [
    '<script>\n(()=>{const e=1;console.log(e)})()\n</script>',
    '<script>const e=`one\ntwo`;console.log(e,`four\n`)</script>',
    `<script>const e=\`one\n\${name}\nthree\`;console.log(e)</script>`,
    '<script type="application/ld+json">{\n  "name": "Grapes"\n}</script>',
    '<script src="/menu.js">\n\n</script>',
    '<script></script>',
  ].join('\n');
  expect(inlineScriptProblems('dist/index.html', markup)).toStrictEqual([]);
});
