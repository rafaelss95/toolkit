import type { Page } from '@playwright/test';
import { errors } from '@playwright/test';
import type { ControlPoint } from '#source/pages/control-points';
import { controlLabel, controlPoints } from '#source/pages/control-points';
import { settle } from '#source/pages/page-scroll';

const LINK_SELECTOR = '[data-toolkit-link]';
const stillness = { maximumFrameCount: 120, neededFrameCount: 12 } as const;
const TOLERANCE_IN_PIXELS = 24;
const visits = [
  { hasHash: true, hasReturnLink: true, heightShare: 1 },
  { hasHash: false, hasReturnLink: true, heightShare: 0.5 },
  { hasHash: false, hasReturnLink: false, heightShare: 0 },
] as const;

export async function returnPlaceProblems(page: Page): Promise<ReadonlyArray<string>> {
  await settle(page);
  const links = await page.evaluate(siteLinks);
  if (links.length === 0) {
    return [];
  }
  const address = page.url();
  const hash = (await page.evaluate(sectionHash)) ?? '';
  const problems: (string | null)[] = [];
  const seen = new Set<string>();
  for (const { hasHash, hasReturnLink, heightShare } of visits) {
    const start = hasHash ? new URL(hash, address).href : address;
    await open(page, start);
    const currentLinks = await page.evaluate(siteLinks);
    const link = linkAtHeight(currentLinks, heightShare);
    const place = `${start} ${String(link == null ? -1 : currentLinks.indexOf(link))}`;
    if (link == null || seen.has(place)) {
      continue;
    }
    seen.add(place);
    problems.push(...(await visitProblems(page, link, hasReturnLink)));
  }
  return problems.filter((problem) => problem != null);
}

async function visitProblems(
  page: Page,
  link: PlacedLink,
  hasReturnLink: boolean,
): Promise<ReadonlyArray<string | null>> {
  const visit = await startVisit(page, link);
  return visit == null
    ? []
    : [
        visit.startProblem,
        await browserProblem(page, visit),
        hasReturnLink ? await linkProblem(page, visit) : null,
      ];
}

async function startVisit(page: Page, link: PlacedLink): Promise<Visit | null> {
  if ((await page.evaluate(stillLink, { link, stillness })) == null) {
    return null;
  }
  const name = await controlLabel(page.locator(LINK_SELECTOR));
  const start = page.url();
  const { hash } = new URL(start);
  const place = await follow(page);
  return place == null
    ? null
    : {
        advice: `bring back the place of the page that was left${hash.length > 0 ? `, also with ${hash} in the address` : ''}`,
        link: { address: link.address, ...place },
        name,
        start,
        startProblem: (await page.evaluate(isPastTitle))
          ? `a click on ${name} opens ${new URL(page.url()).pathname} past its title, start the new page at the top`
          : null,
      };
}

async function browserProblem(page: Page, { advice, link, name }: Visit): Promise<string | null> {
  if (!(await page.evaluate(isSameDocument))) {
    return null;
  }
  const hasReturned = await leave(page, async () => {
    await page.goBack({ waitUntil: 'commit' });
  });
  if (!hasReturned) {
    return null;
  }
  const distance = await page.evaluate(stillLink, { link, stillness });
  if (distance == null) {
    return `going back after a click on ${name} shows a page without it, ${advice}`;
  }
  return distance <= TOLERANCE_IN_PIXELS
    ? null
    : `going back after a click on ${name} leaves it ${String(distance)} pixels from where it was, ${advice}`;
}

async function linkProblem(
  page: Page,
  { advice, link, name, start }: Visit,
): Promise<string | null> {
  if (page.url() === start) {
    await follow(page);
  }
  if (!(await page.evaluate(markReturnLink, start))) {
    return null;
  }
  const returnName = await controlLabel(page.locator(LINK_SELECTOR));
  if ((await follow(page)) == null) {
    return null;
  }
  const distance = await page.evaluate(stillLink, { link, stillness });
  const isShown = distance != null && (await page.locator(LINK_SELECTOR).evaluate(isOnScreen));
  return isShown
    ? null
    : `${returnName} of ${new URL(link.address).pathname} leads back to a screen without ${name}, which was clicked to get there, ${advice}`;
}

async function follow(page: Page): Promise<LinkPlace | null> {
  const link = page.locator(LINK_SELECTOR);
  if ((await link.count()) === 0) {
    return null;
  }
  await controlPoints(link);
  await settle(page);
  const spot = await link.evaluate(reachedSpot, await controlPoints(link));
  if (spot == null) {
    return null;
  }
  const { leftInPixels, place, topInPixels } = spot;
  return (await leave(page, () => page.mouse.click(leftInPixels, topInPixels))) ? place : null;
}

async function leave(page: Page, move: () => Promise<void>): Promise<boolean> {
  await page.evaluate(markPage);
  await move();
  try {
    await page.waitForFunction(hasNewPage, null, { timeout: 5000 });
  } catch (error) {
    if (error instanceof errors.TimeoutError) {
      return false;
    }
    throw error;
  }
  await settle(page);
  return true;
}

function linkAtHeight(links: ReadonlyArray<PlacedLink>, heightShare: number): PlacedLink | null {
  const tops = links.map(({ top }) => top);
  const highest = Math.min(...tops);
  const height = highest + (Math.max(...tops) - highest) * heightShare;
  const [nearest] = links.toSorted(
    (one, other) => Math.abs(one.top - height) - Math.abs(other.top - height),
  );
  return nearest ?? null;
}

async function open(page: Page, address: string): Promise<void> {
  if (page.url() === address) {
    return;
  }
  await page.goto('about:blank');
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
}

function hasNewPage(): boolean {
  return (
    document.readyState === 'complete' && document.querySelector('[data-toolkit-left]') == null
  );
}

function isOnScreen(link: Element): boolean {
  const sideCount = 2;
  const { height, left, top, width } = link.getBoundingClientRect();
  const middle = new DOMPoint(left + width / sideCount, top + height / sideCount);
  const isInWidth = middle.x >= 0 && middle.x < globalThis.innerWidth;
  return isInWidth && middle.y >= 0 && middle.y < globalThis.innerHeight;
}

function isPastTitle(): boolean {
  const title = document.querySelector('h1');
  return (
    location.hash.length === 0 &&
    title?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) === true &&
    title.getBoundingClientRect().bottom <= 0
  );
}

function isSameDocument(): boolean {
  return 'toolkitVisit' in globalThis;
}

function markPage(): void {
  const page = document.querySelector<HTMLElement>('main > *') ?? document.body;
  page.dataset.toolkitLeft = '';
  Object.assign(globalThis, { toolkitVisit: true });
}

function markReturnLink(start: string): boolean {
  const { origin, pathname } = new URL(start);
  const isBelow =
    location.pathname !== pathname &&
    location.pathname.startsWith(`${pathname.replace(/\/$/u, '')}/`);
  const title = document.querySelector('main h1');
  const isWayBack = (link: HTMLAnchorElement): boolean =>
    link.hash.length === 0 ||
    (title != null &&
      (link.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0);
  const link = [...document.querySelectorAll<HTMLAnchorElement>('main a[href]')].find(
    (candidate) =>
      `${candidate.origin}${candidate.pathname}` === `${origin}${pathname}` &&
      isWayBack(candidate) &&
      candidate.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  );
  if (!isBelow || link == null) {
    return false;
  }
  link.dataset.toolkitLink = '';
  return true;
}

function reachedSpot(link: Element, points: ReadonlyArray<ControlPoint>): LinkSpot | null {
  const { left, top } = link.getBoundingClientRect();
  for (const { leftInPixels, topInPixels } of points) {
    const hit = document.elementFromPoint(leftInPixels, topInPixels);
    if (hit != null && link.contains(hit)) {
      return { leftInPixels, place: { left, top }, topInPixels };
    }
  }
  return null;
}

function sectionHash(): string | null {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href*="#"]')) {
    const section = document.querySelector(`[id="${CSS.escape(link.hash.slice(1))}"]`);
    if (link.pathname === location.pathname && section?.closest('main > *') != null) {
      return link.hash;
    }
  }
  return null;
}

function siteLinks(): ReadonlyArray<PlacedLink> {
  const links: PlacedLink[] = [];
  for (const link of document.querySelectorAll<HTMLAnchorElement>('main a[href]')) {
    const { left, right, top } = link.getBoundingClientRect();
    const isPage =
      link.origin === location.origin &&
      link.pathname !== location.pathname &&
      !/\.(?!html?$)\w+$/u.test(link.pathname);
    if (
      !isPage ||
      left < 0 ||
      right > globalThis.innerWidth ||
      link.matches('[download], [target]:not([target="_self"])')
    ) {
      continue;
    }
    if (link.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      links.push({ address: link.href, left, top });
    }
  }
  return links;
}

async function stillLink({ link: place, stillness: limits }: LinkSearch): Promise<number | null> {
  let distance: number | null = null;
  let nearest: HTMLAnchorElement | null = null;
  let stillFrameCount = 0;
  const distanceOf = (link: Element): number => {
    const { left, top } = link.getBoundingClientRect();
    return Math.round(Math.max(Math.abs(left - place.left), Math.abs(top - place.top)));
  };
  for (
    let frameCount = 0;
    frameCount < limits.maximumFrameCount && stillFrameCount < limits.neededFrameCount;
    frameCount += 1
  ) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
    const links = [...document.querySelectorAll<HTMLAnchorElement>('main a[href]')]
      .filter((link) => link.href === place.address && link.checkVisibility())
      .toSorted((one, other) => distanceOf(one) - distanceOf(other));
    [nearest = null] = links;
    const nextDistance = nearest == null ? null : distanceOf(nearest);
    stillFrameCount = nextDistance === distance ? stillFrameCount + 1 : 0;
    distance = nextDistance;
  }
  document
    .querySelector<HTMLElement>('[data-toolkit-link]')
    ?.toggleAttribute('data-toolkit-link', false);
  nearest?.toggleAttribute('data-toolkit-link', true);
  return distance;
}

type LinkPlace = { left: number; top: number };

type LinkSearch = { link: PlacedLink; stillness: Stillness };

type LinkSpot = ControlPoint & SpotPlace;

type LinkTarget = { address: string };

type PlacedLink = LinkPlace & LinkTarget;

type SpotPlace = { place: LinkPlace };

type Stillness = { maximumFrameCount: number; neededFrameCount: number };

type Visit = {
  advice: string;
  link: PlacedLink;
  name: string;
  start: string;
  startProblem: string | null;
};
