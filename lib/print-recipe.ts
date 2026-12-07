import type { Ingredient } from './types';
import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './native';

interface PrinterPlugin {
  /**
   * No baseUrl. The offscreen print view has no handler for the capacitor://
   * scheme, so passing window.location.href as a base meant loadHTMLString
   * never committed, didFinish never fired, and the job hung holding the
   * plugin's only slot — after which every later print was refused with
   * "A print is already in progress". Styles are inlined and illustrations are
   * absolute URLs, so nothing needs resolving against an origin.
   */
  printHTML(options: { html: string; title: string }): Promise<{ completed: boolean }>;
}

/**
 * The native print bridge.
 *
 * registerPlugin, not window.Capacitor.Plugins.Printer. The Plugins object is a
 * legacy accessor that is not populated for a custom native plugin in
 * Capacitor 8, so reaching for it returned undefined, printing fell through to
 * window.print(), and window.print() does not exist in WKWebView. Two silent
 * failures in a row: the button did nothing and said nothing.
 *
 * Registering on the web is harmless — the proxy only throws if it is called,
 * and every caller checks isNativeApp() first.
 */
const Printer = registerPlugin<PrinterPlugin>('Printer');

/**
 * A print failure must be visible.
 *
 * Printing had been silently dead in the app for weeks because every failure
 * path returned quietly. Nothing here uses alert(): a modal dialog freezes the
 * WKWebView and takes the whole app with it.
 */
function printFailed(detail: string) {
  if (typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.textContent = `Couldn't open the print sheet — ${detail}`;
  Object.assign(el.style, {
    position: 'fixed', left: '16px', right: '16px', bottom: '24px',
    zIndex: '2147483647', background: '#5A2E2A', color: '#fff',
    padding: '12px 16px', borderRadius: '10px', fontSize: '13px',
    textAlign: 'center', boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
  });
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

/**
 * Printing a recipe, in one place.
 *
 * Lived inside MealModal, so every other screen showing a recipe either had no
 * print button or would have needed its own copy of this stylesheet. Two copies
 * drift: the first time someone adjusts the ingredient spacing, half the app's
 * printouts change and the other half do not.
 *
 * printWindow is exported separately because MealModal composes richer HTML —
 * side dishes, and translated ingredients when a household reads in another
 * language. It shares the window and the stylesheet without being forced
 * through a simpler printRecipe() that would quietly drop both.
 */
/**
 * Print arbitrary HTML — used where a page composes its own layout, like the
 * grocery list with its aisle icons.
 */
export function printHtml(title: string, html: string) {
  printWindow(title, html);
}

/** The composed print document, shared by both the native and web paths. */
function printDocument(title: string, html: string) {
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title><style>
    body{font-family:Georgia,serif;max-width:680px;margin:48px auto;color:#2F3A32;line-height:1.6}
    h1{font-size:26px;margin-bottom:6px}
    .meta{font-size:13px;color:#7A847B;margin-bottom:28px}
    h2{font-size:11px;text-transform:uppercase;letter-spacing:.2em;color:#556257;margin:28px 0 12px;border-bottom:1px solid #E7E0D6;padding-bottom:6px}
    .ing{display:flex;gap:14px;padding:5px 0;border-bottom:1px dotted #D4B896;font-size:14px}
    .amt{color:#556257;font-weight:700;min-width:80px;flex-shrink:0}
    .step{display:flex;gap:12px;margin-bottom:10px;font-size:14px}
    .num{color:#556257;font-weight:700;min-width:22px;flex-shrink:0}
    .tip{display:flex;gap:10px;padding:10px 14px;background:#EEF2EE;border-radius:8px;margin-bottom:8px;font-size:14px}
    .check{color:#556257;font-weight:700;flex-shrink:0}
    .safety{font-size:11px;font-style:italic;color:#6B7269;margin:-6px 0 14px;line-height:1.4}
    @media print{@page{margin:2cm}}
  </style></head><body>${html}</body></html>`;
}

/**
 * Hands the document to iOS's own print sheet.
 *
 * WKWebView does not implement window.print(). It does not throw and it is not
 * blocked — the function is simply absent, so every Print button in the app
 * landed and did nothing. Mobile Safari does implement it, which is why the
 * website printed fine throughout and only the app was dead.
 *
 * Returns false when there is no native bridge, so the caller can fall back.
 */
function printNative(title: string, html: string): boolean {
  if (!isNativeApp()) return false;
  Printer.printHTML({ title, html }).catch((e: any) => {
    printFailed(String(e?.message || e).slice(0, 120));
  });
  return true;
}

export function printWindow(title: string, html: string) {
  // In the app, go straight to the native print sheet.
  if (printNative(title, printDocument(title, html))) return;

  // A hidden iframe, not a popup window.
  //
  // window.open('', '_blank') returns null inside a WKWebView — the app has no
  // tabs to open one in — and the old code then did `if (!win) return`, so every
  // Print button in the app landed and silently did nothing. On the web the same
  // call was also one popup blocker away from the same outcome.
  //
  // An iframe needs no popup permission and works in both, so there is one path
  // rather than two.
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, {
    position: 'fixed', right: '0', bottom: '0',
    width: '0', height: '0', border: '0', visibility: 'hidden',
  });
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  if (!doc) { frame.remove(); return; }

  doc.open();
  doc.write(printDocument(title, html));
  doc.close();

  // The document needs a moment to lay out, or it prints blank.
  setTimeout(() => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch { /* nothing to recover; the frame is removed either way */ }
    // Long enough for the print dialog to have taken its snapshot. Removing the
    // frame while the sheet is still open would print an empty page.
    setTimeout(() => frame.remove(), 60_000);
  }, 250);
}

const escapeHtml = (s = '') =>
  s.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c] || c));

export interface PrintableRecipe {
  name: string;
  description?: string;
  total_time?: string;
  serves?: number;
  cuisine?: string;
  difficulty?: string;
  ingredients?: Ingredient[];
  instructions?: string[];
  prep_ahead?: string[];
}

/**
 * The safety line goes on every printed recipe.
 *
 * A printed sheet is read furthest from the app — taped inside a cupboard, days
 * later, often by whoever is cooking rather than whoever typed the allergies in.
 */
const SAFETY = 'Recipes are AI-generated and avoid the ingredients you&rsquo;ve listed &mdash; but check every ingredient and label before you cook.';

export function printRecipe(recipe: PrintableRecipe) {
  const meta = [recipe.total_time, recipe.serves ? `Serves ${recipe.serves}` : '', recipe.cuisine, recipe.difficulty]
    .filter(Boolean).map(escapeHtml).join(' · ');

  const ingredients = (recipe.ingredients || []).length ? `
    <h2>Ingredients</h2>
    <p class="safety">${SAFETY}</p>
    ${(recipe.ingredients || []).map(i =>
      `<div class="ing"><span class="amt">${escapeHtml(i.amount)}</span><span>${escapeHtml(i.item)}</span></div>`).join('')}` : '';

  const instructions = (recipe.instructions || []).length ? `
    <h2>Instructions</h2>
    ${(recipe.instructions || []).map((s, i) =>
      `<div class="step"><span class="num">${i + 1}.</span><span>${escapeHtml(s.replace(/^Step \d+:\s*/i, ''))}</span></div>`).join('')}` : '';

  const prep = (recipe.prep_ahead || []).filter(t => t.trim()).length ? `
    <h2>Prepare Ahead</h2>
    ${(recipe.prep_ahead || []).filter(t => t.trim()).map(t =>
      `<div class="tip"><span class="check">&check;</span><span>${escapeHtml(t)}</span></div>`).join('')}` : '';

  printWindow(recipe.name, `
    <h1>${escapeHtml(recipe.name)}</h1>
    ${meta ? `<p class="meta">${meta}</p>` : ''}
    ${ingredients}${instructions}${prep}
  `);
}

/**
 * Prints the current page.
 *
 * The dedicated print screens compose their own layout and rely on the app's
 * @media print rules, so there is nothing to hand over as a string — the right
 * thing to print is the document already on screen. Natively that means
 * printing the live web view; on the web, window.print() does exactly that
 * already.
 *
 * Every caller that used to call window.print() directly goes through here, so
 * a Print button cannot be dead in the app and alive on the website again.
 */
/**
 * Captures the page exactly as it stands right now.
 *
 * Synchronous on purpose, and that is the whole point. Callers do this:
 *
 *     prep.style.display = 'none';
 *     printPage();
 *     prep.style.display = '';
 *
 * which only ever worked because window.print() blocks. The native call does
 * not, so the restore ran before anything had been captured and the hidden
 * section printed anyway. Taking the snapshot before returning makes the
 * native path honour the hide/restore pair properly — more reliably than the
 * web one, which has always raced here.
 *
 * The class list on <html> comes along too: printing-prep and
 * printing-recipes live there, and they decide what the print rules show.
 */
function snapshotPage(): { html: string; links: string[] } {
  // Clone and strip, rather than serialising document.body as it stands.
  //
  // body.innerHTML on a Next.js page carries every <script> tag, and those
  // hold the whole RSC hydration payload as escaped JSON — on the week sheet,
  // with every recipe loaded, that is megabytes. All of it went across the
  // Capacitor bridge as one string and was then re-executed inside the print
  // view, which tried to boot a second copy of the app offscreen. That is what
  // crashed the app to the home screen.
  //
  // Nothing here is needed to print. A printed page is static markup.
  // Prefer an explicit print root. Snapshotting <body> drags in the whole app
  // shell — navbar, chrome, anything else mounted — none of which prints, all
  // of which has to be serialised, sent across the bridge and laid out again.
  const root = document.querySelector('[data-print-root]') || document.body;
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(
    'script, noscript, template, iframe, link[rel="preload"], link[rel="modulepreload"]'
  ).forEach(el => el.remove());

  // Anything already hidden is dropped outright. This is also what makes the
  // caller's hide/restore pair work: Print Prep sets display:none on the
  // recipes before calling, and removing those nodes means they cannot come
  // back in the printed output.
  clone.querySelectorAll('.no-print, [style*="display: none"], [style*="display:none"]')
    .forEach(el => el.remove());

  const inlineStyles = Array.from(document.querySelectorAll('style'))
    .map(el => el.outerHTML).join('');
  const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map(el => (el as HTMLLinkElement).href);

  return {
    html: `<!DOCTYPE html><html class="${document.documentElement.className}"><head>`
        + `<meta charset="utf-8"><meta name="viewport" content="width=device-width">`
        + `__STYLES__${inlineStyles}</head><body>${clone.innerHTML}</body></html>`,
    links,
  };
}

/**
 * Past this, do not attempt the print — say so instead.
 *
 * The bridge takes the whole document as a single string. A runaway page used
 * to take the app down with it, and a crash tells the user nothing; a sentence
 * telling them the sheet was too large at least tells them what happened.
 */
const MAX_PRINT_BYTES = 4_000_000;

export function printPage(title?: string) {
  if (!isNativeApp()) {
    window.print();
    return;
  }

  // Snapshot first — see snapshotPage above.
  const { html, links } = snapshotPage();
  const name = title || document.title;

  // Then print it the way that actually works.
  //
  // printCurrentView used the live web view, and viewPrintFormatter() on an
  // attached WKWebView produces zero pages: present() came back with
  // completed:false and no error, so nothing appeared and nothing was
  // reported. Rendering into an offscreen web view is the same path the
  // recipe sheets already print through, and that one works.
  (async () => {
    const sheets = await Promise.all(links.map(async href => {
      try {
        const res = await fetch(href);
        return res.ok ? `<style>${await res.text()}</style>` : '';
      } catch {
        return '';   // a missing stylesheet is worth printing unstyled over not printing
      }
    }));
    const full = html.replace('__STYLES__', sheets.join(''));
    // Printed to the Xcode console. Printing has failed in several different
    // ways on device and been invisible each time; the payload size is the
    // first thing worth knowing when it fails again.
    console.log(`[print] markup=${Math.round((html.length - 11) / 1024)}KB `
      + `css=${Math.round(sheets.join('').length / 1024)}KB `
      + `total=${Math.round(full.length / 1024)}KB sheets=${links.length}`);
    if (full.length > MAX_PRINT_BYTES) {
      printFailed(`this page is too large to print (${Math.round(full.length / 1e6)}MB)`);
      return;
    }
    try {
      await Printer.printHTML({ title: name, html: full });
    } catch (e: any) {
      printFailed(String(e?.message || e).slice(0, 120));
    }
  })();
}
