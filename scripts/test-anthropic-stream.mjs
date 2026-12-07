// anthropicClient patches messages.create to record usage. create() returns the
// SDK's APIPromise, and messages.stream() calls it and then uses
// .withResponse() on the result — so wrapping it in an async function (which
// returns a plain Promise) removed that method and broke every streaming call.
//
// On Vercel it never even surfaced as an error: the handler produced no chunk
// and never finished, the request hung with no headers, and Special Occasion
// sat on "Planning your menu…" forever.
import { readFileSync } from 'node:fs';
import { strict as a } from 'node:assert';

const src = readFileSync('lib/anthropic.ts', 'utf8');
a.ok(/if \(\(args\[0\] as \{ stream\?: boolean \}\)\?\.stream\) return create\(\.\.\.args\);/.test(src),
  'streaming calls must bypass the wrapper and return the SDK APIPromise unchanged');
a.ok(!/create = async \(/.test(src),
  'the patched create must not be an async function: that replaces APIPromise with a plain Promise');

// Streaming callers must record their own usage, since they skip the wrapper.
const route = readFileSync('app/api/special-occasion/route.ts', 'utf8');
a.ok(/messages\.stream\(/.test(route), 'this route is the streaming caller');
a.ok(/recordUsage\(/.test(route),
  'a streaming caller must record usage itself, or the quota never sees it');

console.log('anthropic-stream: streaming bypasses the usage patch; streaming caller records its own usage');
