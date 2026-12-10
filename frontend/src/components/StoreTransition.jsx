import { createPortal } from 'react-dom';
import { Cable, Zap, BedDouble } from 'lucide-react';

// Full-screen shop change (about 1.3 s, CSS .store-wipe): a circle opens from the tapped
// button, then the shop's motif draws itself. Electronics: circuit traces with glowing
// nodes on deep navy. Home textiles: woven threads on warm cream. Hidden for reduced motion.

// Circuit traces: right-angle lines running in from the edges toward the centre
const TRACES = [
  'M0 120 H260 V230 H420', 'M0 520 H180 V420 H400', 'M1000 90 H760 V210 H600', 'M1000 560 H820 V430 H610',
  'M340 0 V140 H450 V250', 'M660 700 V560 H560 V450', 'M120 700 V610 H330', 'M880 0 V120 H700'
];
const NODES = [[420, 230], [400, 420], [600, 210], [610, 430], [450, 250], [560, 450], [330, 610], [700, 120]];

// Threads: gentle waves across the screen, like a weave
const THREADS = Array.from({ length: 9 }, (_, i) => {
  const y = 60 + i * 72;
  const a = i % 2 ? 22 : -22;
  return `M-20 ${y} C 150 ${y + a}, 300 ${y - a}, 500 ${y} S 850 ${y + a}, 1020 ${y}`;
});

function Electronics() {
  return (
    <div className="store-electronics-bg absolute inset-0">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {TRACES.map((d, i) => (
          <path key={i} d={d} pathLength="1" className="draw" fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" style={{ animationDelay: `${0.1 + i * 0.04}s`, opacity: 0.85 }} />
        ))}
        {NODES.map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="7" fill="#7dd3fc" className="node" style={{ animationDelay: `${0.55 + i * 0.04}s` }} />
        ))}
      </svg>
      <div className="badge absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="glow flex h-20 w-20 items-center justify-center rounded-2xl border border-sky-300/40 bg-sky-400/10 text-sky-300">
          <Cable className="h-10 w-10" strokeWidth={1.6} />
          <Zap className="-ml-2 h-6 w-6 fill-sky-300" strokeWidth={0} />
        </span>
        <p className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Electronics</p>
        <p className="mt-1 text-sm font-medium text-sky-200/80 sm:text-base">Charging cables &amp; mobile accessories</p>
      </div>
    </div>
  );
}

function Textiles() {
  return (
    <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 40%, #FFF7EE, #FCE7D2)' }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {THREADS.map((d, i) => (
          <path key={i} d={d} pathLength="1" className="draw" fill="none" stroke={i % 3 === 1 ? '#0B2A55' : '#F47A1F'} strokeWidth={i % 3 === 1 ? 2 : 3} strokeLinecap="round" style={{ animationDelay: `${0.08 + i * 0.05}s`, opacity: i % 3 === 1 ? 0.35 : 0.55 }} />
        ))}
      </svg>
      <div className="badge absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white text-brand-navy shadow-lift">
          <BedDouble className="h-10 w-10" strokeWidth={1.6} />
        </span>
        <p className="mt-4 text-3xl font-semibold tracking-tight text-brand-navy sm:text-4xl">Home Textiles</p>
        <p className="mt-1 text-sm font-medium text-brand-cta sm:text-base">Straight from Panipat, the city of weavers</p>
      </div>
    </div>
  );
}

export default function StoreTransition({ store, x, y }) {
  return createPortal(
    <div className="store-wipe pointer-events-none fixed inset-0 z-[70]" style={{ '--x': `${x}px`, '--y': `${y}px` }} aria-hidden="true">
      {store === 'electronics' ? <Electronics /> : <Textiles />}
    </div>,
    document.body
  );
}
