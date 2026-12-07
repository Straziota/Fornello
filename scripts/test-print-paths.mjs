// WKWebView does not implement window.print(). It does not throw and is not
// blocked — the function is simply absent, so every Print button in the app
// landed and did nothing while the website printed fine. Printing now goes
// through a native bridge, and nothing may call window.print() directly again.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { strict as a } from 'node:assert';

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    if (e === 'node_modules' || e.startsWith('.')) continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(p)) out.push(p);
  }
  return out;
}

const offenders = [];
for (const f of [...walk('components'), ...walk('app'), ...walk('lib')]) {
  if (f.endsWith('lib/print-recipe.ts')) continue;  // the one allowed fallback
  const src = readFileSync(f, 'utf8');
  // Blank out comments while preserving line numbers, so prose that merely
  // mentions window.print() is not mistaken for a call.
  const stripped = src
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, m => ' '.repeat(m.length));
  stripped.split('\n').forEach((line, i) => {
    if (/\bwindow\.print\s*\(/.test(line)) offenders.push(`${f}:${i + 1}`);
  });
}
a.deepEqual(offenders, [], 'window.print() is dead in WKWebView; use printPage():\n  ' + offenders.join('\n  '));

// The bridge must exist on both sides.
const lib = readFileSync('lib/print-recipe.ts', 'utf8');
// registerPlugin, not Capacitor.Plugins. The Plugins object is a legacy
// accessor that is NOT populated for a custom native plugin in Capacitor 8 —
// reaching for it returns undefined and printing silently falls back to the
// window.print() that WKWebView does not implement.
a.ok(/registerPlugin<PrinterPlugin>\('Printer'\)/.test(lib),
  "the Printer plugin must be obtained via registerPlugin('Printer')");
const libCode = lib
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/[^\n]*/g, '');
a.ok(!/Capacitor\??\.Plugins/.test(libCode),
  'Capacitor.Plugins is not populated for custom plugins; use registerPlugin');
// A print failure must never be silent again.
a.ok(/function printFailed/.test(lib), 'print failures must surface to the user');
a.ok(!/\balert\s*\(/.test(libCode), 'alert() freezes WKWebView and must not be used');
a.ok(/export function printPage/.test(lib), 'printPage must be exported');
a.ok(/window\.print\(\)/.test(lib), 'printPage must still fall back to window.print() on the web');

const swift = readFileSync('ios/App/App/PrinterPlugin.swift', 'utf8');
for (const m of ['printHTML']) {
  a.ok(swift.includes(`@objc func ${m}`), `PrinterPlugin must implement ${m}`);
  a.ok(swift.includes(`CAPPluginMethod(name: "${m}"`), `${m} must be registered in pluginMethods`);
}
a.ok(/public let jsName = "Printer"/.test(swift), 'plugin must be exposed to JS as Printer');
// viewPrintFormatter() on the live web view yields zero pages — present()
// returns completed:false with no error, so nothing prints and nothing is
// reported. Everything renders offscreen instead.
a.ok(!/@objc func printCurrentView/.test(swift),
  'printCurrentView printed the live web view and never worked; snapshot and use printHTML');
const libSrc = readFileSync('lib/print-recipe.ts', 'utf8');
a.ok(/function snapshotPage/.test(libSrc),
  'printPage must snapshot the page synchronously, before callers restore hidden sections');

// And the Swift file must actually be in the Xcode target, or it silently
// never compiles and the bridge is absent at runtime.
const pbx = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
a.ok((pbx.match(/PrinterPlugin\.swift/g) || []).length >= 4,
  'PrinterPlugin.swift must be registered in the Xcode project (build file, file ref, group, sources)');


// The native plugin must actually be registered with the bridge.
//
// Capacitor discovers plugins shipped as Swift packages, but not one defined in
// the app target — PrinterPlugin compiled and shipped and the bridge had never
// heard of it, so calls came back "'Printer' plugin is not implemented on ios".
// Registration happens in MainViewController.capacitorDidLoad().
const vc = readFileSync('ios/App/App/MainViewController.swift', 'utf8');
a.ok(/override func capacitorDidLoad\(\)/.test(vc),
  'MainViewController must override capacitorDidLoad()');
a.ok(/registerPluginInstance\(PrinterPlugin\(\)\)/.test(vc),
  'capacitorDidLoad must register PrinterPlugin');

// And that controller has to be the one actually used. The window and its root
// are built by hand in SceneDelegate, so the storyboard never gets a say —
// pointing only the storyboard at MainViewController changed nothing.
const scene = readFileSync('ios/App/App/SceneDelegate.swift', 'utf8');
a.ok(/rootViewController = MainViewController\(\)/.test(scene),
  'SceneDelegate must use MainViewController, or the plugin is never registered');

// A stuck job must not block every later print, and no capacitor:// base URL:
// the offscreen print view has no handler for that scheme, so loadHTMLString
// never commits and the job hangs holding the plugin's only slot.
a.ok(/private func endJob\(\)/.test(swift), 'the plugin must clear job state in one place');
a.ok(/jobTimeout/.test(swift), 'a stuck print job must time out, not block every later print');
a.ok(/loadHTMLString\(html, baseURL: nil\)/.test(swift),
  'no baseURL: the offscreen view cannot resolve capacitor:// and the load never commits');
a.ok(!/baseUrl/.test(libCode), 'JS must not send a baseUrl');

console.log('print-paths: no direct window.print(); native bridge wired, registered with the Capacitor bridge, and in the Xcode target');
