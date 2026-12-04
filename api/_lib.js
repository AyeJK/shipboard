// Shared helpers for the strip's API routes. The Vercel token comes from the
// browser on every request and is never stored here.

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

// ---------- deployments ----------
function norm(d) {
  const m = d.meta || {};
  const msg = m.githubCommitMessage || m.gitlabCommitMessage || m.bitbucketCommitMessage || '';
  const lines = msg.split('\n').map((l) => l.trim()).filter(Boolean);
  let message = lines[0] || (d.source && d.source !== 'api' ? `Deployed via ${d.source}` : 'Manual deploy');
  let pr = m.githubPrId || null;
  const merge = message.match(/^Merge pull request #(\d+) from \S+?\/(.+)$/);
  if (merge) {
    // GitHub merge commits put the PR title on the following line.
    pr = merge[1];
    message = lines[1] || merge[2].replace(/^[a-z]+\//, '').replace(/[-_]/g, ' ');
  } else {
    const squash = message.match(/^(.*?)\s*\(#(\d+)\)$/);
    if (squash) { message = squash[1]; pr = squash[2]; }
  }
  return {
    id: d.uid || d.id,
    project: d.name,
    state: d.state || d.readyState || 'UNKNOWN',
    created: d.created || d.createdAt || 0,
    buildingAt: d.buildingAt || null,
    ready: d.ready || null,
    target: d.target || null,
    branch: m.githubCommitRef || m.gitlabCommitRef || m.bitbucketCommitRef || null,
    message,
    pr,
    sha: (m.githubCommitSha || m.gitlabCommitSha || m.bitbucketCommitSha || '').slice(0, 7) || null,
    inspectorUrl: d.inspectorUrl || null,
  };
}

// Median of the last 5 successful build times per project.
function typicalTimes(list) {
  const by = {};
  for (const d of list) {
    if (d.state !== 'READY' || !d.ready || !d.buildingAt) continue;
    (by[d.project] ||= []).push(d.ready - d.buildingAt);
  }
  const out = {};
  for (const [p, arr] of Object.entries(by)) {
    const ms = arr.slice(0, 5).sort((a, b) => a - b);
    out[p] = ms[Math.floor(ms.length / 2)];
  }
  return out;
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

module.exports = { tokenFrom, vercel, fail, norm, typicalTimes, productionDomain, siteFavicon };
