// The touch-target rule must never again outrank a positioning utility.
//
// Unlayered, `button { position: relative }` inside @media (pointer: coarse)
// beat Tailwind's .absolute — unlayered styles win over layered ones outright,
// whatever the specificity. Every absolutely positioned button in the app went
// position:relative on touch devices only, dropping the meal modal's close
// button to x:-12, off the left edge. Desktop Safari never matched the media
// query, so it never reproduced there.
import { readFileSync } from 'node:fs';
import { strict as a } from 'node:assert';

const css = readFileSync('app/globals.css', 'utf8');

const i = css.indexOf('@media (pointer: coarse)');
a.ok(i !== -1, 'the touch block should still exist');
const block = css.slice(i, css.indexOf('\n}', css.lastIndexOf('position: relative')) + 2);

a.ok(/@layer base\s*\{[^}]*button,[\s\S]{0,80}position:\s*relative/.test(block),
  'button{position:relative} must sit inside @layer base so positioning utilities win');

// And it must not appear unlayered anywhere in the touch block.
const unlayered = block.replace(/@layer base\s*\{[\s\S]*?\n  \}/g, '');
a.ok(!/\bbutton,[\s\S]{0,60}\{\s*position:\s*relative/.test(unlayered),
  'an unlayered button{position:relative} would override Tailwind utilities again');

console.log('touch-position: touch-target rule is layered; positioning utilities win on touch devices');
