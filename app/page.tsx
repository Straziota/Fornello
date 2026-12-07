'use client';
import Link from 'next/link';
import PageBackground from '@/components/PageBackground';

// Tiles point at purpose-made 600x600 crops, not the full-size page
// backgrounds.
//
// The same files served both jobs: a full-bleed page background and a ~190px
// tile. At 1536x1024 each, twelve of them decoded to roughly 72MB of bitmap on
// the first screen of the app — six times more pixels per tile than the phone
// can show — and that decode is what made the home screen slow to respond.
// The crops come to 16MB and are visually identical at this size.
//
// Their names are plain slugs on purpose. "Nonna's kitchen-page.png" was
// invisible in the app for weeks because an apostrophe survives differently in
// raw, percent-encoded and HTML-escaped paths; none of these can repeat that.
const tiles = [
  { href: '/this-week',        label: 'This Week',        bg: '/backgrounds/tiles/this-week.jpg' },
  { href: '/groceries',        label: 'From the Market',  bg: '/backgrounds/tiles/groceries.jpg' },
  { href: '/pantry',           label: 'Pantry',           bg: '/backgrounds/tiles/pantry.jpg' },
  { href: '/recipes',          label: 'Recipes',          bg: '/backgrounds/tiles/recipes.jpg' },
  { href: '/heritage-kitchen', label: 'Heritage Kitchen', bg: '/backgrounds/tiles/heritage-kitchen.jpg' },
  { href: '/special-occasion', label: 'Special Occasion', bg: '/backgrounds/tiles/special-occasion.jpg' },
  { href: '/on-the-fly',       label: 'On the Fly',       bg: '/backgrounds/tiles/on-the-fly.jpg' },
  { href: '/something-sweet',  label: 'Something Sweet',  bg: '/backgrounds/tiles/something-sweet.jpg' },
  { href: '/traditions',       label: 'Traditions',       bg: '/backgrounds/tiles/traditions.jpg' },
  { href: '/find-a-recipe',    label: 'Find a Recipe',    bg: '/backgrounds/tiles/find-a-recipe.jpg' },
  { href: '/history',          label: 'Archive',          bg: '/backgrounds/tiles/archive.jpg' },
  { href: '/settings',         label: 'Settings',         bg: '/backgrounds/tiles/settings.jpg' },
];

export default function HomePage() {
  return (
    <>
      <PageBackground src="/backgrounds/Home page background.png" />

      {/* No logo here. The navbar already carries one, pinned to the top; a
          second copy that scrolls away with the page meant two Fornello marks
          on screen at once and, on a phone, most of the first screen given to
          saying the app's name to someone already inside it. */}

      {/* Tile grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
        {tiles.map(tile => (
          <Link key={tile.href} href={tile.href}
            className="flex flex-col items-center text-center transition-all hover:scale-105 hover:shadow-lg"
            style={{ textDecoration: 'none' }}>

            {/* Image tile */}
            <div className="w-full rounded-[18px] overflow-hidden"
                 style={{
                   backgroundImage: `url("${tile.bg}")`,
                   backgroundSize: 'cover',
                   backgroundPosition: 'center',
                   aspectRatio: '1 / 1',
                   boxShadow: '0 4px 20px rgba(47,58,50,0.15)',
                   filter: 'saturate(1.0) sepia(0) brightness(0.96)',
                 }} />

            {/* Label below */}
            <span className="mt-2 text-base font-semibold"
                  style={{ fontFamily: 'AbramoSerif, serif', color: 'var(--text)', letterSpacing: '0.03em', fontSize: '18px' }}>
              {tile.label}
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
