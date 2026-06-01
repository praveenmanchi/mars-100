import perseveranceRoute from '../data/perseveranceRoute.geojson';

const SOL_TO_EARTH_RATIO = 1.0274912517;
const LANDING_DATE = new Date('2021-02-18T20:55:00Z');
const LANDING_POSITION = { lat: 18.4447, lon: 77.4508, sol: 0 };

const solToEarthDate = (sol) => {
  const earthMilliseconds = sol * SOL_TO_EARTH_RATIO * 24 * 60 * 60 * 1000;
  return new Date(LANDING_DATE.getTime() + earthMilliseconds).toISOString().split('T')[0];
};

const featureToWaypoint = (feature) => {
  const [lon, lat] = feature.geometry.coordinates;
  return {
    sol: feature.properties.sol,
    earthDate: feature.properties.earthDate || solToEarthDate(feature.properties.sol),
    lat,
    lon,
    label: feature.properties.label,
    eventType: feature.properties.eventType,
    source: feature.properties.source || 'curated',
    confidence: feature.properties.confidence || 'medium',
    interpolated: false,
    routeSource: perseveranceRoute.metadata.routeSource
  };
};

export const ROUTE_METADATA = perseveranceRoute.metadata;
export const CONFIRMED_ROUTE_WAYPOINTS = perseveranceRoute.features
  .map(featureToWaypoint)
  .sort((a, b) => a.sol - b.sol);

const clampSol = (sol) => Math.max(0, Number.isFinite(Number(sol)) ? Math.floor(Number(sol)) : 0);

const findBoundingWaypoints = (sol) => {
  const selectedSol = clampSol(sol);
  const exact = CONFIRMED_ROUTE_WAYPOINTS.find((point) => point.sol === selectedSol);
  if (exact) {
    return { exact };
  }

  let previous = CONFIRMED_ROUTE_WAYPOINTS[0];
  let next = null;

  for (const waypoint of CONFIRMED_ROUTE_WAYPOINTS) {
    if (waypoint.sol < selectedSol) {
      previous = waypoint;
    }

    if (waypoint.sol > selectedSol) {
      next = waypoint;
      break;
    }
  }

  return { previous, next };
};

export const getPositionForSol = (sol) => {
  const selectedSol = clampSol(sol);
  const { exact, previous, next } = findBoundingWaypoints(selectedSol);

  if (exact) {
    return { ...exact, positionSource: 'curated_waypoint', confidence: exact.confidence || 'high' };
  }

  if (previous && next) {
    const progress = (selectedSol - previous.sol) / (next.sol - previous.sol);
    return {
      sol: selectedSol,
      earthDate: solToEarthDate(selectedSol),
      lat: previous.lat + ((next.lat - previous.lat) * progress),
      lon: previous.lon + ((next.lon - previous.lon) * progress),
      label: `Interpolated between Sol ${previous.sol} and Sol ${next.sol}`,
      source: 'interpolated',
      positionSource: 'interpolated_between_waypoints',
      confidence: 'estimated',
      interpolated: true,
      fromSol: previous.sol,
      toSol: next.sol,
      routeSource: perseveranceRoute.metadata.routeSource
    };
  }

  const lastKnown = previous || CONFIRMED_ROUTE_WAYPOINTS[CONFIRMED_ROUTE_WAYPOINTS.length - 1] || LANDING_POSITION;
  const solsBeyondLastWaypoint = Math.max(0, selectedSol - lastKnown.sol);
  const headingLatDrift = 0.000006 * solsBeyondLastWaypoint;
  const headingLonDrift = 0.000009 * solsBeyondLastWaypoint;

  return {
    sol: selectedSol,
    earthDate: solToEarthDate(selectedSol),
    lat: lastKnown.lat + headingLatDrift,
    lon: lastKnown.lon + headingLonDrift,
    label: `Projected beyond last curated waypoint at Sol ${lastKnown.sol}`,
    source: 'projected',
    positionSource: 'projected_from_last_waypoint',
    confidence: 'low_estimate',
    interpolated: true,
    projected: true,
    fromSol: lastKnown.sol,
    routeSource: perseveranceRoute.metadata.routeSource
  };
};

const getDisplayStep = (maxSol) => {
  if (maxSol <= 250) return 1;
  if (maxSol <= 800) return 2;
  return 5;
};

export const getRouteForSolRange = (startSol = 0, endSol = 0) => {
  const start = clampSol(startSol);
  const end = Math.max(start, clampSol(endSol));
  const step = getDisplayStep(end - start);
  const routeBySol = new Map();

  for (let sol = start; sol <= end; sol += step) {
    const point = getPositionForSol(sol);
    routeBySol.set(point.sol, point);
  }

  CONFIRMED_ROUTE_WAYPOINTS
    .filter((point) => point.sol >= start && point.sol <= end)
    .forEach((point) => routeBySol.set(point.sol, point));

  routeBySol.set(end, getPositionForSol(end));

  return [...routeBySol.values()].sort((a, b) => a.sol - b.sol);
};

export const getRouteConfidenceSummary = (route) => {
  const confirmed = route.filter((point) => !point.interpolated).length;
  const estimated = route.length - confirmed;

  return {
    totalPoints: route.length,
    confirmedPoints: confirmed,
    estimatedPoints: estimated,
    source: ROUTE_METADATA.routeSource,
    note: ROUTE_METADATA.note
  };
};

export const attachPhotosToRoute = (photos, route) => {
  const routeBySol = new Map(route.map((point) => [point.sol, point]));

  return photos.map((photo) => {
    const routePoint = routeBySol.get(photo.sol) || getPositionForSol(photo.sol);
    return {
      ...photo,
      location: {
        lat: routePoint.lat,
        lon: routePoint.lon,
        sol: routePoint.sol,
        source: routePoint.positionSource || routePoint.source,
        confidence: routePoint.confidence,
        interpolated: routePoint.interpolated || false
      }
    };
  });
};

export default {
  ROUTE_METADATA,
  CONFIRMED_ROUTE_WAYPOINTS,
  getPositionForSol,
  getRouteForSolRange,
  getRouteConfidenceSummary,
  attachPhotosToRoute
};
