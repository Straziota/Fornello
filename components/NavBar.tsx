'use client';
import Link from 'next/link';
import NextImage from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useLanguage } from './LanguageProvider';
import { createBrowser } from '@/lib/supabase';

// For 3+ word nav labels, join the first two words with a non-breaking space so
// "On the Fly" wraps as "On the / Fly" instead of "On / the / Fly".
function formatNavLabel(label: string): string {
  const words = label.split(' ');
  if (words.length <= 2) return label;
  return words[0] + ' ' + words.slice(1).join(' ');
}

export default function NavBar() {
  const path = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const [userName, setUserName] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const links = [
    { href: '/this-week',        label: `🍽 ${t.thisWeek}`,        icon: '/icons/this-week.png',       tour: 'tour-nav-thisweek', sz: 132 },
    { href: '/groceries',        label: `🛒 ${t.groceries}`,       icon: '/icons/groceries.png',       tour: 'tour-nav-groceries', sz: 132 },
    { href: '/pantry',           label: `🥫 ${t.pantry}`,          icon: '/icons/pantry-v2.png',       sz: 132 },
    { href: '/recipes',          label: `📖 ${t.recipes}`,         icon: '/icons/my-recipes.png',      sz: 132 },
    { href: '/heritage-kitchen', label: `👵 ${t.heritageKitchen || 'Heritage Kitchen'}`, icon: '/icons/nonnas-kitchen.png',  tour: 'tour-nav-nonnas', sz: 132 },
    { href: '/special-occasion', label: `🥂 ${t.specialOccasion}`, icon: '/icons/special-occasion.png', sz: 132 },
    { href: '/on-the-fly',       label: `🎲 ${t.onTheFly}`,        icon: '/icons/On the fly.png',      tour: 'tour-nav-onthefly', sz: 132 },
    { href: '/something-sweet',  label: `🍰 ${t.somethingSweet}`,  icon: '/icons/something-sweet.png', sz: 132 },
    { href: '/traditions',       label: `🌍 ${t.traditions}`,      icon: '/icons/traditions.png',      sz: 132 },
    { href: '/find-a-recipe',    label: `🔍 ${t.findARecipe}`,     icon: '/icons/find-a-recipe.png',   sz: 132 },
    { href: '/history',          label: `📅 ${t.archive}`,         icon: '/icons/Archive.png',         sz: 132 },
    { href: '/converter',        label: `⚖️ Converter`,            icon: '/icons/Conversions.png',     sz: 132 },
    { href: '/feedback',         label: `💬 Feedback`,             icon: '/icons/Feedback.png',         sz: 132 },
    { href: '/settings',         label: `⚙️ ${t.settings}`,          icon: '/icons/Settings.png',        tour: 'tour-nav-settings', sz: 132 },
  ];

  useEffect(() => {
    const supabase = createBrowser();
    supabase.auth.getUser().then(({ data }) => {
      setUserName(data.user?.user_metadata?.full_name || data.user?.email || '');
    });
    fetch('/api/admin/check').then(r => r.json()).then(d => setIsAdmin(d.isAdmin)).catch(() => {});
  }, []);

  // Close menu on route change
  useEffect(() => { setMenuOpen(false); }, [path]);

  const signOut = async () => {
    const supabase = createBrowser();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const linkStyle = (href: string) => ({
    fontFamily: 'AbramoSerif, serif',
    fontSize: '13px',
    fontWeight: '600',
    letterSpacing: '0.04em',
    textTransform: 'uppercase' as const,
    background: path === href ? 'rgba(255,255,255,0.7)' : 'transparent',
    color: '#1a1a1a',
    textDecoration: 'none',
    border: path === href ? '1px solid var(--border)' : '1px solid transparent',
  });

  // No backdrop-blur on this header, deliberately — it is why the meal modal
  // lost its close button on iOS for five rounds. backdrop-filter forces the
  // header into its own compositing layer, and WKWebView paints that layer
  // last, above a modal that by DOM order should sit on top of it. Desktop
  // Safari follows the spec and paints the modal above, which is exactly why
  // the bug only ever reproduced on the phone. The background is already
  // almost opaque, so the blur was buying nothing worth that.
  return (
    <header data-app-navbar className="sticky top-0 z-50"
            style={{ background: 'rgba(247,244,238,0.97)', borderBottom: '1px solid var(--border-2)' }}>

      {/* 208px of header is a desktop measurement; on a phone it swallowed half
          the screen before the page began. The bar is 80px on mobile and the
          full masthead on desktop — the logo stays top-left on every screen,
          which is where it reads as chrome rather than as content. */}
      <div className="w-full px-6 flex items-center gap-4 h-20 md:h-52">
        {/* Logo */}
        {/* shrink-0, or flex squashes the logo horizontally: the nav beside it
            is wider than the bar, and without this the logo is one of the things
            paying for that. The source is square, so a squeezed width reads as
            obvious distortion. objectFit guards the same failure from the far
            side — letterbox rather than stretch. The nav icons stay on cover:
            with thirteen of them the row is always being squeezed, and contain
            turns that squeeze into lost HEIGHT, which is worse than a few
            cropped pixels at the sides. */}
        <Link href="/" className="flex items-center shrink-0">
          <img src="/Fornello Logo.png" alt="Fornello"
               className="h-[84px] w-[84px] md:h-[140px] md:w-[140px]"
               style={{ objectFit: 'contain', display: 'block' }} />
        </Link>

        {/* Desktop nav */}
        <nav data-tour="tour-navbar" className="hidden md:flex items-end gap-0.5 flex-1 min-w-0">
          {links.map(l => (
            <Link key={l.href} href={l.href}
              className="px-2 py-2 rounded-xl transition-all flex flex-col items-center"
              data-tour={(l as any).tour}
              style={{ ...linkStyle(l.href), gap: 0 }}>
              {/* The well is the icon's own height, not a constant. A fixed
                  152px well had to put its 40px of slack somewhere — above the
                  small icons or below them — so the fix is not to have any.
                  Labels still line up because the nav row bottom-aligns. */}
              <div style={{ height: `${(l as any).sz ?? 64}px`, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', width: '100%' }}>
                {l.icon
                  ? <NextImage src={l.icon} alt="" width={(l as any).sz ?? 64} height={(l as any).sz ?? 64} style={{ objectFit: 'cover', borderRadius: '10px' }} />
                  : <span style={{ fontSize: '64px', lineHeight: 1 }}>{l.label.split(' ')[0]}</span>}
              </div>
              <span style={{ fontSize: '16px', letterSpacing: '0.06em', maxWidth: '72px', textAlign: 'center', lineHeight: '1.3', minHeight: '2.6em', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', marginTop: '2px' }}>{formatNavLabel(l.label.replace(/^[^\s]+ /, ''))}</span>
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin"
              className="ml-1 px-3 py-2 rounded-lg text-xs transition-opacity hover:opacity-70"
              style={{ color: path.startsWith('/admin') ? 'var(--green)' : 'var(--text-3)', border: '1px solid var(--border)', fontFamily: 'AbramoSerif, serif', background: path.startsWith('/admin') ? 'rgba(255,255,255,0.7)' : 'transparent' }}>
              🛠 Admin
            </Link>
          )}
          {/* Sign out sits beside Settings and is built exactly like the other
              nav items. It was a 12px grey pill among 64px icons — findable if
              you already knew where it was, invisible if you did not, which is
              the only test that counts. */}
          {userName && (
            <button onClick={signOut}
              className="px-2 py-2 rounded-xl transition-all flex flex-col items-center"
              style={{ ...linkStyle('/__signout'), gap: 0, background: 'transparent' }}>
              {/* One size for every icon in the row. That only works because
                  the files themselves were normalised: each is now cropped
                  square around its own artwork, so the same box gives the same
                  presence. Before that, boxes had to be tuned per icon and the
                  tuning was never finished. */}
              <div style={{ height: '132px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', width: '100%' }}>
                <NextImage src="/icons/Sign out.png" alt="" width={132} height={132}
                           style={{ objectFit: 'cover', borderRadius: '10px' }} />
              </div>
              <span style={{ fontSize: '16px', letterSpacing: '0.06em', maxWidth: '72px', textAlign: 'center', lineHeight: '1.3', minHeight: '2.6em', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', marginTop: '2px' }}>
                {t.signOut}
              </span>
            </button>
          )}
        </nav>

        {/* Mobile hamburger */}
        <button className="md:hidden flex flex-col gap-1.5 p-2"
                onClick={() => setMenuOpen(o => !o)}
                aria-label="Menu">
          <span className="block w-6 h-0.5 transition-all"
                style={{ background: 'var(--text)', transform: menuOpen ? 'rotate(45deg) translate(3px, 3px)' : '' }} />
          <span className="block w-6 h-0.5 transition-all"
                style={{ background: 'var(--text)', opacity: menuOpen ? 0 : 1 }} />
          <span className="block w-6 h-0.5 transition-all"
                style={{ background: 'var(--text)', transform: menuOpen ? 'rotate(-45deg) translate(3px, -3px)' : '' }} />
        </button>
      </div>

      {/* Mobile dropdown menu */}
      {menuOpen && (
        <div className="md:hidden border-t px-4 py-3 space-y-1"
             style={{ background: 'rgba(247,244,238,0.98)', borderColor: 'var(--border-2)' }}>
          {links.map(l => (
            <Link key={l.href} href={l.href}
              className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all"
              style={{
                background: path === l.href ? 'rgba(255,255,255,0.8)' : 'transparent',
                color: 'var(--text)',
                fontFamily: 'AbramoSerif, serif',
                fontSize: '18px',
                fontWeight: '600',
                letterSpacing: '0.08em',
                border: path === l.href ? '1px solid var(--border)' : '1px solid transparent',
              }}>
              {l.icon
                ? <img src={l.icon} alt="" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '8px' }} />
                : <span style={{ fontSize: '32px' }}>{l.label.split(' ')[0]}</span>}
              <span>{l.label.replace(/^[^\s]+ /, '')}</span>
            </Link>
          ))}
          {isAdmin && (
            <Link href="/admin"
              className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all"
              style={{ background: path.startsWith('/admin') ? 'rgba(255,255,255,0.8)' : 'transparent', color: 'var(--green)', fontFamily: 'AbramoSerif, serif', fontSize: '18px', fontWeight: '600' }}>
              <span style={{ fontSize: '32px' }}>🛠</span>
              <span>Admin</span>
            </Link>
          )}
          {userName && (
            <button onClick={signOut}
              className="w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl text-sm mt-2"
              style={{ color: 'var(--text-2)', borderTop: '1px solid var(--border)', fontFamily: 'AbramoSerif, serif' }}>
              <img src="/icons/Sign out.png" alt="" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '8px' }} />
              <span>{t.signOut}</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
}
