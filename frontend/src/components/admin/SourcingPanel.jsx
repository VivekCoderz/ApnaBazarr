import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Camera, Copy, Crosshair, MapPin, Navigation, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { BASE_URL, adminHeaders, uploadToCloudinary } from './adminApi';
import { btn, input, label, hint } from './adminStyles';
import { Card, EmptyState, FilterTabs, PanelHeader, Pill } from './AdminUi';

// Sourcing: the shops in Panipat we buy from, with a GPS pin captured at the shop, and the
// products seen there (photos, sizes, colours, buying price). Team members pick their name
// once so every entry shows who added it.
const STATUS = [
  { id: 0, label: 'Only seen', tone: 'neutral' },
  { id: 1, label: 'Shortlisted', tone: 'orange' },
  { id: 2, label: 'On website', tone: 'green' }
];
const TEAM = ['Vivek', 'Sourav', 'Imran', 'Kundan'];

const hasLoc = (s) => s?.location && Number.isFinite(s.location.lat) && Number.isFinite(s.location.lng);
const directionsUrl = (s) => (hasLoc(s)
  ? `https://www.google.com/maps/dir/?api=1&destination=${s.location.lat},${s.location.lng}`
  : (s?.mapUrl || ''));
const pinUrl = (s) => (hasLoc(s) ? `https://www.google.com/maps?q=${s.location.lat},${s.location.lng}` : (s?.mapUrl || ''));
const rupee = (v) => (v === undefined || v === null || v === '' ? '' : `₹${Number(v).toLocaleString('en-IN')}`);

async function api(path, method = 'GET', body) {
  const res = await fetch(`${BASE_URL}/sourcing${path}`, {
    method, credentials: 'include', headers: adminHeaders(Boolean(body)), body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.message || 'Something went wrong. Please try again.');
  return data;
}

// Current GPS position as a promise. A phone's FIRST fix is usually a rough WiFi/cell-tower
// guess (hundreds of metres to km off); real GPS arrives a few seconds later. So we watch
// for up to 25 s, keep the most accurate fresh reading, and stop early once it is within 20 m.
// onProgress(accuracyMetres) lets the button show how good the reading is so far.
const GOOD_ENOUGH_M = 20, MAX_WAIT_MS = 25000;
function getPosition(onProgress) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This browser cannot read location.'));
    const started = Date.now();
    let best = null, done = false, watchId = null, timer = null;
    const finish = () => {
      if (done) return;
      done = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      clearTimeout(timer);
      if (!best) return reject(new Error('Could not get the location. Turn on GPS and try again in the open.'));
      resolve({ lat: +best.latitude.toFixed(6), lng: +best.longitude.toFixed(6), accuracy: Math.round(best.accuracy), at: new Date().toISOString() });
    };
    watchId = navigator.geolocation.watchPosition(
      (p) => {
        if (p.timestamp && p.timestamp < started - 1000) return; // old cached fix from before the tap
        if (!best || p.coords.accuracy < best.accuracy) best = p.coords;
        onProgress?.(Math.round(best.accuracy));
        if (best.accuracy <= GOOD_ENOUGH_M) finish();
      },
      (e) => {
        if (e.code === 1) { done = true; navigator.geolocation.clearWatch(watchId); clearTimeout(timer); reject(new Error('Location permission was denied. Allow location for this site in the browser settings.')); }
        // other errors (timeout / temporarily unavailable): keep waiting until MAX_WAIT_MS
      },
      { enableHighAccuracy: true, timeout: MAX_WAIT_MS, maximumAge: 0 }
    );
    timer = setTimeout(finish, MAX_WAIT_MS);
  });
}

function itemText(it, shop) {
  return [
    `*${it.name}*`,
    it.category && `Type: ${it.category}`,
    it.sizes && `Size: ${it.sizes}`,
    it.colors && `Colours: ${it.colors}`,
    it.cost !== undefined && it.cost !== null && `Buying price: ${rupee(it.cost)}${it.unit ? ` / ${it.unit}` : ''}`,
    it.moq && `Min order: ${it.moq}`,
    shop && `Shop: ${shop.name}${shop.area ? ` (${shop.area})` : ''}`,
    shop?.phone && `Phone: ${shop.phone}`,
    shop && pinUrl(shop) && `Location: ${pinUrl(shop)}`,
    it.notes && `Note: ${it.notes}`
  ].filter(Boolean).join('\n');
}
function shopText(shop, items) {
  return [
    `*${shop.name}*${shop.area ? ` · ${shop.area}` : ''}`,
    shop.contact && `Contact: ${shop.contact}`,
    shop.phone && `Phone: ${shop.phone}`,
    pinUrl(shop) && `Location: ${pinUrl(shop)}`,
    '',
    ...items.map((it, i) => `${i + 1}. ${it.name}${it.sizes ? ` | ${it.sizes}` : ''}${it.colors ? ` | ${it.colors}` : ''}${it.cost != null ? ` | ${rupee(it.cost)}` : ''}`)
  ].filter(x => x !== false && x !== undefined && x !== null).join('\n');
}

function Field({ id, title, note, children }) {
  return (
    <div>
      <label htmlFor={id} className={label}>{title}</label>
      {children}
      {note && <p className={hint}>{note}</p>}
    </div>
  );
}

function Sheet({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 sm:max-w-lg sm:rounded-2xl sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          <button type="button" className={btn.ghost} onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ShopForm({ shop, who, onSaved, onDeleted, onClose }) {
  const [f, setF] = useState({ name: '', area: '', contact: '', phone: '', mapUrl: '', notes: '', location: null, ...shop });
  const [busy, setBusy] = useState(false);
  const [locBusy, setLocBusy] = useState(false);
  const [locAcc, setLocAcc] = useState(null); // accuracy (m) of the best reading so far, while waiting
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // Keep the old pin until a new one arrives, so a failed retry does not wipe a saved location
  const takeLocation = async () => {
    setErr(''); setLocBusy(true); setLocAcc(null);
    try { const loc = await getPosition(setLocAcc); setF(prev => ({ ...prev, location: loc })); }
    catch (e) { setErr(e.message); }
    finally { setLocBusy(false); setLocAcc(null); }
  };
  const save = async () => {
    if (!f.name.trim()) return setErr('Enter the shop name.');
    setBusy(true); setErr('');
    try {
      const body = { ...f, addedBy: shop?.addedBy || who };
      const r = shop?._id ? await api(`/suppliers/${shop._id}`, 'PUT', body) : await api('/suppliers', 'POST', body);
      onSaved(r.supplier);
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Delete "${shop.name}" and all products saved under it?`)) return;
    setBusy(true);
    try { await api(`/suppliers/${shop._id}`, 'DELETE'); onDeleted(shop._id); } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Sheet title={shop?._id ? 'Edit shop' : 'New shop'} onClose={onClose}>
      <div className="grid gap-3">
        <div className="rounded-lg border border-line bg-slate-50 p-3">
          <button type="button" className={`${btn.cta} w-full`} onClick={takeLocation} disabled={locBusy}>
            <Crosshair className="h-4 w-4" /> {locBusy
              ? (locAcc ? `Getting exact GPS… ±${locAcc} m` : 'Getting exact GPS…')
              : hasLoc(f) ? 'Update location (I am at the shop)' : 'Save my current location'}
          </button>
          {locBusy && <p className={hint}>Stay still for a few seconds. It stops by itself once the reading is accurate (up to 25 s).</p>}
          {!locBusy && hasLoc(f) ? (
            <p className="mt-2 text-xs text-slate-600">
              Saved: <span className="tabular-nums">{f.location.lat}, {f.location.lng}</span>
              {f.location.accuracy ? ` · accurate to about ${f.location.accuracy} m` : ''}
              {' · '}<a href={pinUrl(f)} target="_blank" rel="noreferrer" className="font-semibold text-brand-navy underline">Check on map</a>
              {f.location.accuracy > 50 && <span className="block text-amber-700">Accuracy is low. Turn on GPS / “Precise location”, step outside the shop and tap Update again.</span>}
            </p>
          ) : !locBusy && <p className={hint}>Stand at the shop and tap once. The GPS point is saved with the shop.</p>}
        </div>
        <Field id="s-name" title="Shop name"><input id="s-name" className={input} value={f.name} onChange={set('name')} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="s-area" title="Market / area"><input id="s-area" className={input} value={f.area} onChange={set('area')} placeholder="e.g. Insar Bazar" /></Field>
          <Field id="s-contact" title="Owner / contact"><input id="s-contact" className={input} value={f.contact} onChange={set('contact')} /></Field>
        </div>
        <Field id="s-phone" title="Phone"><input id="s-phone" type="tel" className={input} value={f.phone} onChange={set('phone')} /></Field>
        <Field id="s-notes" title="Notes" note="Rates, payment terms, best days to visit"><textarea id="s-notes" rows={3} className={`${input} py-2`} value={f.notes} onChange={set('notes')} /></Field>
        <Field id="s-map" title="Google Maps link (optional)" note="Only if you did not save the GPS location"><input id="s-map" type="url" className={input} value={f.mapUrl} onChange={set('mapUrl')} placeholder="https://maps.app.goo.gl/…" /></Field>
        {err && <p className="text-sm font-medium text-red-700">{err}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn.primary} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save shop'}</button>
          <button type="button" className={btn.outline} onClick={onClose}>Cancel</button>
          {shop?._id && <button type="button" className={`${btn.danger} ml-auto`} onClick={remove} disabled={busy}><Trash2 className="h-4 w-4" /> Delete</button>}
        </div>
      </div>
    </Sheet>
  );
}

function ItemForm({ item, shop, who, onSaved, onDeleted, onClose }) {
  const [f, setF] = useState({ name: '', category: '', sizes: '', colors: '', unit: '', moq: '', status: 0, notes: '', photos: [], ...item, cost: item?.cost ?? '' });
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const addPhotos = async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    setErr(''); setUploading(n => n + files.length);
    for (const file of files) {
      try { const url = await uploadToCloudinary(file, 'product-image'); setF(prev => ({ ...prev, photos: [...prev.photos, url].slice(0, 8) })); }
      catch (x) { setErr(x.message || 'A photo did not upload. Try again.'); }
      setUploading(n => n - 1);
    }
  };
  const save = async () => {
    if (uploading) return setErr('Photos are still uploading. Wait a moment.');
    if (!f.name.trim()) return setErr('Enter the product name.');
    setBusy(true); setErr('');
    try {
      const body = { ...f, supplier: shop._id, addedBy: item?.addedBy || who };
      const r = item?._id ? await api(`/items/${item._id}`, 'PUT', body) : await api('/items', 'POST', body);
      onSaved(r.item);
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    setBusy(true);
    try { await api(`/items/${item._id}`, 'DELETE'); onDeleted(item._id); } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Sheet title={item?._id ? 'Edit product' : `New product · ${shop.name}`} onClose={onClose}>
      <div className="grid gap-3">
        <div>
          <span className={label}>Photos</span>
          <div className="flex flex-wrap gap-2">
            {f.photos.map((p, i) => (
              <div key={p} className="relative">
                <img src={p} alt="" className="h-20 w-20 rounded-lg object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setF({ ...f, photos: f.photos.filter((_, k) => k !== i) })}
                  className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"><X className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            {f.photos.length < 8 && (
              <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-xs text-slate-500 hover:border-brand-navy">
                <Camera className="h-5 w-5" /> Add
                <input type="file" accept="image/*" capture="environment" multiple className="sr-only" onChange={addPhotos} />
              </label>
            )}
          </div>
          {uploading > 0 && <p className={hint}>Uploading {uploading} photo{uploading > 1 ? 's' : ''}…</p>}
        </div>
        <Field id="i-name" title="Product name"><input id="i-name" className={input} value={f.name} onChange={set('name')} placeholder="e.g. Pebble bath mat 40×60" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="i-cat" title="Type"><input id="i-cat" className={input} value={f.category} onChange={set('category')} placeholder="Bath mat, towel, bedsheet" /></Field>
          <Field id="i-sizes" title="Sizes"><input id="i-sizes" className={input} value={f.sizes} onChange={set('sizes')} placeholder="40×60, 50×80" /></Field>
        </div>
        <Field id="i-colors" title="Colours"><input id="i-colors" className={input} value={f.colors} onChange={set('colors')} placeholder="Grey, Maroon, Navy" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="i-cost" title="Buying price (₹)"><input id="i-cost" type="number" inputMode="decimal" min="0" className={input} value={f.cost} onChange={set('cost')} /></Field>
          <Field id="i-unit" title="Price per"><input id="i-unit" className={input} value={f.unit} onChange={set('unit')} placeholder="piece, pair, dozen" /></Field>
        </div>
        <Field id="i-moq" title="Minimum order"><input id="i-moq" className={input} value={f.moq} onChange={set('moq')} placeholder="e.g. 20 pieces" /></Field>
        <Field id="i-status" title="Status">
          <select id="i-status" className={input} value={f.status} onChange={(e) => setF({ ...f, status: Number(e.target.value) })}>
            {STATUS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Field>
        <Field id="i-notes" title="Notes"><textarea id="i-notes" rows={3} className={`${input} py-2`} value={f.notes} onChange={set('notes')} /></Field>
        {err && <p className="text-sm font-medium text-red-700">{err}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn.primary} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
          <button type="button" className={btn.outline} onClick={onClose}>Cancel</button>
          {item?._id && <button type="button" className={`${btn.danger} ml-auto`} onClick={remove} disabled={busy}><Trash2 className="h-4 w-4" /> Delete</button>}
        </div>
      </div>
    </Sheet>
  );
}

function ItemCard({ it, shop, showShop, onOpen }) {
  const st = STATUS[it.status] || STATUS[0];
  return (
    <button type="button" onClick={onOpen} className="overflow-hidden rounded-lg border border-line bg-white text-left shadow-card hover:border-brand-navy">
      {it.photos?.[0]
        ? <img src={it.photos[0]} alt={it.name} loading="lazy" className="aspect-square w-full object-cover" />
        : <span className="flex aspect-square w-full items-center justify-center bg-slate-100 text-xs text-slate-400">No photo</span>}
      <span className="grid gap-0.5 p-2.5">
        <span className="text-sm font-semibold leading-tight text-ink">{it.name}</span>
        {showShop && shop && <span className="text-xs text-slate-500">{shop.name}</span>}
        {(it.sizes || it.colors) && <span className="text-xs text-slate-500">{[it.sizes, it.colors].filter(Boolean).join(' · ')}</span>}
        <span className="flex flex-wrap items-center gap-1.5">
          {it.cost != null && <span className="text-sm font-semibold text-brand-cta tabular-nums">{rupee(it.cost)}{it.unit ? <span className="font-normal text-slate-500"> / {it.unit}</span> : ''}</span>}
          <Pill tone={st.tone}>{st.label}</Pill>
        </span>
      </span>
    </button>
  );
}

export default function SourcingPanel() {
  const [suppliers, setSuppliers] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('shops');
  const [openId, setOpenId] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [sheet, setSheet] = useState(null); // {type:'shop'|'item'|'view', data}
  const [copied, setCopied] = useState('');
  const [who, setWho] = useState(() => { try { return localStorage.getItem('sourcing_who') || TEAM[0]; } catch { return TEAM[0]; } });

  useEffect(() => {
    api('').then(r => { setSuppliers(r.suppliers); setItems(r.items); })
      .catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);
  useEffect(() => { try { localStorage.setItem('sourcing_who', who); } catch { /* private mode */ } }, [who]);

  const byId = useMemo(() => Object.fromEntries(suppliers.map(s => [s._id, s])), [suppliers]);
  const needle = q.trim().toLowerCase();
  const hit = (o) => !needle || Object.values(o).join(' ').toLowerCase().includes(needle);
  const stOk = (it) => status === 'all' || String(it.status || 0) === status;
  const shop = openId ? byId[openId] : null;

  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(''), 2000); }
    catch { window.prompt('Copy this text:', text); }
  };
  const upsert = (list, doc) => (list.some(x => x._id === doc._id) ? list.map(x => (x._id === doc._id ? doc : x)) : [doc, ...list]);

  const onShopSaved = (s) => { setSuppliers(l => upsert(l, s)); setSheet(null); setOpenId(s._id); };
  const onShopDeleted = (id) => { setSuppliers(l => l.filter(x => x._id !== id)); setItems(l => l.filter(x => x.supplier !== id)); setSheet(null); setOpenId(null); };
  const onItemSaved = (it) => { setItems(l => upsert(l, it)); setSheet(null); };
  const onItemDeleted = (id) => { setItems(l => l.filter(x => x._id !== id)); setSheet(null); };

  const statusTabs = [{ id: 'all', label: 'All' }, ...STATUS.map(s => ({ id: String(s.id), label: s.label }))];

  let body;
  if (loading) body = <EmptyState>Loading sourcing diary…</EmptyState>;
  else if (error) body = <EmptyState>{error}</EmptyState>;
  else if (shop) {
    const its = items.filter(it => it.supplier === shop._id && stOk(it) && hit(it));
    body = (
      <div className="grid gap-3">
        <Card className="p-4">
          <button type="button" className={btn.ghost} onClick={() => setOpenId(null)}><ArrowLeft className="h-4 w-4" /> All shops</button>
          <h3 className="mt-2 text-xl font-semibold text-ink">{shop.name}</h3>
          <p className="text-sm text-slate-500">{[shop.area, shop.contact, shop.phone].filter(Boolean).join(' · ')}</p>
          {shop.notes && <p className="mt-1 text-sm text-slate-700">{shop.notes}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {directionsUrl(shop)
              ? <a className={btn.cta} href={directionsUrl(shop)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" /> Directions</a>
              : <span className="self-center text-xs text-amber-700">No location saved yet</span>}
            {shop.phone && <a className={btn.outline} href={`tel:${shop.phone.replace(/\s/g, '')}`}>Call</a>}
            <button type="button" className={btn.outline} onClick={() => copy(shopText(shop, items.filter(it => it.supplier === shop._id)), 'shop')}>
              <Copy className="h-4 w-4" /> {copied === 'shop' ? 'Copied' : 'Copy for WhatsApp'}
            </button>
            <button type="button" className={btn.outline} onClick={() => setSheet({ type: 'shop', data: shop })}><Pencil className="h-4 w-4" /> Edit shop</button>
            <button type="button" className={btn.primary} onClick={() => setSheet({ type: 'item', data: null })}><Plus className="h-4 w-4" /> Add product</button>
          </div>
        </Card>
        <FilterTabs tabs={statusTabs} active={status} onChange={setStatus} />
        {its.length
          ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{its.map(it => <ItemCard key={it._id} it={it} onOpen={() => setSheet({ type: 'view', data: it })} />)}</div>
          : <EmptyState>No products here yet. Tap “Add product” and take a photo.</EmptyState>}
      </div>
    );
  } else if (view === 'items') {
    const its = items.filter(it => stOk(it) && hit({ ...it, shop: byId[it.supplier]?.name }));
    body = (
      <div className="grid gap-3">
        <FilterTabs tabs={statusTabs} active={status} onChange={setStatus} />
        {its.length
          ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{its.map(it => <ItemCard key={it._id} it={it} shop={byId[it.supplier]} showShop onOpen={() => setSheet({ type: 'view', data: it })} />)}</div>
          : <EmptyState>No products match.</EmptyState>}
      </div>
    );
  } else {
    const list = suppliers.filter(s => hit(s) || items.some(it => it.supplier === s._id && hit(it)));
    body = list.length ? (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map(s => {
          const its = items.filter(it => it.supplier === s._id);
          const pics = its.flatMap(it => it.photos || []).slice(0, 4);
          return (
            <button key={s._id} type="button" onClick={() => { setOpenId(s._id); setStatus('all'); }} className="overflow-hidden rounded-lg border border-line bg-white text-left shadow-card hover:border-brand-navy">
              <span className="grid aspect-[4/1.2] grid-cols-4 gap-0.5 bg-slate-100">
                {[0, 1, 2, 3].map(k => (pics[k] ? <img key={k} src={pics[k]} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span key={k} className="bg-slate-100" />))}
              </span>
              <span className="block p-3">
                <span className="block font-semibold text-ink">{s.name}</span>
                <span className="block text-xs text-slate-500">{[s.area, s.contact].filter(Boolean).join(' · ')}</span>
                <span className="mt-1.5 flex flex-wrap gap-1.5">
                  <Pill>{its.length} product{its.length === 1 ? '' : 's'}</Pill>
                  {hasLoc(s) ? <Pill tone="green"><MapPin className="h-3 w-3" /> GPS saved</Pill> : <Pill tone="orange">No location</Pill>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    ) : <EmptyState>{suppliers.length ? 'No shop matches this search.' : 'No shops yet. At the next shop, tap “New shop” and save your location.'}</EmptyState>;
  }

  const viewing = sheet?.type === 'view' ? sheet.data : null;
  const viewingShop = viewing ? byId[viewing.supplier] : null;

  return (
    <div className="grid gap-4">
      <PanelHeader title="Sourcing" note="Shops we buy from, with GPS location, and the products seen there">
        <select aria-label="I am" className={`${input} w-auto`} value={who} onChange={(e) => setWho(e.target.value)}>
          {TEAM.map(n => <option key={n}>{n}</option>)}
        </select>
        <button type="button" className={btn.primary} onClick={() => setSheet({ type: 'shop', data: null })}><Plus className="h-4 w-4" /> New shop</button>
      </PanelHeader>

      {!shop && (
        <div className="flex flex-wrap items-center gap-2">
          <FilterTabs tabs={[{ id: 'shops', label: `Shops (${suppliers.length})` }, { id: 'items', label: `All products (${items.length})` }]} active={view} onChange={(v) => { setView(v); setStatus('all'); }} />
        </div>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input type="search" className={`${input} pl-9`} placeholder="Search shop, product, colour, size…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search sourcing" />
      </div>

      {body}

      {sheet?.type === 'shop' && <ShopForm shop={sheet.data} who={who} onSaved={onShopSaved} onDeleted={onShopDeleted} onClose={() => setSheet(null)} />}
      {sheet?.type === 'item' && shop && <ItemForm item={sheet.data} shop={shop} who={who} onSaved={onItemSaved} onDeleted={onItemDeleted} onClose={() => setSheet(null)} />}
      {viewing && (
        <Sheet title={viewing.name} onClose={() => setSheet(null)}>
          {viewing.photos?.length > 0 && (
            <div className="-mx-1 mb-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1">
              {viewing.photos.map(p => <img key={p} src={p} alt={viewing.name} className="aspect-square w-[85%] flex-none snap-start rounded-lg object-cover" />)}
            </div>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            {[['Shop', viewingShop && `${viewingShop.name}${viewingShop.area ? ` · ${viewingShop.area}` : ''}`], ['Type', viewing.category], ['Sizes', viewing.sizes], ['Colours', viewing.colors],
              ['Buying price', viewing.cost != null && `${rupee(viewing.cost)}${viewing.unit ? ` / ${viewing.unit}` : ''}`], ['Min order', viewing.moq],
              ['Status', (STATUS[viewing.status] || STATUS[0]).label], ['Notes', viewing.notes], ['Added by', viewing.addedBy]]
              .filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-slate-500">{k}</dt><dd className="text-ink">{v}</dd></div>)}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={btn.whatsapp} onClick={() => copy(itemText(viewing, viewingShop), 'item')}><Copy className="h-4 w-4" /> {copied === 'item' ? 'Copied' : 'Copy for WhatsApp'}</button>
            {viewingShop && directionsUrl(viewingShop) && <a className={btn.cta} href={directionsUrl(viewingShop)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" /> Directions</a>}
            {viewingShop && <button type="button" className={btn.outline} onClick={() => { setOpenId(viewingShop._id); setSheet({ type: 'item', data: viewing }); }}><Pencil className="h-4 w-4" /> Edit</button>}
          </div>
        </Sheet>
      )}
    </div>
  );
}
