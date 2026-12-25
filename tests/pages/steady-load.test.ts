import { expect, test } from 'vitest';
import { PageScreen } from '#source/pages/page-browser';
import { steadyLoadProblems } from '#source/pages/steady-load';
import { emptyPage, fixtureDocument } from '#tests/pages/fixture-page';
import { fixtureSite } from '#tests/pages/fixture-site';

const WORD_COUNT = 400;
const STYLE =
  '.bar { background: red; bottom: 0; height: 60px; left: 0; position: fixed; right: 0; } .note { height: 300px; }';

async function loadProblems(body: string): Promise<ReadonlyArray<string>> {
  const address = await fixtureSite({
    '/': { body: fixtureDocument(STYLE, body), type: 'text/html' },
    '/fruits.json': { body: '"Pears"', type: 'application/json' },
  });
  const page = await emptyPage({ hasReducedMotion: false, screen: PageScreen.PHONE });
  await page.route('**/silent.json', () => null);
  return steadyLoadProblems(page, address);
}

function afterFrames(action: string): string {
  return `<script>let frameCount = 0; const step = () => { frameCount += 1; if (frameCount === 4) { ${action} } else { requestAnimationFrame(step); } }; requestAnimationFrame(step);</script>`;
}

test('a page that keeps its place and its fixed parts passes', async () => {
  const body = '<main><p>Grapes</p></main><div class="bar">Buy</div>';
  await expect(loadProblems(body)).resolves.toStrictEqual([]);
  const late = `<main><p>Grapes</p></main><div class="bar" hidden>Buy</div>${afterFrames("document.querySelector('.bar').hidden = false;")}`;
  await expect(loadProblems(late)).resolves.toStrictEqual([]);
});

test('a fixed part that shows and leaves by itself is found', async () => {
  const body = `<main><p>Grapes</p></main><div class="bar">Buy</div>${afterFrames("document.querySelector('.bar').remove();")}`;
  await expect(loadProblems(body)).resolves.toStrictEqual([
    'shows bar while it loads and then takes it away, decide from the place where things end',
  ]);
});

test('a page that jumps is found with what moved', async () => {
  const body = `<main><p class="price">Grapes</p><p>${'Pears '.repeat(WORD_COUNT)}</p></main>${afterFrames("const note = document.createElement('div'); note.className = 'note'; document.body.prepend(note);")}`;
  const [problem = ''] = await loadProblems(body);
  expect(problem).toMatch(
    /^jumps while it loads, by 0\.\d\d of the screen, and moves body, keep the room of what comes late$/u,
  );
});

test('a skeleton with another shape than the records is found, since the records come late', async () => {
  const [problem = ''] = await loadProblems(skeletonPage('line'));
  expect(problem).toMatch(/^jumps while it loads, by 0\.\d\d of the screen, and moves p, /u);
  await expect(loadProblems(skeletonPage('note'))).resolves.toStrictEqual([]);
  const silent = skeletonPage('line')
    .replace(' aria-busy="true"', '')
    .replace('[aria-busy]', '.line');
  await expect(loadProblems(silent)).resolves.toStrictEqual([
    expect.stringMatching(/^jumps while it loads, by 0\.\d\d of the screen, and moves p, /u),
  ]);
});

test('a page that never stops asking and one without an answer end the wait', async () => {
  const polling = `<main><p>Grapes</p></main><script>const ask = () => { fetch('/fruits.json').then(ask); }; ask();</script>`;
  await expect(loadProblems(polling)).resolves.toStrictEqual([]);
  const silent = "<main><p>Grapes</p></main><script>fetch('/silent.json');</script>";
  await expect(loadProblems(silent)).resolves.toStrictEqual([]);
});

function skeletonPage(className: string): string {
  return `<main><p aria-busy="true" class="${className}">Loading</p><p>${'Plums '.repeat(WORD_COUNT)}</p></main><script>fetch('/fruits.json').then((answer) => answer.json()).then((name) => { const record = document.createElement('p'); record.className = 'note'; record.textContent = name; document.querySelector('[aria-busy]').replaceWith(record); });</script>`;
}
