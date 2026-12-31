import { expect, test } from 'vitest';
import { startRepository } from '#tests/git-repository';
import { writeTree } from '#tests/temporary-files';
import { runToolkit } from '#tests/toolkit-command';

function builtAssets(files: Readonly<Record<string, string>>): string {
  const root = writeTree({
    '.gitignore': 'dist\n',
    'src/assets/grapes.webp': '',
    'src/assets/pears.webp': '',
    ...files,
  });
  startRepository(root);
  const { status, stdout } = runToolkit(root, ['built-assets']);
  return `${String(status)} ${stdout}`.trim();
}

test('the build is read although Git ignores its folder', () => {
  const styleText = '.card { background: url("/_astro/pears.Bx1_2.webp"); }';
  expect(
    builtAssets({
      'dist/_astro/index.css': styleText,
      'dist/index.html': '<img src="/_astro/grapes.Ab12.webp"><script>start()</script>',
    }),
  ).toBe('0');
  expect(
    builtAssets({
      'dist/_astro/index.css': styleText,
      'dist/out/index.html': '<script>\nprepare();\nstart();\n</script>',
    }),
  ).toBe(
    [
      '1 dist/out/index.html has an inline script that the build did not compact, "prepare();"',
      'src/assets/grapes.webp is imported but no built page shows it',
    ].join('\n'),
  );
});

test('the build keeps the limits of the project and holds no encrypted file', () => {
  const configuration = {
    builtSizeLimits: [{ files: ['assets/main-*.css'], kilobytes: 1, name: 'The style' }],
    isHiddenFromSearch: true,
  };
  expect(
    builtAssets({
      'dist/_astro/index.css': '/_astro/grapes.Ab12.webp /_astro/pears.Bx1_2.webp',
      'dist/_headers': '/*\n  X-Robots-Tag: noindex, nofollow\n',
      'dist/index.html': '<p>Grapes</p>',
      'dist/letter.pdf': '\0GITCRYPT\0grapes',
      'dist/robots.txt': 'User-agent: *\nDisallow: /\n',
      'toolkit.config.json': JSON.stringify(configuration),
    }),
  ).toBe(
    [
      '1 The style is not in the build, so its size has no limit',
      'index.html has no <meta content="noindex, nofollow" name="robots">, so search engines could list it',
      'letter.pdf is still encrypted in the build, run toolkit open before the build',
    ].join('\n'),
  );
});

test('the site can sit in the client folder of the build', () => {
  const configuration = {
    builtSizeLimits: [{ kilobytes: 1, name: 'The first screen', page: 'index.html' }],
    isHiddenFromSearch: true,
  };
  expect(
    builtAssets({
      'dist/client/_headers': '/*\n  X-Robots-Tag: noindex, nofollow\n',
      'dist/client/app.js': '/_astro/grapes.Ab12.webp /_astro/pears.Bx1_2.webp',
      'dist/client/index.html':
        '<meta content="noindex, nofollow" name="robots"><script src="/app.js"></script>',
      'dist/client/robots.txt': 'User-agent: *\nDisallow: /\n',
      'dist/server/letter.pdf': '\0GITCRYPT\0grapes',
      'toolkit.config.json': JSON.stringify(configuration),
    }),
  ).toBe('1 server/letter.pdf is still encrypted in the build, run toolkit open before the build');
});

test('a page of the site can be named client', () => {
  const configuration = {
    builtSizeLimits: [{ files: ['client/app.js'], kilobytes: 1, name: 'The client script' }],
  };
  expect(
    builtAssets({
      'dist/client/app.js': '/_astro/grapes.Ab12.webp /_astro/pears.Bx1_2.webp',
      'dist/client/index.html': '<p>Grapes</p>',
      'dist/guest/index.html': '<p>Pears</p>',
      'toolkit.config.json': JSON.stringify(configuration),
    }),
  ).toBe('0');
});

test('a client folder without a page is still the site', () => {
  const configuration = {
    builtSizeLimits: [{ files: ['app.js'], kilobytes: 1, name: 'The script' }],
  };
  expect(
    builtAssets({
      'dist/client/app.js': '/_astro/grapes.Ab12.webp /_astro/pears.Bx1_2.webp',
      'dist/server/index.js': '',
      'toolkit.config.json': JSON.stringify(configuration),
    }),
  ).toBe('0');
});

test('a file named client is not the site', () => {
  expect(
    builtAssets({
      'dist/app.js': '/_astro/grapes.Ab12.webp /_astro/pears.Bx1_2.webp',
      'dist/client': '',
    }),
  ).toBe('0');
});

test('the command asks for the build first', () => {
  expect(builtAssets({})).toBe('1 run npm run build before checking the built images');
});
