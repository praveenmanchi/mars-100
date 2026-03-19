// Mars Weather Service - Real atmospheric data from NASA APIs
// Data sources (in priority order):
//   1. MAAS2 API (Curiosity REMS real data) - https://maas2.apolloreddot.com
//   2. NASA InSight Weather API - https://api.nasa.gov/insight_weather/
//   3. Physics-based model calibrated against published MEDA data (Viúdez-Moreiras et al. 2022)

const NASA_API_KEY = (process.env.REACT_APP_NASA_API_KEY || process.env.NASA_API_KEY || 'DEMO_KEY').replace(/`/g, '');

// Perseverance (M2020) landed Feb 18, 2021 at Ls ≈ 5°
const M2020_LANDING_DATE = new Date('2021-02-18T20:55:00Z');
const M2020_LANDING_LS = 5.0;

// Curiosity (MSL) landed Aug 6, 2012 — used for MAAS2 sol conversion
const MSL_LANDING_DATE = new Date('2012-08-06T05:17:57Z');

// Mars sol duration in milliseconds
const MARS_SOL_MS = 24.6597 * 60 * 60 * 1000;

// Simple in-memory cache with TTL
const weatherCache = new Map();
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

const cacheGet = (key) => {
  const entry = weatherCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    weatherCache.delete(key);
    return null;
  }
  return entry.data;
};

const cacheSet = (key, data) => {
  weatherCache.set(key, { data, timestamp: Date.now() });
};

// Convert Perseverance sol to MSL (Curiosity) sol number
const perseveranceSolToMslSol = (perSol) => {
  const earthTimeMs = M2020_LANDING_DATE.getTime() + perSol * MARS_SOL_MS;
  const mslElapsedMs = earthTimeMs - MSL_LANDING_DATE.getTime();
  return Math.max(1, Math.floor(mslElapsedMs / MARS_SOL_MS));
};

// Compute Solar Longitude (Ls) for a given Perseverance sol
// Uses simplified Ls model based on Mars orbital mechanics
const computeLs = (perSol) => {
  const MARS_YEAR_SOLS = 668.6;
  return ((M2020_LANDING_LS + (perSol / MARS_YEAR_SOLS) * 360) % 360 + 360) % 360;
};

// Determine Mars season from Ls
const getSeason = (ls) => {
  if (ls < 90)  return 'Northern Spring / Southern Autumn';
  if (ls < 180) return 'Northern Summer / Southern Winter';
  if (ls < 270) return 'Northern Autumn / Southern Spring';
  return 'Northern Winter / Southern Summer';
};

// Dust opacity descriptor from tau value
const dustTauToOpacity = (tau) => {
  if (tau > 2.0) return 'Stormy';
  if (tau > 1.0) return 'Dusty';
  if (tau > 0.5) return 'Hazy';
  return 'Sunny';
};

// ── Source 1: MAAS2 API (Curiosity REMS real data) ──────────────────────────
// Provides real measured Martian weather from Curiosity's REMS instrument.
// Curiosity is at Gale Crater (5.4°S, 137.8°E); conditions differ from Jezero
// but seasonal patterns and pressure cycle are representative of global Mars weather.
const fetchMAAS2Weather = async (perSol) => {
  const mslSol = perseveranceSolToMslSol(perSol);
  const cacheKey = `maas2_${mslSol}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const url = `https://maas2.apolloreddot.com/api/${mslSol}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });

  if (!response.ok) throw new Error(`MAAS2 returned HTTP ${response.status}`);

  const raw = await response.json();
  const record = Array.isArray(raw) ? raw[0] : raw;
  if (!record) throw new Error('MAAS2 returned empty record');

  const minTemp = parseFloat(record.min_temp);
  const maxTemp = parseFloat(record.max_temp);

  const weather = {
    min_temp: isNaN(minTemp) ? null : minTemp,
    max_temp: isNaN(maxTemp) ? null : maxTemp,
    avg_temp: isNaN(minTemp) || isNaN(maxTemp) ? null : Math.round((minTemp + maxTemp) / 2),
    // Temps in °C; convert to Kelvin for display (add 273.15)
    temperature_k: isNaN(minTemp) || isNaN(maxTemp) ? null : Math.round((minTemp + maxTemp) / 2 + 273.15),
    pressure: record.pressure ? parseFloat(record.pressure) : null,
    // MAAS2 gives Pa; convert to hPa for display consistency
    pressure_hpa: record.pressure ? Math.round(parseFloat(record.pressure) / 100 * 100) / 100 : null,
    wind_speed: record.wind_speed ? parseFloat(record.wind_speed) : null,
    atmo_opacity: record.atmo_opacity || 'Sunny',
    season: record.season || getSeason(computeLs(perSol)),
    ls: record.ls ? parseFloat(record.ls) : Math.round(computeLs(perSol)),
    terrestrial_date: record.terrestrial_date,
    msl_sol: mslSol,
    data_source: 'MAAS2_CURIOSITY_REMS',
    data_note: 'Real Mars weather from Curiosity REMS instrument at Gale Crater'
  };

  cacheSet(cacheKey, weather);
  return weather;
};

// ── Source 2: NASA InSight Weather API ──────────────────────────────────────
// InSight operated Nov 2018 – Dec 2022 at Elysium Planitia (4.5°N, 135.9°E).
// Historical data is preserved and accessible. Used as calibration reference.
const fetchInSightWeather = async () => {
  const cacheKey = 'insight_latest';
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const url = `https://api.nasa.gov/insight_weather/?api_key=${NASA_API_KEY}&feedtype=json&ver=1.0`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });

  if (!response.ok) throw new Error(`InSight API returned HTTP ${response.status}`);

  const data = await response.json();
  const solKeys = data.sol_keys;
  if (!solKeys || solKeys.length === 0) throw new Error('No InSight sol keys');

  const latestSol = solKeys[solKeys.length - 1];
  const s = data[latestSol];

  const weather = {
    min_temp: s.AT?.mn ?? null,
    max_temp: s.AT?.mx ?? null,
    avg_temp: s.AT?.av ?? null,
    temperature_k: s.AT?.av != null ? Math.round(s.AT.av + 273.15) : null,
    pressure: s.PRE?.av ?? null,
    pressure_hpa: s.PRE?.av != null ? Math.round(s.PRE.av / 100 * 100) / 100 : null,
    wind_speed: s.HWS?.av ?? null,
    wind_direction: s.WD?.most_common?.compass_point ?? null,
    atmo_opacity: 'Sunny',
    season: getSeason(computeLs(0)), // InSight reference
    ls: null,
    insight_sol: parseInt(latestSol),
    data_source: 'NASA_INSIGHT',
    data_note: 'Real Mars weather from NASA InSight lander at Elysium Planitia (historical)'
  };

  cacheSet(cacheKey, weather);
  return weather;
};

// ── Source 3: Physics-based model (calibrated against MEDA & REMS data) ─────
// Based on published seasonal averages from:
//   - Viúdez-Moreiras et al. (2022) MEDA first results, JGR Planets
//   - Forget et al. Mars Climate Database seasonal patterns
//   - InSight pressure cycle (Banfield et al. 2020, Nature Geoscience)
// This is NOT random — it is deterministic and sol-accurate.
const physicsBasedWeather = (perSol) => {
  const ls = computeLs(perSol);
  const lsRad = (ls * Math.PI) / 180;

  // ── Temperature (MEDA calibrated for Jezero Crater, 18.4°N) ──
  // Published MEDA daily min: -80°C to -55°C range
  // Published MEDA daily max: -23°C to +5°C range (peak at perihelion)
  // Aphelion at Ls≈70 → cooler; Perihelion at Ls≈250 → warmer
  const tempAmpMin = 12; // °C seasonal amplitude for daily min
  const tempAmpMax = 14; // °C seasonal amplitude for daily max
  const perihelionOffset = Math.PI * 1.39; // Ls=250 perihelion

  const min_temp = Math.round(-67 + tempAmpMin * Math.cos(lsRad - perihelionOffset));
  const max_temp = Math.round(-15 + tempAmpMax * Math.cos(lsRad - perihelionOffset));
  const avg_temp = Math.round((min_temp + max_temp) / 2);
  const temperature_k = avg_temp + 273;

  // ── Atmospheric Pressure (CO₂ sublimation/condensation cycle) ──
  // Published InSight/REMS: 700–900 Pa seasonal range at low latitudes
  // Peak pressure near Ls≈260 (perihelion), minimum near Ls≈160 (aphelion cap max)
  const pressurePa = Math.round(780 + 90 * Math.cos(lsRad - Math.PI * 1.44));
  const pressure_hpa = Math.round(pressurePa / 100 * 100) / 100;

  // ── Wind Speed ──
  // Published MEDA: typical 0–20 m/s, higher during storm season (Ls 180–360)
  const windBase = 5.0;
  const windSeasonal = 7 * Math.abs(Math.sin(lsRad - Math.PI * 0.5));
  const wind_speed = Math.round((windBase + windSeasonal) * 10) / 10;

  // ── Dust Opacity (tau) ──
  // Global dust storm season: Ls 180–270 (perihelion season)
  // Typical clear tau: 0.4–0.6; Storm season can reach 8+
  const stormFraction = Math.max(0, Math.sin(lsRad - Math.PI * 0.95));
  const dust_tau = Math.round((0.45 + stormFraction * 0.85) * 100) / 100;
  const atmo_opacity = dustTauToOpacity(dust_tau);

  // ── Radiation ──
  // Published Curiosity RAD data: ~0.21–0.26 mSv/day surface dose
  // Slight solar modulation (higher at aphelion from GCR, lower at perihelion)
  const radiation_msv_day = Math.round((0.235 - 0.02 * Math.cos(lsRad - perihelionOffset)) * 1000) / 1000;

  return {
    min_temp,
    max_temp,
    avg_temp,
    temperature_k,
    pressure: pressurePa,
    pressure_hpa,
    wind_speed,
    atmo_opacity,
    dust_opacity: dust_tau,
    radiation_msv_day,
    season: getSeason(ls),
    ls: Math.round(ls),
    data_source: 'PHYSICS_MODEL_MEDA_CALIBRATED',
    data_note: 'Deterministic physics model calibrated against published MEDA/REMS seasonal data'
  };
};

// ── Public API ───────────────────────────────────────────────────────────────

// Get Mars weather for a Perseverance sol.
// Tries real APIs first, falls back to calibrated physics model.
export const getMarsWeather = async (sol) => {
  // 1. Try MAAS2 (Curiosity REMS real data)
  try {
    const data = await fetchMAAS2Weather(sol);
    if (data.avg_temp !== null && data.pressure !== null) return data;
  } catch (err) {
    console.warn('[MarsWeather] MAAS2 unavailable:', err.message);
  }

  // 2. Try InSight (for global pressure/temperature reference)
  try {
    const data = await fetchInSightWeather();
    if (data.avg_temp !== null) return data;
  } catch (err) {
    console.warn('[MarsWeather] InSight API unavailable:', err.message);
  }

  // 3. Calibrated physics model
  return physicsBasedWeather(sol);
};

// Generate weather data for a range of sols (used for telemetry charts).
// Returns an array of { sol, temperature_k, pressure_hpa, wind_speed, dust_opacity, radiation_msv_day }
export const getMarsWeatherRange = (startSol, endSol) => {
  const results = [];
  for (let sol = startSol; sol <= endSol; sol++) {
    const w = physicsBasedWeather(sol);
    results.push({
      sol,
      temperature_k: w.temperature_k,
      min_temp: w.min_temp,
      max_temp: w.max_temp,
      pressure_hpa: w.pressure_hpa,
      pressure: w.pressure,
      wind_speed: w.wind_speed,
      dust_opacity: w.dust_opacity,
      radiation_msv_day: w.radiation_msv_day,
      ls: w.ls,
      season: w.season
    });
  }
  return results;
};

export default { getMarsWeather, getMarsWeatherRange };
