// Real rover traverse data from NASA MMGIS.
//
// NASA publishes the actual rover position-over-time as GeoJSON that powers the
// official "Where is the rover" maps on mars.nasa.gov. Unlike the Mars Photos
// API (photos) or the Trek API (imagery tiles), this is the only public source
// for the rover's real coordinates, elevation and cumulative drive distance.
//
//   Perseverance: M20_waypoints.json / M20_traverse.json
//   Curiosity:    MSL_waypoints.json / MSL_traverse.json
//
// We prefer the Vercel proxy at /api/traverse (adds CORS + edge caching, see
// api/traverse.js) and fall back to a direct fetch for local development.

import unifiedCache from './unifiedCacheSystem.js';

const MMGIS_BASE = 'https://mars.nasa.gov/mmgis-maps';

const ROVERS = {
  perseverance: { folder: 'M20', prefix: 'M20' },
  curiosity: { folder: 'MSL', prefix: 'MSL' }
};

// Build the list of URLs to try, in priority order: same-origin proxy first,
// then the upstream NASA endpoint directly (works when CORS happens to allow it).
const buildSourceUrls = (rover, type) => {
  const { folder, prefix } = ROVERS[rover];
  const urls = [];

  // Same-origin serverless proxy (Vercel). Skipped automatically if it 404s.
  if (typeof window !== 'undefined' && window.location?.origin) {
    urls.push(`/api/traverse?rover=${rover}&type=${type}`);
  }

  // Direct upstream fallback.
  urls.push(`${MMGIS_BASE}/${folder}/Layers/json/${prefix}_${type}.json`);

  return urls;
};

const fetchFirstAvailable = async (urls) => {
  let lastError = null;
  for (const url of urls) {
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) {
        lastError = new Error(`${url} -> ${response.status} ${response.statusText}`);
        continue;
      }
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('No traverse source available');
};

// Pull a value from a GeoJSON feature's properties trying several possible keys,
// since NASA's property naming has varied across mission datasets.
const pick = (props, keys) => {
  for (const key of keys) {
    if (props[key] !== undefined && props[key] !== null && props[key] !== '') {
      const num = Number(props[key]);
      if (!Number.isNaN(num)) return num;
    }
  }
  return null;
};

// Normalize a waypoints FeatureCollection into a clean, sol-sorted array.
const parseWaypoints = (geojson) => {
  const features = Array.isArray(geojson?.features) ? geojson.features : [];

  const points = features
    .map((feature) => {
      const props = feature?.properties || {};
      const coords = feature?.geometry?.coordinates;

      // GeoJSON Point geometry is [lon, lat]; fall back to lon/lat properties.
      let lon = Array.isArray(coords) ? Number(coords[0]) : pick(props, ['lon', 'longitude']);
      let lat = Array.isArray(coords) ? Number(coords[1]) : pick(props, ['lat', 'latitude']);

      if (lat === null || lon === null || Number.isNaN(lat) || Number.isNaN(lon)) {
        return null;
      }

      const sol = pick(props, ['sol', 'SOL', 'Sol']);
      // Cumulative drive distance along the traverse, in meters.
      const distTotalM = pick(props, ['dist_total', 'dist_total_m', 'distance_m', 'dist_m_total']);
      const elevation = pick(props, ['elev_geoid', 'elevation', 'elev', 'elev_radii']);

      return {
        sol: sol !== null ? sol : 0,
        lat,
        lon,
        elevation,
        distTotalM,
        site: pick(props, ['site']),
        drive: pick(props, ['drive'])
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.sol - b.sol);

  return points;
};

const METERS_PER_KM = 1000;

/**
 * Fetch and normalize the real traverse for a rover.
 * Returns null if no real data could be loaded (caller should fall back).
 */
export const getRoverTraverse = async (rover = 'perseverance') => {
  if (!ROVERS[rover]) return null;

  const cacheKey = `traverse_${rover}`;

  try {
    return await unifiedCache.deduplicateRequest(cacheKey, async () => {
      const geojson = await fetchFirstAvailable(buildSourceUrls(rover, 'waypoints'));
      const waypoints = parseWaypoints(geojson);

      if (!waypoints.length) {
        throw new Error('Traverse contained no usable waypoints');
      }

      const latest = waypoints[waypoints.length - 1];
      const totalDistanceM = latest.distTotalM ?? null;

      return {
        rover,
        waypoints,
        latest,
        totalDistanceM,
        totalDistanceKm: totalDistanceM !== null ? totalDistanceM / METERS_PER_KM : null,
        maxSol: latest.sol,
        dataSource: 'NASA_MMGIS'
      };
    });
  } catch (error) {
    console.warn(`Failed to load real traverse for ${rover}:`, error.message);
    return null;
  }
};

/**
 * Slice a traverse down to a given sol and derive the route + current position
 * the dashboard/map expect. Returns null if no traverse is available.
 */
export const getTraverseForSol = (traverse, selectedSol = null) => {
  if (!traverse?.waypoints?.length) return null;

  const sol = selectedSol ?? traverse.maxSol;

  // Route up to and including the selected sol (at least the landing point).
  const traveled = traverse.waypoints.filter((wp) => wp.sol <= sol);
  const route = (traveled.length ? traveled : [traverse.waypoints[0]]).map((wp) => ({
    lat: wp.lat,
    lon: wp.lon,
    sol: wp.sol
  }));

  const current = route[route.length - 1];
  const currentWaypoint = (traveled.length ? traveled : [traverse.waypoints[0]]).slice(-1)[0];

  return {
    route,
    currentPosition: { lat: current.lat, lon: current.lon, sol: current.sol },
    distanceKm:
      currentWaypoint?.distTotalM != null ? currentWaypoint.distTotalM / METERS_PER_KM : null
  };
};

export default { getRoverTraverse, getTraverseForSol };
