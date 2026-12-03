// GET /api/catalog: the public product list, cached on Vercel's CDN.
// Every visitor loads the catalogue, so serving it from the edge means the backend
// sees about one request a minute however many shoppers arrive at once.
// s-maxage=60: fresh for a minute; stale-while-revalidate=600: shoppers keep getting
// the last list instantly while the CDN refreshes it (also if the backend is slow).
const BACKEND_URL = process.env.VITE_API_URL || 'https://dhagaro-api.onrender.com';

export default async function handler(req, res) {
  try {
    const upstream = await fetch(`${BACKEND_URL.replace(/\/$/, '')}/products`, {
      headers: { 'User-Agent': 'dhagaro-catalog-cache' },
      signal: AbortSignal.timeout(20000)
    });
    const body = await upstream.text();
    let ok = upstream.ok;
    try { ok = ok && JSON.parse(body).success === true; } catch { ok = false; }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    // Only a good answer is cached; an error is passed through uncached
    res.setHeader('Cache-Control', ok ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' : 'no-store');
    res.status(ok ? 200 : (upstream.status >= 400 ? upstream.status : 502)).send(body);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ success: false, message: 'Catalogue is temporarily unavailable.' });
  }
}
