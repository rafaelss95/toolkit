import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const HIDDEN_STYLE =
  '*, ::before, ::after { transition: none !important; visibility: hidden !important; }';
const STILL_STYLE = '*, ::before, ::after { transition: none !important; }';

export async function paintAgain(page: Page): Promise<void> {
  await page.evaluate(hideForOnePaint, { hiddenStyle: HIDDEN_STYLE, stillStyle: STILL_STYLE });
  await settle(page);
}

function hideForOnePaint({ hiddenStyle, stillStyle }: PaintStyles): void {
  const sheet = new CSSStyleSheet();
  const pageSheets = [...document.adoptedStyleSheets];
  document.adoptedStyleSheets = [...pageSheets, sheet];
  for (const style of [hiddenStyle, stillStyle]) {
    sheet.replaceSync(style);
    document.body.getBoundingClientRect();
  }
  document.adoptedStyleSheets = pageSheets;
}

type PaintStyles = { hiddenStyle: string; stillStyle: string };
