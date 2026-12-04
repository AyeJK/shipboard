// Helpers for the optional favicon route. Only used when Shipboard is deployed on
// Vercel; elsewhere the page falls back to Vercel's project avatars. The token
// comes from the browser on each request and is never stored here.

const MIME = { png: 'image/png', svg: 'image/svg+xml', ico: 'image/x-icon', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const MAX_ICON_BYTES = 400 * 1024;

function tokenFrom(req) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1] : '';
}

async function vercel(p, params, token) {
  const u = new URL(p, 'https://api.vercel.com');
  for (const [k, v] of Object.entries(params || {})) if (v != null && v !== '') u.searchParams.set(k, String(v));
  const r = await fetch(u, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) {
    const e = new Error(
      r.status === 401 || r.status === 403 ? 'Vercel rejected the token.'
        : r.status === 429 ? 'Vercel rate limit hit, slowing down…'
          : `Vercel API error ${r.status}`
    );
    e.status = r.status;
    throw e;
  }
  return r.json();
}

function fail(res, e) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(e.status === 401 || e.status === 403 ? 401 : e.status === 429 ? 429 : 502).json({ error: e.message });
}

// ---------- favicons ----------
function productionDomain(p) {
  const aliases = [
    ...(p.targets?.production?.alias || []),
    ...((p.alias || []).map((a) => (typeof a === 'string' ? a : a?.domain)).filter(Boolean)),
  ];
  return aliases.find((a) => !a.endsWith('.vercel.app')) || aliases[0] || `${p.name}.vercel.app`;
}

async function getBytes(url) {
  if (url.startsWith('data:image/')) return url.length < MAX_ICON_BYTES * 1.4 ? url : null;
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(6000) });
  if (!r.ok) return null;
  let type = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const buf = Buffer.from(await r.arrayBuffer());
  if (!buf.length || buf.length > MAX_ICON_BYTES) return null;
  if (!type.startsWith('image/')) {
    const ext = new URL(r.url || url).pathname.split('.').pop().toLowerCase();
    if (!MIME[ext]) return null;
    type = MIME[ext];
  }
  return `data:${type};base64,${buf.toString('base64')}`;
}

async function siteFavicon(host) {
  const base = `https://${host}/`;
  const candidates = [];
  try {
    const r = await fetch(base, { redirect: 'follow', signal: AbortSignal.timeout(6000), headers: { Accept: 'text/html' } });
    if (r.ok) {
      const html = (await r.text()).slice(0, 200000);
      for (const tag of html.match(/<link\b[^>]*>/gi) || []) {
        const attr = (n) => { const m = tag.match(new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[1] ?? m[2] ?? m[3]) : undefined; };
        const rel = (attr('rel') || '').toLowerCase();
        const href = attr('href');
        if (!href || !/(^|\s)(icon|apple-touch-icon)/.test(rel)) continue;
        const sizes = parseInt((attr('sizes') || '').split('x')[0], 10);
        const isSvg = /\.svg($|\?)/i.test(href) || /svg/i.test(attr('type') || '');
        const score = isSvg ? 1000 : rel.includes('apple-touch-icon') ? 180 : Number.isFinite(sizes) ? sizes : 32;
        try { candidates.push({ url: href.startsWith('data:') ? href : new URL(href, r.url || base).href, score }); } catch {}
      }
    }
  } catch {}
  candidates.sort((a, b) => b.score - a.score);
  candidates.push({ url: `${base}favicon.ico` });
  for (const c of candidates) {
    try { const data = await getBytes(c.url); if (data) return data; } catch {}
  }
  return null;
}

module.exports = { tokenFrom, vercel, fail, productionDomain, siteFavicon };
