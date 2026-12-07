import { strict as a } from 'node:assert';
const { sized } = await import('../lib/image-url.ts');

const base = 'https://x.supabase.co/storage/v1/object/public/recipe-photos/illustrations/a.png';
const out = sized(base, 800);
a.ok(out.includes('/render/image/public/'), 'rewrites to render endpoint');
a.ok(out.includes('width=800'), 'carries width');
a.ok(out.includes('quality=70'), 'default quality');
a.ok(!out.includes('/object/public/'), 'object path fully replaced');

// Safe passthroughs — these must never be mangled.
a.equal(sized('', 800), '', 'empty string');
a.equal(sized(null, 800), '', 'null');
a.equal(sized(undefined, 800), '', 'undefined');
a.equal(sized('data:image/png;base64,AAA', 800), 'data:image/png;base64,AAA', 'data URI');
a.equal(sized('https://images.unsplash.com/photo-1.jpg', 800), 'https://images.unsplash.com/photo-1.jpg', 'external host');
a.equal(sized(base + '?width=99', 800), base + '?width=99', 'existing query left alone');

a.ok(sized(base, 400, 60).includes('quality=60'), 'explicit quality');
console.log('image-url: all assertions passed');
