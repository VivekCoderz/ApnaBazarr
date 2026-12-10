import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { categoryTiles, categoryHref, notifyMeUrl } from '../config/store';
import CategoryGlyph from './ui/CategoryGlyph';

const LG_COLS = { 1: 'lg:grid-cols-6', 2: 'lg:grid-cols-6', 3: 'lg:grid-cols-6', 4: 'lg:grid-cols-6', 5: 'lg:grid-cols-6', 6: 'lg:grid-cols-6', 7: 'lg:grid-cols-7', 8: 'lg:grid-cols-8' };

const thumb = (url) =>
  url && url.includes('res.cloudinary.com') && url.includes('/upload/')
    ? url.replace('/upload/', '/upload/w_320,h_400,c_fill,g_auto,q_auto,f_auto/')
    : url;

// Soft backdrop per tile, in turn (warm brand tints)
const TINTS = ['#FDE7D3', '#E4ECF7', '#FCE4EC', '#E6F4EA', '#EDE7F6', '#FFF3C4'];

function TileBody({ tile, image, loading, index }) {
  const live = tile.count > 0;
  return (
    <span className="arch-tile block" style={{ '--i': index }}>
      {/* Arch: rounded top; the photo fills it and zooms on hover (CSS .arch-shape) */}
      <span className="arch-shape relative block aspect-[4/5] overflow-hidden rounded-b-2xl rounded-t-[999px]" style={{ background: TINTS[index % TINTS.length] }}>
        {live && image ? (
          <img src={thumb(image)} alt="" loading="lazy" width="320" height="400" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 pt-4 text-brand-navy/50">
            <CategoryGlyph name={tile.name} className="h-8 w-8 sm:h-10 sm:w-10" />
            {!loading && !live && (
              <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-600 sm:text-[11px]">
                Coming soon
              </span>
            )}
          </span>
        )}
      </span>
      <span className="mt-2.5 block text-center text-[13px] font-semibold leading-tight text-ink group-hover:text-brand-cta sm:text-[15px]">
        {tile.label}
      </span>
      {!loading && (
        <span className="mt-0.5 flex items-center justify-center gap-1 text-center text-[11px] text-slate-500 sm:text-xs">
          {live ? `${tile.count} ${tile.count === 1 ? 'product' : 'products'}` : <><Bell className="h-3 w-3" aria-hidden="true" /> Notify me</>}
        </span>
      )}
    </span>
  );
}

// Category row: arch-shaped tiles that rise in one by one when the row scrolls into
// view. Photo tile when the category has live products; a line icon marked
// "Coming soon" (opens WhatsApp notify) when it has none.
export default function CategoryShowcase({ products = [], loading = false }) {
  const tiles = categoryTiles(products);
  const firstImage = {};
  // Photo per category: an in-stock product's first, else any (e.g. a "Coming soon" listing)
  [...products].sort((a, b) => Number(a.inStock === false) - Number(b.inStock === false)).forEach(p => {
    const cat = p.category?.trim();
    if (cat && p.image && !firstImage[cat]) firstImage[cat] = p.image;
  });
  const tileClass = 'group block w-[104px] shrink-0 snap-start sm:w-auto';

  const rowRef = useRef(null);
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = rowRef.current;
    if (!el || shown) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setShown(true); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  return (
    <div
      ref={rowRef}
      className={`${shown ? 'arch-in ' : ''}-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 pt-2 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-5 sm:overflow-visible sm:px-0 md:grid-cols-6 ${LG_COLS[tiles.length] || 'lg:grid-cols-8'}`}
    >
      {tiles.map((tile, index) =>
        tile.count > 0 || loading ? (
          <Link key={tile.name} to={categoryHref(tile.name)} className={tileClass}>
            <TileBody tile={tile} image={firstImage[tile.name]} loading={loading} index={index} />
          </Link>
        ) : (
          <a
            key={tile.name}
            href={notifyMeUrl(tile.label.toLowerCase())}
            target="_blank"
            rel="noreferrer"
            className={tileClass}
            aria-label={`${tile.label}: coming soon. Get notified on WhatsApp`}
          >
            <TileBody tile={tile} loading={loading} index={index} />
          </a>
        )
      )}
    </div>
  );
}
