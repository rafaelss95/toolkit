import { expect, test } from 'vitest';
import { disabledControlProblems } from '#source/pages/disabled-controls';
import { fixturePage } from '#tests/pages/fixture-page';

test('a disabled control shows that it takes no press', async () => {
  const page = await fixturePage(
    '.right { cursor: not-allowed; } .gone { display: none; }',
    '<main><button disabled>Send</button><a aria-disabled="true" aria-label="Next" href="/next/">Go</a><button class="right" disabled>Save</button><button class="gone" disabled>Gone</button><button>Open</button></main>',
  );
  await expect(disabledControlProblems(page)).resolves.toStrictEqual([
    '<button> "Send" is disabled, give it cursor: not-allowed',
    '<a> "Next" is disabled, give it cursor: not-allowed',
  ]);
});
