import { STORES, ELECTRONICS } from '../config/store';
import CategoryGlyph from './ui/CategoryGlyph';

// Home Textiles | Electronics switch (homepage and shop page). The navy pill slides to
// the chosen shop (CSS .store-pill); counts come from the live catalogue.
export default function StoreSwitch({ store, onChange, counts = {}, className = '' }) {
  return (
    <div className={`relative grid w-full max-w-md grid-cols-2 rounded-xl border border-line bg-white p-1 shadow-card ${className}`} role="tablist" aria-label="Choose a shop">
      <span
        aria-hidden="true"
        className="store-pill absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-lg bg-brand-navy shadow-sm"
        style={{ transform: store === 'electronics' ? 'translateX(100%)' : 'none' }}
      />
      {STORES.map(s => {
        const active = s.key === store;
        return (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => !active && onChange(s.key)}
            className={`relative z-10 flex min-h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm font-semibold transition-colors duration-300 sm:gap-2 sm:px-3 sm:text-[15px] ${active ? 'text-white' : 'text-slate-600 hover:text-brand-navy'}`}
          >
            <CategoryGlyph name={s.key === 'electronics' ? ELECTRONICS : 'Bedsheet'} className="hidden h-[18px] w-[18px] min-[400px]:block" />
            {s.label}
            {counts[s.key] != null && (
              <span className={`rounded-full px-1.5 text-xs transition-colors duration-300 ${active ? 'bg-white/20' : 'bg-slate-100'}`}>{counts[s.key]}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
