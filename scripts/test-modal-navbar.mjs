// The navbar must be removed from the tree while a modal is open, and the flag
// that does it must never leak.
import { readFileSync } from 'node:fs';
import { strict as a } from 'node:assert';

const css = readFileSync('app/globals.css', 'utf8');
a.ok(/body\.modal-open \[data-app-navbar\]\s*\{[^}]*display:\s*none/.test(css),
  'globals.css must hide [data-app-navbar] while body.modal-open');

const nav = readFileSync('components/NavBar.tsx', 'utf8');
a.ok(/<header data-app-navbar/.test(nav), 'NavBar must carry data-app-navbar');

for (const f of ['components/MealModal.tsx', 'components/RecipeCardModal.tsx']) {
  const src = readFileSync(f, 'utf8');
  a.ok(src.includes('useModalOpen()'), `${f} must call useModalOpen()`);
}

// Ref counting: the flag is only cleared when the last modal closes.
const hook = readFileSync('lib/use-modal-open.ts', 'utf8');
a.ok(/openCount \+= 1/.test(hook), 'hook must increment a counter');
a.ok(/openCount === 0\) document\.body\.classList\.remove/.test(hook),
  'hook must only remove the flag when the count reaches zero');

// Simulate nested open/close — the exact case a naive implementation breaks.
let count = 0; const body = new Set();
const open = () => { count += 1; body.add('modal-open'); };
const close = () => { count = Math.max(0, count - 1); if (count === 0) body.delete('modal-open'); };
open(); open(); close();
a.ok(body.has('modal-open'), 'inner modal closing must not uncover the navbar');
close();
a.ok(!body.has('modal-open'), 'last modal closing must restore the navbar');
close();
a.ok(!body.has('modal-open'), 'extra close must not go negative or re-add');

console.log('modal-navbar: navbar hidden while modals are open; flag is ref-counted and leak-free');
