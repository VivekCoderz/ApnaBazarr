import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';

// Home page banner carousel: designed photo banners (public/banners), wide 3:1 on
// desktop and square on phones. Native swipe (scroll-snap), autoplay every 5 s that
// stops when the shopper touches it, hovers it, or the tab is hidden.
const BANNERS = [
  { id: 'mats', to: '/shop?category=Mats%20%26%20Table%20Runner', alt: 'Bath mats from ₹129: 3D Pebble ₹199, Sherpa ₹129, Striped pack of 2 ₹249. Cash on Delivery, 7-day returns. Shop now' },
  { id: 'combo', to: '/product/6af45475497cfe0accc5cb80', alt: 'Combo: 4 bath mats for ₹479 (MRP ₹798), 2 packs, free delivery anywhere. Grab the combo' },
  { id: 'trust', to: '/shop', alt: 'No-risk shopping: pay when it arrives. Cash on Delivery, 7-day returns, every piece checked by us' },
  { id: 'recycle', to: '/recycle', alt: 'Only in Panipat: hand over old clothes at delivery and get ₹40 off your next order. How it works' }
];
const AUTOPLAY_MS = 5000;

export default function PhotoBanners() {
  const track = useRef(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const stopped = useRef(false); // true once the shopper swipes or taps arrows/dots

  const goTo = useCallback((i) => {
    const el = track.current;
    if (!el) return;
    const n = BANNERS.length;
    const next = ((i % n) + n) % n;
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
  }, []);

  // Keep the dot in step with swipes
  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);

  // Autoplay (off for reduced motion, while hovered or touched, and in a hidden tab)
  useEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || paused) return undefined;
    const t = setInterval(() => {
      if (stopped.current || document.hidden) return;
      goTo(index + 1);
    }, AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [index, paused, goTo]);

  const userGo = (i) => { stopped.current = true; goTo(i); };

  return (
    <section aria-roledescription="carousel" aria-label="Offers" className="bg-white sm:px-4 sm:pt-4 lg:px-8">
      <div
        className="relative mx-auto max-w-[1400px]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => { stopped.current = true; }}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div
          ref={track}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain sm:rounded-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {BANNERS.map((b, i) => (
            <Link
              key={b.id}
              to={b.to}
              className="block w-full min-w-0 flex-none snap-start"
              aria-label={`${i + 1} of ${BANNERS.length}: ${b.alt}`}
              draggable="false"
            >
              <picture>
                <source media="(max-width: 639px)" srcSet={`/banners/${b.id}-square.webp`} width="1080" height="1080" />
                <img
                  src={`/banners/${b.id}-wide.webp`}
                  alt={b.alt}
                  width="1920"
                  height="640"
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchPriority={i === 0 ? 'high' : 'auto'}
                  decoding={i === 0 ? 'sync' : 'async'}
                  draggable="false"
                  className="block aspect-square w-full object-cover sm:aspect-[3/1]"
                />
              </picture>
            </Link>
          ))}
        </div>

        <button type="button" onClick={() => userGo(index - 1)} aria-label="Previous banner"
          className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-brand-navy shadow-lift hover:bg-white sm:flex cursor-pointer">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => userGo(index + 1)} aria-label="Next banner"
          className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-brand-navy shadow-lift hover:bg-white sm:flex cursor-pointer">
          <ChevronRight className="h-5 w-5" />
        </button>

        <div className="flex justify-center py-1.5">
          {BANNERS.map((b, i) => (
            <button key={b.id} type="button" onClick={() => userGo(i)} aria-label={`Show banner ${i + 1}`} aria-current={i === index}
              className="flex h-9 min-w-6 items-center justify-center px-1.5 cursor-pointer">
              <span className={`block h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-brand-navy' : 'w-1.5 bg-slate-300'}`} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
