import type { Page } from '@playwright/test';

/**
 * Measuring for the responsive standard (docs/DESIGN.md section 4, spec 006). Every check reads positions and styles
 * from the page, never the scroll width: `html` and `body` clip sideways overflow, so the scroll width hides it.
 * Each check returns short sentences about what is wrong; an empty list means the page meets the standard.
 */

/** Helpers every check shares, installed into the page once per page load. */
interface Helpers {
  describe: (el: Element) => string;
  visible: (el: Element) => boolean;
  inOwnScroller: (el: Element) => boolean;
  ours: (el: Element) => boolean;
}
type WithHelpers = { __rs: Helpers };

function installHelpers(): void {
  const helpers: Helpers = {
    describe: (el) => {
      const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
      const rect = el.getBoundingClientRect();
      return `<${el.tagName.toLowerCase()}> "${text}" ${Math.round(rect.width)}x${Math.round(rect.height)}`;
    },
    visible: (el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return (
        rect.width > 2 &&
        rect.height > 2 &&
        style.visibility === 'visible' &&
        style.display !== 'none'
      );
    },
    // A data table may scroll sideways inside its own frame; nothing else may.
    inOwnScroller: (el) => {
      for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
        const overflow = getComputedStyle(node).overflowX;
        if (overflow === 'auto' || overflow === 'scroll') return true;
      }
      return false;
    },
    // The Next.js development badge is not part of the shop.
    ours: (el) => !el.closest('nextjs-portal'),
  };
  (window as unknown as WithHelpers).__rs = helpers;
}

/** Anything drawn outside the left or right edge of the window. */
const outsideTheEdge = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const rs = (window as unknown as WithHelpers).__rs;
    const width = document.documentElement.clientWidth;
    return [...document.body.querySelectorAll('*')]
      .filter((el) => rs.ours(el) && rs.visible(el) && !rs.inOwnScroller(el))
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.right > width + 1 || rect.left < -1;
      })
      .slice(0, 4)
      .map((el) => `sticks out past the edge: ${rs.describe(el)}`);
  });

const TARGETS =
  'a[href], button, select, textarea, input:not([type=hidden]), summary, [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch]';

/** Things a finger or a pointer has to hit, smaller than `min` CSS pixels in either direction. */
const smallTargets = (page: Page, min: number): Promise<string[]> =>
  page.evaluate(
    ({ selector, floor }) => {
      const rs = (window as unknown as WithHelpers).__rs;
      // A hidden checkbox or radio is tapped through its label, so the label is the target (the whole row).
      const targetOf = (el: Element): Element | null =>
        el instanceof HTMLInputElement && (rs.visible(el) === false || el.closest('label'))
          ? el.closest('label')
          : el;
      // A link inside a sentence is exempt (WCAG 2.5.8): there is text beside it in the same paragraph.
      const insideSentence = (el: Element): boolean =>
        el.tagName === 'A' &&
        getComputedStyle(el).display === 'inline' &&
        [...(el.parentElement?.childNodes ?? [])].some(
          (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '',
        );
      const found = new Set<Element>();
      for (const el of document.body.querySelectorAll(selector)) {
        const target = targetOf(el);
        if (target && rs.ours(target) && rs.visible(target) && !insideSentence(target))
          found.add(target);
      }
      return [...found]
        .filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width < floor - 0.5 || rect.height < floor - 0.5;
        })
        .slice(0, 6)
        .map((el) => `target under ${floor}px: ${rs.describe(el)}`);
    },
    { selector: TARGETS, floor: min },
  );

/** Text fields under 16px, which make iPhone Safari zoom the page when one is tapped. */
const smallFields = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const rs = (window as unknown as WithHelpers).__rs;
    return [
      ...document.querySelectorAll(
        'input:not([type=checkbox]):not([type=radio]), select, textarea',
      ),
    ]
      .filter(
        (el) => rs.ours(el) && rs.visible(el) && parseFloat(getComputedStyle(el).fontSize) < 16,
      )
      .slice(0, 4)
      .map((el) => `field text under 16px: ${rs.describe(el)}`);
  });

/**
 * Pinned things (fixed to the window, or stuck to its bottom edge) may cover at most a quarter of the height, and
 * on a screen under 600px tall they must sit in the page instead.
 */
const pinnedThings = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const rs = (window as unknown as WithHelpers).__rs;
    const height = window.innerHeight;
    const pinned = [...document.body.querySelectorAll('*')].filter((el) => {
      if (!rs.ours(el) || !rs.visible(el)) return false;
      const style = getComputedStyle(el);
      if (style.position === 'fixed') return true;
      return (
        style.position === 'sticky' &&
        style.bottom !== 'auto' &&
        el.getBoundingClientRect().bottom >= height - 1
      );
    });
    const covered = pinned.reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
    const problems: string[] = [];
    if (covered > height * 0.25) {
      problems.push(
        `pinned things cover ${Math.round((covered / height) * 100)}% of the height: ${pinned.map(rs.describe).join(' + ')}`,
      );
    }
    if (height < 600 && pinned.length > 0) {
      problems.push(
        `screen is ${height}px tall and these float over the page: ${pinned.map(rs.describe).join(' + ')}`,
      );
    }
    return problems;
  });

/** Boxes that hide their overflow while their text does not fit, which is clipped text. */
const clippedText = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const rs = (window as unknown as WithHelpers).__rs;
    return [...document.body.querySelectorAll('*')]
      .filter((el) => {
        if (!rs.ours(el) || !rs.visible(el) || !(el.textContent ?? '').trim()) return false;
        const style = getComputedStyle(el);
        const hides = ['hidden', 'clip'].includes(style.overflowY);
        const clamped = style.getPropertyValue('-webkit-line-clamp') !== 'none';
        return hides && !clamped && el.scrollHeight > el.clientHeight + 2;
      })
      .slice(0, 4)
      .map((el) => `text is cut off: ${rs.describe(el)}`);
  });

/** Pictures with no width and height (the page would jump as they load) or far larger than they are shown. */
const pictures = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const rs = (window as unknown as WithHelpers).__rs;
    const problems: string[] = [];
    for (const img of document.querySelectorAll('img')) {
      if (!rs.ours(img) || !rs.visible(img)) continue;
      const shown = img.getBoundingClientRect().width * window.devicePixelRatio;
      if (!img.getAttribute('width') || !img.getAttribute('height'))
        problems.push(`picture has no width and height: ${img.currentSrc.slice(-40)}`);
      else if (img.naturalWidth > shown * 2.5)
        problems.push(
          `picture ${img.naturalWidth}px wide is shown at ${Math.round(shown)}px: ${img.currentSrc.slice(-40)}`,
        );
    }
    return problems.slice(0, 4);
  });

/**
 * On a wide screen the content stops at 1200px and sits in the middle. Backgrounds and bands may run edge to edge,
 * so only text, controls and pictures are measured.
 */
const widestContent = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const rs = (window as unknown as WithHelpers).__rs;
    if (document.documentElement.clientWidth <= 1280) return [];
    const content =
      'p, li, h1, h2, h3, h4, a, button, input, select, textarea, img, table, label, figure';
    return [...document.querySelectorAll(`main :is(${content})`)]
      .filter((el) => rs.ours(el) && rs.visible(el) && el.getBoundingClientRect().width > 1201)
      .slice(0, 3)
      .map((el) => `content wider than 1200px: ${rs.describe(el)}`);
  });

/** Paragraphs set in lines longer than about 75 characters, which are hard to read. */
const longLines = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const rs = (window as unknown as WithHelpers).__rs;
    const canvas = document.createElement('canvas').getContext('2d')!;
    const sample = 'the quick brown fox jumps over a lazy dog 0123456789 ';
    return (
      [...document.querySelectorAll('main p, main li')]
        .filter((el) => rs.ours(el) && rs.visible(el) && (el.textContent ?? '').length > 150)
        // A list item that holds blocks (a card) is a layout box, not a line of text.
        .filter((el) => [...el.children].every((c) => getComputedStyle(c).display === 'inline'))
        .filter((el) => {
          const style = getComputedStyle(el);
          canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const average = canvas.measureText(sample).width / sample.length;
          return el.getBoundingClientRect().width / average > 75;
        })
        .slice(0, 3)
        .map((el) => `line longer than 75 characters: ${rs.describe(el)}`)
    );
  });

/** Runs every check on the page as it is now. `width` is the window width, which sets the touch-target size. */
export async function problemsOn(page: Page, width: number): Promise<string[]> {
  await page.evaluate(installHelpers);
  const floor = width < 1024 ? 44 : 24;
  const found = await Promise.all([
    outsideTheEdge(page),
    smallTargets(page, floor),
    smallFields(page),
    pinnedThings(page),
    clippedText(page),
    pictures(page),
    widestContent(page),
    longLines(page),
  ]);
  return found.flat();
}
