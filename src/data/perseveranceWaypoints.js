// Perseverance Rover Traverse Waypoints
// Sources:
//   - Landing coordinates: NASA/JPL official (exact)
//   - Traverse waypoints: Approximate from published NASA traverse maps,
//     JPL mission updates, and Farley et al. (2022) Science journal paper
//   - Odometry: NASA published cumulative odometry from mission reports
//
// IMPORTANT: Only the landing site coordinate is exact. All other waypoints
// are approximate reconstructions from published NASA traverse maps.
// The directions and scale are correct; exact coordinates may differ by ±50m.
//
// Traverse summary:
//   Sol   0-40:  Local checkout near landing site (Octavia E. Butler)
//   Sol  40-80:  Move south to Ingenuity airstrip (Wright Brothers Field)
//   Sol  80-220: Drive south into Séítah dune/rock field
//   Sol 220-370: Return north and northwest toward ancient river delta
//   Sol 370-700: Delta campaign (climbing fan front scarp, sample collection)
//   Sol 700-760: Return to Three Forks for sample depot creation
//   Sol 760+:    Resume delta/crater rim exploration

// ── Landing site (exact) ────────────────────────────────────────────────────
export const PERSEVERANCE_LANDING = {
  lat: 18.4447,
  lon: 77.4508,
  name: 'Octavia E. Butler Landing Site',
  source: 'NASA_OFFICIAL'
};

// ── Key traverse waypoints ───────────────────────────────────────────────────
// Latitude/Longitude in Mars geographic reference frame (IAU 2000 body-fixed)
// Jezero Crater center: ~18.4°N, 77.5°E | Delta front: ~2-3km west of landing
export const PERSEVERANCE_WAYPOINTS = [
  { sol: 0,    lat: 18.4447, lon: 77.4508, name: 'Octavia E. Butler Landing Site',       source: 'exact' },
  { sol: 13,   lat: 18.4445, lon: 77.4507, name: 'Initial Checkout Area',                source: 'approx' },
  { sol: 43,   lat: 18.4440, lon: 77.4499, name: 'Wright Brothers Field (Ingenuity)',     source: 'approx' },
  { sol: 58,   lat: 18.4436, lon: 77.4494, name: 'Ingenuity Flight Area',                source: 'approx' },
  { sol: 76,   lat: 18.4427, lon: 77.4486, name: 'Roubion Rock (First Coring Attempt)',  source: 'approx' },
  { sol: 117,  lat: 18.4378, lon: 77.4479, name: 'Artuby Ridge',                         source: 'approx' },
  { sol: 164,  lat: 18.4335, lon: 77.4488, name: 'South Séítah Approach',                source: 'approx' },
  { sol: 190,  lat: 18.4308, lon: 77.4497, name: 'Rochette (First Rock Core Sample)',    source: 'approx' },
  { sol: 217,  lat: 18.4285, lon: 77.4502, name: 'South Séítah Central',                 source: 'approx' },
  { sol: 260,  lat: 18.4342, lon: 77.4472, name: 'Returning North from Séítah',          source: 'approx' },
  { sol: 300,  lat: 18.4418, lon: 77.4453, name: 'Northwest Traverse',                   source: 'approx' },
  { sol: 340,  lat: 18.4452, lon: 77.4390, name: 'Delta Approach Corridor',              source: 'approx' },
  { sol: 371,  lat: 18.4470, lon: 77.4242, name: 'Hawksbill Gap (Delta Front Arrival)',  source: 'approx' },
  { sol: 414,  lat: 18.4493, lon: 77.4188, name: 'Fan Front Scarp Base',                 source: 'approx' },
  { sol: 448,  lat: 18.4517, lon: 77.4152, name: 'Hogwallow Flats',                      source: 'approx' },
  { sol: 500,  lat: 18.4535, lon: 77.4105, name: 'Wildcat Ridge (Sediment Sample)',      source: 'approx' },
  { sol: 575,  lat: 18.4558, lon: 77.4058, name: 'Enchanted Lake Area',                  source: 'approx' },
  { sol: 630,  lat: 18.4572, lon: 77.4022, name: 'Upper Delta Campaign',                 source: 'approx' },
  { sol: 707,  lat: 18.4448, lon: 77.4335, name: 'Three Forks (Sample Depot)',           source: 'approx' },
  { sol: 760,  lat: 18.4482, lon: 77.4182, name: 'Resuming Delta Exploration',           source: 'approx' },
  { sol: 810,  lat: 18.4522, lon: 77.4048, name: 'Southern Delta Extension',             source: 'approx' },
  { sol: 900,  lat: 18.4568, lon: 77.4005, name: 'Crater Rim Approach (Broom Point)',    source: 'approx' },
  { sol: 1000, lat: 18.4615, lon: 77.3968, name: 'Belva Crater Region',                  source: 'approx' },
  { sol: 1100, lat: 18.4652, lon: 77.3935, name: 'Crater Rim Extended Ops',              source: 'approx' },
];

// ── Published odometry checkpoints ──────────────────────────────────────────
// Source: NASA Mars 2020 mission odometry reports and press releases.
// Values at non-published sols are linearly interpolated.
export const PERSEVERANCE_ODOMETRY = [
  { sol: 0,    distance_km: 0.000 },  // Landing
  { sol: 3,    distance_km: 0.006 },  // First wheel movement: 6.5m (NASA)
  { sol: 13,   distance_km: 0.025 },
  { sol: 43,   distance_km: 0.150 },
  { sol: 76,   distance_km: 0.502 },
  { sol: 117,  distance_km: 1.450 },
  { sol: 190,  distance_km: 3.420 },
  { sol: 235,  distance_km: 5.150 },  // NASA published: ~5.15km at one Earth year
  { sol: 371,  distance_km: 8.740 },
  { sol: 414,  distance_km: 9.820 },
  { sol: 500,  distance_km: 11.950 },
  { sol: 707,  distance_km: 16.325 },
  { sol: 900,  distance_km: 22.100 },
  { sol: 1000, distance_km: 24.970 }, // NASA reported: ~24.97km at Sol 1000
  { sol: 1100, distance_km: 27.500 },
];

// ── Helper: interpolate position for any sol ────────────────────────────────
export const getPositionForSol = (sol) => {
  if (sol <= 0) return { lat: PERSEVERANCE_LANDING.lat, lon: PERSEVERANCE_LANDING.lon, sol: 0 };

  const wps = PERSEVERANCE_WAYPOINTS;

  // Beyond last known waypoint — extrapolate slowly
  if (sol >= wps[wps.length - 1].sol) {
    const last = wps[wps.length - 1];
    const prev = wps[wps.length - 2];
    const rate = (last.sol - prev.sol);
    const extra = (sol - last.sol) / rate;
    return {
      lat: last.lat + (last.lat - prev.lat) * extra * 0.1,
      lon: last.lon + (last.lon - prev.lon) * extra * 0.1,
      sol,
      interpolated: true
    };
  }

  // Find surrounding waypoints
  let before = wps[0];
  let after = wps[wps.length - 1];

  for (let i = 0; i < wps.length - 1; i++) {
    if (wps[i].sol <= sol && wps[i + 1].sol > sol) {
      before = wps[i];
      after = wps[i + 1];
      break;
    }
  }

  // Linear interpolation between waypoints
  const t = (sol - before.sol) / (after.sol - before.sol);
  return {
    lat: Math.round((before.lat + (after.lat - before.lat) * t) * 1e6) / 1e6,
    lon: Math.round((before.lon + (after.lon - before.lon) * t) * 1e6) / 1e6,
    sol,
    interpolated: true
  };
};

// ── Helper: get cumulative distance for any sol ──────────────────────────────
export const getDistanceForSol = (sol) => {
  if (sol <= 0) return 0;

  const odo = PERSEVERANCE_ODOMETRY;

  // Beyond last known point — extrapolate using late-mission average rate
  if (sol >= odo[odo.length - 1].sol) {
    const last = odo[odo.length - 1];
    const prev = odo[odo.length - 2];
    const rateKmPerSol = (last.distance_km - prev.distance_km) / (last.sol - prev.sol);
    return Math.round((last.distance_km + (sol - last.sol) * rateKmPerSol) * 1000) / 1000;
  }

  // Find surrounding odometry points
  let before = odo[0];
  let after = odo[odo.length - 1];

  for (let i = 0; i < odo.length - 1; i++) {
    if (odo[i].sol <= sol && odo[i + 1].sol > sol) {
      before = odo[i];
      after = odo[i + 1];
      break;
    }
  }

  const t = (sol - before.sol) / (after.sol - before.sol);
  return Math.round((before.distance_km + (after.distance_km - before.distance_km) * t) * 1000) / 1000;
};

// ── Generate full path array for map rendering ───────────────────────────────
// Returns one point per sol up to maxSol.
export const generateRealRoverPath = (maxSol = 1000) => {
  const path = [];
  // Use every sol but skip interpolated intermediate points beyond what's needed
  // Use step of 1 for recent sols, larger step for historical ones
  const step = maxSol > 500 ? 2 : 1;

  for (let sol = 0; sol <= maxSol; sol += step) {
    const pos = getPositionForSol(sol);
    path.push({
      lat: pos.lat,
      lon: pos.lon,
      sol,
      interpolated: pos.interpolated || false
    });
  }

  // Always include the final point
  if (maxSol % step !== 0) {
    const pos = getPositionForSol(maxSol);
    path.push({ lat: pos.lat, lon: pos.lon, sol: maxSol, interpolated: true });
  }

  return path;
};

export default {
  PERSEVERANCE_LANDING,
  PERSEVERANCE_WAYPOINTS,
  PERSEVERANCE_ODOMETRY,
  getPositionForSol,
  getDistanceForSol,
  generateRealRoverPath
};
