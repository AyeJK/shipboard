// GET /api/feed?team=<id>  (Authorization: Bearer <vercel token>)
// Returns the latest deployments, typical build times, and the team used.
const { tokenFrom, vercel, fail, norm, typicalTimes } = require('./_lib');

const FEED_SIZE = 8;
const FETCH_SIZE = 20;

// Preview builds that only sync the main branch into a feature branch ("Merge master into X branch").
const isSyncMerge = (d) => d.target !== 'production'
  && /^Merge (remote-tracking )?(branch )?'?(origin\/)?(master|main)'? into\b/i.test(d.message || '');

// The strip's own project: its deploys are noise on the strip itself.
const SELF = 'vercel-strip';

module.exports = async (req, res) => {
  const token = tokenFrom(req);
  if (!token) return res.status(401).json({ error: 'No token.' });
  try {
    let teamId = req.query.team || null;
    let teamName = null;
    if (!teamId) {
      // First connect: use the first team the token can see, else the personal account.
      const { teams = [] } = await vercel('/v2/teams', { limit: 20 }, token);
      teamId = teams[0]?.id || '';
      teamName = teams[0]?.name || 'personal account';
    }
    const { deployments = [] } = await vercel('/v6/deployments', { limit: FETCH_SIZE, teamId }, token);
    const all = deployments.map(norm).sort((a, b) => b.created - a.created);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ deployments: all.filter((d) => d.project !== SELF && !isSyncMerge(d)).slice(0, FEED_SIZE), typical: typicalTimes(all), teamId, teamName });
  } catch (e) {
    fail(res, e);
  }
};
