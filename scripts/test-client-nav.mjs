// A raw <a href="/..."> is a full document navigation.
//
// In a browser that is merely a page load. Inside the Capacitor bundle it
// reboots the entire app: the web view reloads, the biometric gate runs again,
// and the auth gate lands on the home screen before the session has rehydrated
// — which read exactly like a crash. Tapping "Print week" never reached the
// print page at all, and the Xcode log showed two "WebView loaded" lines and
// two biometric checks with no print call between them.
//
// Internal navigation must go through next/link.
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

const offenders = [];
for (const f of [...walk('components'), ...walk('app')]) {
  const src = readFileSync(f, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, m => ' '.repeat(m.length));
  src.split('\n').forEach((line, i) => {
    // Internal only: href="/..." but not "//host" (protocol-relative).
    if (/<a\s[^>]*href=["']\/(?!\/)/.test(line)) offenders.push(`${f}:${i + 1}`);
  });
}

a.deepEqual(offenders, [],
  'raw <a href="/..."> reloads the whole app in Capacitor; use next/link:\n  ' + offenders.join('\n  '));

console.log('client-nav: no raw internal <a href> — navigation stays client-side');
