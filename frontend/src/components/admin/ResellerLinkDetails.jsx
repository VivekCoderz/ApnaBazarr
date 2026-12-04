import { useEffect, useState } from 'react';
import { Loader2, Smartphone, Monitor } from 'lucide-react';
import { BASE_URL, adminHeaders } from './adminApi';

// Admin → Reseller payouts → "Link details": what one reseller shared and what each person
// who came through their link did on the site. People are anonymous (short browser id);
// who received the link on WhatsApp/Facebook can never be known.
const STEP = { page: 'Opened', product: 'Viewed', add_to_cart: 'Added to cart', checkout: 'Checkout', order: 'Ordered' };
const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Stat({ label, value }) {
  return (
    <div className="rounded-lg bg-white px-3 py-2 ring-1 ring-line">
      <p className="text-lg font-semibold tabular-nums text-ink">{value}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </div>
  );
}

export default function ResellerLinkDetails({ code }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch(`${BASE_URL}/analytics/reseller/${encodeURIComponent(code)}`, { credentials: 'include', headers: adminHeaders() })
      .then(r => r.json())
      .then(d => { if (!alive) return; if (d.success) setData(d); else setError(d.message || 'Could not load.'); })
      .catch(() => alive && setError('Could not load link activity.'));
    return () => { alive = false; };
  }, [code]);

  if (error) return <p className="text-xs text-red-700">{error}</p>;
  if (!data) return <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading link activity…</p>;

  const t = data.totals;
  return (
    <div className="space-y-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Times shared" value={t.shares} />
        <Stat label="People who came" value={t.people} />
        <Stat label="Added to cart" value={t.addedToCart} />
        <Stat label="Reached checkout" value={t.checkouts} />
        <Stat label="Orders" value={t.orders} />
      </div>

      <div>
        <p className="mb-1 font-semibold text-ink">What they shared</p>
        {data.shares.length === 0 ? (
          <p className="text-slate-500">No Share/Copy taps recorded yet. (Tracking started 4 Dec 2026; links shared before that or typed by hand are not counted.)</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left">
              <thead className="text-slate-500"><tr><th className="py-1 pr-2 font-medium">Product</th><th className="py-1 pr-2 text-right font-medium">Shares</th><th className="py-1 pr-2 text-right font-medium">WhatsApp</th><th className="py-1 pr-2 text-right font-medium">Copy link</th><th className="py-1 font-medium">Last</th></tr></thead>
              <tbody>
                {data.shares.map(s => (
                  <tr key={s.product} className="border-t border-line">
                    <td className="py-1 pr-2 text-ink">{s.product}</td>
                    <td className="py-1 pr-2 text-right tabular-nums">{s.total}</td>
                    <td className="py-1 pr-2 text-right tabular-nums">{s.whatsapp}</td>
                    <td className="py-1 pr-2 text-right tabular-nums">{s.copy}</td>
                    <td className="py-1 whitespace-nowrap">{when(s.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div>
        <p className="mb-1 font-semibold text-ink">People who came through the link</p>
        {data.people.length === 0 ? (
          <p className="text-slate-500">Nobody has opened this reseller's link yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg bg-white ring-1 ring-line">
            {data.people.map(p => (
              <li key={p.id} className="p-2.5">
                <button type="button" onClick={() => setOpen(open === p.id ? null : p.id)} className="flex w-full flex-wrap items-center justify-between gap-2 text-left cursor-pointer">
                  <span className="flex items-center gap-1.5 font-medium text-ink">
                    {p.device === 'desktop' ? <Monitor className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
                    Visitor {p.id}
                    {p.pincode && <span className="font-normal text-slate-500">· pincode {p.pincode}</span>}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {p.orders.length > 0 && <span className="rounded bg-emerald-50 px-1.5 font-semibold text-emerald-700">Ordered {p.orders.join(', ')}</span>}
                    {!p.orders.length && p.checkout && <span className="rounded bg-amber-50 px-1.5 font-semibold text-amber-800">Reached checkout</span>}
                    {!p.orders.length && !p.checkout && p.addedToCart && <span className="rounded bg-amber-50 px-1.5 font-semibold text-amber-800">Added to cart</span>}
                    <span className="text-slate-500">{p.visits} visit{p.visits > 1 ? 's' : ''} · first {when(p.firstSeen)}</span>
                  </span>
                </button>
                <p className="mt-0.5 text-slate-600">Landed on: {p.landing}{p.products.length > 0 && <> · Looked at: {p.products.join(', ')}</>}</p>
                {open === p.id && (
                  <ol className="mt-2 space-y-0.5 border-l-2 border-line pl-3">
                    {p.steps.map((s, i) => (
                      <li key={i}><span className="tabular-nums text-slate-500">{when(s.at)}</span> · {STEP[s.type] || s.type} {s.product || s.path}</li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-[11px] text-slate-500">Visitors are anonymous. Who received the link on WhatsApp or Facebook cannot be known; the reseller's own clicks are not counted.</p>
    </div>
  );
}
