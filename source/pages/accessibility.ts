import type { Page } from '@playwright/test';
import type { AxeResults, NodeResult, Result, RunOptions } from 'axe-core';
import axe from 'axe-core';
import { contrastProblem } from '#source/pages/contrast';
import { visitEveryScreen, visitEveryScreenOfDialog } from '#source/pages/page-scroll';

const CONTRAST_RULE = 'color-contrast';
const accessibilityTags = ['wcag21a', 'wcag21aa', 'wcag22aa', 'wcag2a', 'wcag2aa'] as const;
const coveredTextReasons = new Set<string>([
  'elmPartiallyObscured',
  'elmPartiallyObscuring',
  'outsideViewport',
]);

export function accessibilityProblems(page: Page): Promise<ReadonlyArray<string>> {
  return problemsInside(page, null);
}

export function dialogAccessibilityProblems(
  page: Page,
  dialog: string,
): Promise<ReadonlyArray<string>> {
  return problemsInside(page, dialog);
}

async function problemsInside(page: Page, dialog: string | null): Promise<ReadonlyArray<string>> {
  await page.evaluate(axe.source);
  if (dialog != null) {
    await page.evaluate(openBoxesAround, dialog);
  }
  const problems = new Set<string>();
  const unreadSelectors = new Set<string>();
  const measureContrast = async (): Promise<void> => {
    const { incomplete, violations } = await runAxe(page, dialog, {
      runOnly: { type: 'rule', values: [CONTRAST_RULE] },
    });
    for (const problem of violationTexts(violations)) {
      problems.add(problem);
    }
    for (const node of incomplete.flatMap(({ nodes }) => nodes)) {
      const selector = unreadSelector(node);
      if (selector != null) {
        unreadSelectors.add(selector);
      }
    }
  };
  await (dialog == null
    ? visitEveryScreen(page, measureContrast)
    : visitEveryScreenOfDialog(page, dialog, measureContrast));
  const { violations } = await runAxe(page, dialog, {
    rules: { [CONTRAST_RULE]: { enabled: false } },
    runOnly: { type: 'tag', values: [...accessibilityTags] },
  });
  for (const problem of violationTexts(violations)) {
    problems.add(problem);
  }
  for (const selector of unreadSelectors) {
    const problem = await contrastProblem(page, selector);
    if (problem != null) {
      problems.add(problem);
    }
  }
  return [...problems];
}

function openBoxesAround(dialog: string): void {
  let layer = document.querySelector<HTMLElement>(dialog);
  while (
    layer != null &&
    !layer.matches(':modal') &&
    getComputedStyle(layer).position !== 'fixed'
  ) {
    layer = layer.parentElement;
  }
  let box = layer?.parentElement;
  while (box != null) {
    if (getComputedStyle(box).overflow === 'hidden') {
      box.style.setProperty('overflow', 'visible', 'important');
    }
    box = box.parentElement;
  }
}

function runAxe(page: Page, dialog: string | null, options: RunOptions): Promise<AxeResults> {
  const context = dialog == null ? 'document' : JSON.stringify(dialog);
  return page.evaluate<AxeResults>(`axe.run(${context}, ${JSON.stringify(options)})`);
}

function unreadSelector({ any, target }: NodeResult): string | null {
  const [selector, ...innerSelectors] = target;
  const isCovered = any.some(({ data }) => coveredTextReasons.has(messageKey(data)));
  return isCovered || innerSelectors.length > 0 || typeof selector !== 'string' ? null : selector;
}

function messageKey(data: unknown): string {
  return typeof data === 'object' && data != null && 'messageKey' in data
    ? String(data.messageKey)
    : '';
}

function violationTexts(violations: ReadonlyArray<Result>): ReadonlyArray<string> {
  return violations.flatMap(({ help, id, nodes }) =>
    nodes.map(({ all, any, none, target }) => {
      const [check] = [all, any, none].flat();
      return `${target.join(' ')} fails ${id}: ${check?.message ?? help}`;
    }),
  );
}
