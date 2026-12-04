// GET /api/icons?team=<id>&projects=a,b  (Authorization: Bearer <vercel token>)
// Looks up each project's production domain and returns its favicon as a data URL.
const { tokenFrom, vercel, fail, productionDomain, siteFavicon } = require('./_lib');

module.exports = async (req, res) => {
  const token = tokenFrom(req);
  if (!token) return res.status(401).json({ error: 'No token.' });
  const wanted = String(req.query.projects || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20);
  try {
    const { projects = [] } = await vercel('/v9/projects', { limit: 100, teamId: req.query.team || '' }, token);
    const domains = Object.fromEntries(projects.map((p) => [p.name, productionDomain(p)]));
    const icons = {};
    // Only projects that exist on this account; never arbitrary hosts.
    await Promise.all(wanted.filter((p) => domains[p]).map(async (p) => { icons[p] = await siteFavicon(domains[p]); }));
    for (const p of wanted) if (!(p in icons)) icons[p] = null;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ icons });
  } catch (e) {
    fail(res, e);
  }
};
