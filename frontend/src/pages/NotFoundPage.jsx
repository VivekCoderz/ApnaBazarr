import { Link } from 'react-router-dom';
import { useSeo } from '../utils/seo';

// Unknown URLs (old links, typos): say so plainly and offer the pages people usually want
const LINKS = [
  { to: '/track', label: 'Track my order' },
  { to: '/contact', label: 'Contact us' },
  { to: '/', label: 'Home' }
];

export default function NotFoundPage() {
  useSeo({ title: 'Page not found | Dhagaro', noindex: true });
  return (
    <div className="py-16 sm:py-20 px-4 bg-slate-50 min-h-[60vh] text-center space-y-4">
      <p className="text-sm font-semibold text-brand-cta">404</p>
      <h1 className="text-2xl font-bold text-brand-navy">Page not found</h1>
      <p className="text-base text-slate-600">This link is broken or the page has moved.</p>
      <Link to="/shop" className="inline-flex min-h-11 items-center px-6 bg-brand-cta hover:bg-brand-cta-hover text-white text-sm font-semibold rounded-lg">
        Browse the shop
      </Link>
      <nav aria-label="Helpful links" className="flex flex-wrap justify-center gap-2 pt-2">
        {LINKS.map(l => (
          <Link key={l.to} to={l.to} className="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-brand-navy hover:border-brand-navy">
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
