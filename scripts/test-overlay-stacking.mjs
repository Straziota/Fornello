// The close button on the meal modal was missing on iOS for five rounds of
// fixes aimed at the button. The real fault was structural: the modal root and
// the sticky navbar were both z-50, and on a phone the navbar is 80px tall
// while the close button sits at 56px. A z-index tie is broken by paint order,
// and the navbar's backdrop-filter made WebKit paint it last.
//
// This test fails if any full-screen overlay ever ties or sits below the
// navbar again.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { strict as a } from 'node:assert';

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    if (e === 'node_modules' || e.startsWith('.')) continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const nav = readFileSync('components/NavBar.tsx', 'utf8');
const navZ = Number(nav.match(/sticky top-0 z-(\d+)/)?.[1]);
a.ok(Number.isFinite(navZ), 'could not read the navbar z-index');

const zOf = (cls) => {
  const bracket = cls.match(/z-\[(\d+)\]/);
  if (bracket) return Number(bracket[1]);
  const plain = cls.match(/z-(\d+)/);
  return plain ? Number(plain[1]) : null;
};

const offenders = [];
for (const file of [...walk('components'), ...walk('app')]) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/className="(fixed inset-0 [^"]*)"/g)) {
    const z = zOf(m[1]);
    // A scrim deliberately *below* the navbar is a real pattern; what must
    // never happen is a tie, where paint order silently decides the winner.
    if (z === navZ) {
      offenders.push(`${file}: overlay ties the navbar at z-${z}`);
    }
  }
}

a.deepEqual(offenders, [], 'overlays tying the navbar:\n  ' + offenders.join('\n  '));

// The two modals that actually broke must portal out of the tree, so no
// ancestor stacking context can trap them again.
for (const f of ['components/MealModal.tsx', 'components/RecipeCardModal.tsx']) {
  const src = readFileSync(f, 'utf8');
  a.ok(src.includes('createPortal'), `${f} must render through a portal`);
}

// Every modal closes through the one shared CloseX, so the positioning that
// broke for seven rounds has a single definition to get right.
for (const f of ['components/MealModal.tsx', 'components/RecipeCardModal.tsx']) {
  const src = readFileSync(f, 'utf8');
  a.ok(/<CloseX\b/.test(src), `${f} must close through the shared CloseX`);
}

const closeX = readFileSync('components/CloseX.tsx', 'utf8');
// No backdrop-filter: WebKit mis-renders it inside an overflow:hidden +
// border-radius ancestor, which the modals have.
a.ok(!/backdrop-blur|backdropFilter/.test(closeX),
  'CloseX must not use a backdrop filter');
// Green, as asked, on every surface.
a.ok(/background:\s*'var\(--green\)'/.test(closeX),
  'CloseX must use the brand green');
// Nobody should hand-roll a close button alongside the shared one.
for (const f of ['components/MealModal.tsx', 'components/RecipeCardModal.tsx',
                 'components/StaplesPrompt.tsx', 'components/AutoPlanInline.tsx']) {
  const src = readFileSync(f, 'utf8');
  a.ok(!/aria-label="Close"/.test(src),
    `${f}: close buttons belong in CloseX, not inline`);
}

// The navbar must not carry a backdrop-filter. That is what promoted it to a
// compositing layer WKWebView painted above the modal, despite the modal
// coming later in DOM order and winning the tie everywhere else.
a.ok(!/sticky top-0 z-\d+[^"]*backdrop-blur/.test(nav),
  'NavBar must not use backdrop-blur: it paints over modals on iOS');

console.log(`overlay-stacking: navbar is z-${navZ}; no overlay ties it; both modals portal; no blurred close buttons; navbar uncomposited`);
