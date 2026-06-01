// Vercel serverless proxy for NASA MMGIS rover traverse / waypoint GeoJSON.
//
// The mars.nasa.gov MMGIS endpoints that power the official "Where is the rover"
// maps do not always send permissive CORS headers, so fetching them directly
// from the browser is unreliable. This function proxies + caches them server-side
// and adds the CORS + cache-control headers the client needs.
//
// Usage: /api/traverse?rover=perseverance&type=waypoints
//        /api/traverse?rover=curiosity&type=traverse

const MMGIS_BASE = 'https://mars.nasa.gov/mmgis-maps';

// Map our rover ids to NASA MMGIS mission folders + file prefixes.
const ROVERS = {
  perseverance: { folder: 'M20', prefix: 'M20' },
  curiosity: { folder: 'MSL', prefix: 'MSL' }
};

const TYPES = new Set(['waypoints', 'traverse']);

export default async function handler(req, res) {
  const rover = String(req.query.rover || 'perseverance').toLowerCase();
  const type = String(req.query.type || 'waypoints').toLowerCase();

  const roverConfig = ROVERS[rover];
  if (!roverConfig) {
    res.status(400).json({ error: `Unknown rover "${rover}". Use perseverance or curiosity.` });
    return;
  }
  if (!TYPES.has(type)) {
    res.status(400).json({ error: `Unknown type "${type}". Use waypoints or traverse.` });
    return;
  }

  const upstreamUrl = `${MMGIS_BASE}/${roverConfig.folder}/Layers/json/${roverConfig.prefix}_${type}.json`;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { Accept: 'application/json' }
    });

    if (!upstream.ok) {
      res.status(upstream.status).json({
        error: `Upstream NASA request failed: ${upstream.status} ${upstream.statusText}`,
        source: upstreamUrl
      });
      return;
    }

    const data = await upstream.json();

    // Allow the SPA (and local dev) to read the response, and cache at the edge.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    // Rover positions update at most a few times per day; cache 6h, serve stale 24h.
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json(data);
  } catch (error) {
    res.status(502).json({
      error: `Failed to reach NASA MMGIS: ${error.message}`,
      source: upstreamUrl
    });
  }
}
