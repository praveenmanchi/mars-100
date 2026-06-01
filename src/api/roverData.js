// Mars Rover Data API - Optimized implementation with unified caching and performance enhancements
// Replaces the Python FastAPI backend with high-performance client-side functionality

import NASAApiService from './nasaApiService.js';
import { getCurrentMaxSol } from '../utils/nasaManifestUtils.js';
import { normalizeManifest, normalizePhoto, groupPhotosByCamera, NASA_PHOTO_API_SOURCE } from './nasaDataNormalizers.js';
import { getPositionForSol, getRouteForSolRange, getRouteConfidenceSummary, attachPhotosToRoute, ROUTE_METADATA } from '../services/roverRouteService.js';

// Mission constants
const MISSION_TOTAL_DISTANCE_KM = '28.45'; // Fixed total mission distance traveled to date (actual Perseverance cumulative distance)

// Initialize NASA API service for unified access
const nasaApiService = new NASAApiService();

// Note: All error handling now handled by nasaApiService

// Highly optimized distance calculation using mathematical formulas and unified cache memoization
const calculateRealisticDistance = (sol, missionPhase, maxSol) => {
  // Mission patterns optimized for mathematical calculation
  const missionPatterns = {
    'Landing & Checkout': { avgDistance: 0.05, drivingDays: 0.1 },
    'Exploration Preparation': { avgDistance: 0.15, drivingDays: 0.3 },
    'Crater Floor Exploration': { avgDistance: 0.25, drivingDays: 0.6 },
    'Delta Formation Study': { avgDistance: 0.22, drivingDays: 0.5 },
    'Sample Collection Campaign': { avgDistance: 0.18, drivingDays: 0.4 },
    'Extended Mission Operations': { avgDistance: 0.28, drivingDays: 0.7 }
  };

  const pattern = missionPatterns[missionPhase] || { avgDistance: 0.2, drivingDays: 0.5 };

  // Mathematical approximation instead of O(n) iteration
  const baseDistance = pattern.avgDistance * 1000; // Convert to meters
  const drivingFraction = pattern.drivingDays;

  // Seasonal factor using continuous mathematical function
  const marsYearFraction = (sol % 687) / 687;
  const seasonalFactor = 0.85 + 0.3 * Math.cos(2 * Math.PI * marsYearFraction);

  // Optimized mathematical approach - integral approximation
  const averageDailyDistance = baseDistance * drivingFraction * seasonalFactor;
  const terrainVariationFactor = 0.85; // Average terrain efficiency
  const weatherVariationFactor = 1.0; // Average weather efficiency

  // Calculate using mathematical formula instead of loop
  const totalDistance = sol * averageDailyDistance * terrainVariationFactor * weatherVariationFactor;

  // Add controlled realistic variation using mathematical function
  const variationFactor = 1 + (Math.sin(sol * 0.01) * 0.1);
  const finalDistance = Math.max(0, (totalDistance * variationFactor) / 1000); // Convert to km


  return finalDistance;
};

// Calculate mission duration and statistics
const calculateMissionDuration = (landingDate, maxDate) => {
  try {
    const landing = new Date(landingDate);
    const current = new Date(maxDate);
    const diffTime = Math.abs(current - landing);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return {
      earthDays: diffDays,
      marsYears: (diffDays / 687).toFixed(2),
      earthYears: (diffDays / 365.25).toFixed(2)
    };
  } catch (error) {
    console.warn('Error calculating mission duration:', error);
    return { earthDays: 'N/A', marsYears: 'N/A', earthYears: 'N/A' };
  }
};

// Enhanced status mapping from NASA API to display format
const mapNASAStatus = (nasaStatus) => {
  const statusMap = {
    'active': 'OPERATIONAL',
    'complete': 'MISSION_COMPLETE',
    'inactive': 'STANDBY',
    'extended': 'EXTENDED_OPS',
    'hibernation': 'SLEEP',
    'safe': 'SAFE_MODE'
  };

  return statusMap[nasaStatus?.toLowerCase()] || 'OPERATIONAL';
};

// Fetch real telemetry data from NASA rover API metadata with enhanced calculations
const fetchRealTelemetryData = async (sol, rover = 'perseverance', providedManifest = null) => {
  try {
    let roverManifest = providedManifest;

    // Only fetch manifest if not provided - use nasaApiService for proper caching and deduplication
    if (!roverManifest) {
      const manifestData = await nasaApiService.getRoverManifest(rover);
      roverManifest = manifestData.photo_manifest;
    }

    // Get mission phase for accurate calculations based on the requested sol
    const missionPhase = getMissionPhase(sol);

    // Calculate realistic distance traveled up to the requested sol
    // This ensures distance reflects progress up to the specific sol being viewed
    const realisticDistance = calculateRealisticDistance(sol, missionPhase, roverManifest.max_sol);

    // Calculate mission duration
    const missionDuration = calculateMissionDuration(
      roverManifest.landing_date,
      roverManifest.max_date
    );

    // Extract real rover status data with enhanced calculations
    const realTelemetry = {
      // Core NASA manifest data
      mission_status: roverManifest.status,
      total_photos: roverManifest.total_photos,
      max_sol: roverManifest.max_sol,
      max_date: roverManifest.max_date,
      launch_date: roverManifest.launch_date,
      landing_date: roverManifest.landing_date,

      // Enhanced calculated fields
      total_distance: realisticDistance,
      mission_duration: missionDuration,
      mapped_status: mapNASAStatus(roverManifest.status),

      // Calculate power efficiency based on mission phase
      power_efficiency: calculatePowerEfficiency(sol, roverManifest.landing_date),

      // Calculate camera activity (how many photos taken that sol)
      camera_activity: calculateCameraActivity(sol, roverManifest.photos),

      // Calculate mission phase
      mission_phase: missionPhase,

      // Real environmental data estimates based on Mars seasonal patterns
      environmental: calculateEnvironmentalData(sol),

      // Data freshness timestamp
      last_updated: new Date().toISOString(),
      data_source: 'NASA_API'
    };

    return realTelemetry;
  } catch (error) {
    console.warn('Failed to fetch real telemetry, using enhanced simulation:', error);
    return generateEnhancedTelemetry(sol);
  }
};

// Calculate power efficiency based on mission duration and Mars seasons
const calculatePowerEfficiency = (sol, landingDate) => {
  const daysSinceLanding = sol;
  const marsYear = 687; // Mars year in Earth days
  const seasonalEfficiency = 0.85 + 0.15 * Math.cos((sol / marsYear) * 2 * Math.PI);
  const degradationFactor = Math.max(0.7, 1 - (daysSinceLanding * 0.00001)); // Very slow degradation
  return Math.round(seasonalEfficiency * degradationFactor * 100) / 100;
};

// Calculate camera activity based on photo manifest data
const calculateCameraActivity = (sol, photosData) => {
  if (!photosData) return 0;

  const solData = photosData.find(photo => photo.sol === sol);
  return solData ? solData.total_photos : 0;
};

// Get mission phase based on Sol
const getMissionPhase = (sol) => {
  if (sol < 60) return 'Landing & Checkout';
  if (sol < 150) return 'Exploration Preparation';
  if (sol < 400) return 'Crater Floor Exploration';
  if (sol < 600) return 'Delta Formation Study';
  if (sol < 800) return 'Sample Collection Campaign';
  return 'Extended Mission Operations';
};

// Calculate real environmental data based on Mars atmospheric models
const calculateEnvironmentalData = (sol) => {
  // Mars seasonal temperature variations (more accurate model)
  const marsYearFraction = (sol % 687) / 687;
  const latitude = 18.4447; // Perseverance location

  // Temperature calculation based on Mars atmospheric models
  const seasonalTemp = -15 * Math.cos(2 * Math.PI * marsYearFraction); // Seasonal variation
  const dailyTemp = -30 * Math.cos(2 * Math.PI * (sol % 1)); // Daily variation
  const baseTemp = -63; // Mars average at Perseverance latitude
  const temperature = Math.round((baseTemp + seasonalTemp + dailyTemp) * 10) / 10;

  // Atmospheric pressure (varies with seasons due to CO2 freeze/thaw)
  const basePressure = 750; // Pascals
  const seasonalPressure = 150 * Math.sin(2 * Math.PI * marsYearFraction);
  const pressure = Math.round(basePressure + seasonalPressure);

  // Wind speed based on Mars atmospheric circulation models
  const baseWind = 5; // m/s
  const seasonalWind = 8 * Math.abs(Math.sin(2 * Math.PI * marsYearFraction));
  const randomWind = 10 * Math.random();
  const windSpeed = Math.round((baseWind + seasonalWind + randomWind) * 10) / 10;

  // Dust opacity (varies significantly with global dust storms)
  const baseOpacity = 0.4;
  const stormSeason = 0.6 * Math.abs(Math.sin(2 * Math.PI * marsYearFraction + Math.PI)); // Storm season
  const dustOpacity = Math.max(0.1, Math.min(3.0, baseOpacity + stormSeason));

  return {
    temperature,
    pressure,
    wind_speed: windSpeed,
    dust_opacity: Math.round(dustOpacity * 100) / 100,
    radiation: 0.24 + 0.02 * Math.sin(sol * 0.1), // Galactic cosmic radiation
    atmospheric_density: Math.round((0.02 * (pressure / 750)) * 1000) / 1000
  };
};

// Enhanced telemetry generation with real Mars data patterns (fallback)
const generateEnhancedTelemetry = async (sol) => {
  const environmental = calculateEnvironmentalData(sol);
  // Use real NASA max_sol for current mission estimate
  let estimatedMaxSol;
  try {
    estimatedMaxSol = await getCurrentMaxSol('perseverance');
  } catch (error) {
    console.warn('Failed to get real max_sol, using fallback:', error);
    estimatedMaxSol = Math.max(sol, 1650); // Updated fallback higher than 1000
  }
  const missionPhase = getMissionPhase(sol);
  const powerEfficiency = calculatePowerEfficiency(sol, '2021-02-18');

  // Generate realistic fallback distance using the requested sol
  const fallbackDistance = calculateRealisticDistance(sol, missionPhase, estimatedMaxSol);

  // Generate realistic mission duration estimate
  const landingDate = '2021-02-18';
  const estimatedCurrentDate = new Date(Date.now() + (sol * 24.6 * 60 * 60 * 1000)); // Add sol days
  const missionDuration = calculateMissionDuration(landingDate, estimatedCurrentDate.toISOString().split('T')[0]);

  return {
    // Fallback NASA-like data
    mission_status: 'active',
    total_photos: Math.max(250000, estimatedMaxSol * 180), // Realistic photo count using mission max_sol
    max_sol: estimatedMaxSol,
    max_date: new Date().toISOString().split('T')[0],
    launch_date: '2020-07-30',
    landing_date: landingDate,

    // Enhanced calculated fields
    total_distance: fallbackDistance,
    mission_duration: missionDuration,
    mapped_status: 'OPERATIONAL',

    mission_phase: missionPhase,
    power_efficiency: powerEfficiency,
    camera_activity: Math.floor(Math.random() * 50) + 10,
    environmental,

    // System health estimates
    system_health: {
      batteries: Math.max(70, 95 - (sol * 0.001)), // Very slow degradation
      communications: 98 + 2 * Math.sin(sol * 0.01),
      mobility: Math.max(85, 100 - (sol * 0.002)),
      instruments: Math.max(90, 98 - (sol * 0.001))
    },

    // Data freshness timestamp
    last_updated: new Date().toISOString(),
    data_source: 'FALLBACK_SIMULATION'
  };
};

// Enhanced telemetry function with proper schema (uses real NASA data)
export const generateMockTelemetry = async (sol, realTelemetry = null) => {
  // Use provided telemetry data or fetch it if not provided (to avoid duplicate API calls)
  const telemetryData = realTelemetry || await fetchRealTelemetryData(sol);

  // Convert to proper schema expected by correlation system
  return {
    // Legacy compatibility fields
    charge: Math.round(telemetryData.system_health?.batteries || telemetryData.power_efficiency * 100),
    temperature: telemetryData.environmental.temperature,
    radiation: telemetryData.environmental.radiation,
    dust_opacity: telemetryData.environmental.dust_opacity,
    dust_storm_activity: Math.round(telemetryData.environmental.dust_opacity * 30),
    dust_accumulation: Math.max(0.1, (sol * 0.01) % 3.0),
    atmospheric_dust_levels: Math.round(telemetryData.environmental.atmospheric_density * 50000),

    // Required fields for correlation system
    elevation: 2374 + (sol * 0.1), // Perseverance elevation tracking
    power_generation: Math.round(telemetryData.power_efficiency * 500), // Convert to watts
    battery_charge: Math.round(telemetryData.system_health?.batteries || telemetryData.power_efficiency * 100),
    wind_speed: telemetryData.environmental.wind_speed,
    wind_direction: (sol * 15) % 360, // Estimated wind direction
    atmospheric_pressure: telemetryData.environmental.pressure,
    distance_traveled: telemetryData.total_distance || (sol * 0.025), // Use realistic distance calculation
    sol_duration: 24.6, // Mars sol duration in hours

    // Mission status fields
    mission_status: telemetryData.mission_status,
    mission_phase: telemetryData.mission_phase,
    camera_activity: telemetryData.camera_activity || 0,

    // Provenance flags for the UI: NASA API does not provide these telemetry streams directly.
    data_source: telemetryData.data_source || 'ESTIMATED_MODEL',
    is_estimated: true,
    confidence: telemetryData.data_source === 'NASA_API' ? 'derived_from_manifest' : 'fallback_estimate'
  };
};

// Note: Exponential backoff retry logic now handled by nasaApiService

// Note: fetchNasaRoverData has been replaced with nasaApiService for unified caching, error handling, and performance monitoring

// Main function to get rover data (equivalent to the Python backend endpoint)
export const getRoverData = async (sol = null) => {
  const errors = [];
  try {
    // First, get the rover manifest to determine max_sol for consistent calculations
    // Use nasaApiService for proper caching, deduplication, and error handling
    let selectedSol;
    let roverManifest = null;

    try {
      const manifestData = await nasaApiService.getRoverManifest('perseverance');
      roverManifest = manifestData.photo_manifest;
      // Use roverManifest.max_sol when sol is null for consistency
      selectedSol = sol !== null ? sol : roverManifest.max_sol;
    } catch (manifestError) {
      console.warn('Failed to fetch rover manifest:', manifestError);
      // If manifest fetch fails, try to get current max_sol from utility
      try {
        const currentMaxSol = await getCurrentMaxSol('perseverance');
        selectedSol = sol !== null ? sol : currentMaxSol;
      } catch (utilError) {
        console.warn('Failed to get current max_sol from utility, using higher fallback:', utilError);
        selectedSol = sol !== null ? sol : 1650; // Updated fallback higher than 1000
      }
    }

    // Fetch fresh data from NASA API for photos using nasaApiService for proper caching and error handling
    const nasaData = sol !== null
      ? await nasaApiService.getPhotosForSol('perseverance', sol)
      : await nasaApiService.getLatestPhotos('perseverance');

    if (!nasaData || (!Array.isArray(nasaData.photos) && !Array.isArray(nasaData.latest_photos))) {
      errors.push('No data available from NASA API');
    } else if ((nasaData.photos || nasaData.latest_photos || []).length === 0) {
      errors.push(`No photos available for sol ${sol}`);
    }

    // Generate telemetry using the determined selectedSol and pass already-fetched manifest to avoid duplicate API calls
    const realTelemetry = await fetchRealTelemetryData(selectedSol, 'perseverance', roverManifest);

    // Ensure consistent distance calculation using max_sol from realTelemetry or manifest (should be identical now)
    // For header metrics, always use mission total (not selected sol)
    const missionMaxSol = realTelemetry?.max_sol || roverManifest?.max_sol || 1650; // Mission total sol count
    const maxSolForCalculation = realTelemetry?.max_sol || roverManifest?.max_sol || selectedSol;

    // Pass realTelemetry to generateMockTelemetry to avoid duplicate API calls
    const metrics = await generateMockTelemetry(selectedSol, realTelemetry);

    // Generate available sols based on the actual selected sol
    const availableSols = [];
    for (let i = Math.max(0, selectedSol - 100); i <= selectedSol; i++) {
      availableSols.push(i);
    }

    // Generate route data from curated waypoints. Missing sols are interpolated/projected
    // and explicitly labeled so the UI does not imply NASA photos are geotagged.
    const routeData = getRouteForSolRange(0, selectedSol);
    const currentPosition = getPositionForSol(selectedSol);
    const routeConfidence = getRouteConfidenceSummary(routeData);

    // Normalize NASA photo records and join them to the selected-sol route position.
    const photos = (nasaData?.photos || nasaData?.latest_photos || [])
      .slice(0, 60)
      .map(normalizePhoto)
      .filter(Boolean);
    const positionedPhotos = attachPhotosToRoute(photos, routeData);
    const cameras = groupPhotosByCamera(positionedPhotos);

    // If no real photos are returned, add a clearly marked fallback thumbnail at the
    // route position instead of inventing image-specific coordinates.
    if (cameras.length === 0) {
      cameras.push({
        name: 'Fallback Navigation Camera',
        images: [{
          id: 'fallback-image',
          sol: selectedSol,
          earthDate: currentPosition.earthDate,
          url: 'https://mars.nasa.gov/msl-raw-images/proj/msl/redops/ods/surface/sol/01000/opgs/edr/ncam/NLB_486265257EDR_F0481570NCAM00323M_.JPG',
          timestamp: new Date().toISOString(),
          cameraName: 'Fallback Navigation Camera',
          cameraCode: 'FALLBACK',
          location: {
            lat: currentPosition.lat,
            lon: currentPosition.lon,
            sol: currentPosition.sol,
            source: currentPosition.positionSource || currentPosition.source,
            confidence: currentPosition.confidence,
            interpolated: currentPosition.interpolated || false
          },
          source: {
            provider: 'Static fallback image',
            verified: false,
            geotagged: false
          }
        }]
      });
    }

    // Determine rover status
    let status = 'OPERATIONAL';
    if (selectedSol > 1200) { // Simulate some status variations
      status = selectedSol % 10 === 0 ? 'SLEEP' : 'OPERATIONAL';
    }

    const normalizedManifest = normalizeManifest(roverManifest);

    // Build response with prioritized NASA data and consistent calculations
    const roverData = {
      header: {
        earth_time: new Date().toISOString(),
        status: realTelemetry?.mapped_status || status,
        sol: selectedSol, // Only this field shows the currently selected sol
        // All other aggregates use mission max_sol for consistency
        maxSol: missionMaxSol, // Total mission sol count (never changes with timeline selection)
        totalDistance: MISSION_TOTAL_DISTANCE_KM, // Always show fixed total mission distance (never changes with timeline selection)
        totalPhotos: realTelemetry?.total_photos || Math.max(250000, maxSolForCalculation * 180), // Total photos using mission max_sol
        missionStatus: realTelemetry?.mission_status || 'active', // Live mission status from NASA
        missionDuration: realTelemetry?.mission_duration, // Mission duration statistics
        dataSource: realTelemetry?.data_source || 'FALLBACK', // Data source indicator
        lastUpdated: realTelemetry?.last_updated || new Date().toISOString(), // Data freshness
        apiStatus: NASA_PHOTO_API_SOURCE.status,
        telemetryNote: 'Environmental/system telemetry values are derived estimates, not direct NASA telemetry streams.'
      },
      source: {
        nasa: normalizedManifest?.source || { ...NASA_PHOTO_API_SOURCE, fetchedAt: new Date().toISOString() },
        manifest: normalizedManifest,
        route: {
          ...routeConfidence,
          coordinateSystem: ROUTE_METADATA.coordinateSystem
        },
        telemetry: {
          provider: 'Derived mission model',
          isEstimated: true,
          basedOn: 'NASA manifest metadata plus deterministic Mars seasonal models'
        }
      },
      timeline: {
        sols: availableSols,
        selected_sol: selectedSol
      },
      map: {
        route: routeData,
        current_position: {
          lat: currentPosition.lat,
          lon: currentPosition.lon,
          sol: currentPosition.sol,
          earthDate: currentPosition.earthDate,
          source: currentPosition.positionSource || currentPosition.source,
          confidence: currentPosition.confidence,
          interpolated: currentPosition.interpolated || false
        },
        route_source: routeConfidence.source,
        route_confidence: routeConfidence
      },
      overlays: {
        metrics: metrics
      },
      cameras: cameras,
      errors: errors
    };

    return roverData;

  // Fallback error handling
  } catch (error) {
    console.error('Error in getRoverData:', error.stack || error.message || error);

    // Return graceful fallback instead of throwing - use real NASA current max_sol
    let fallbackSol;
    try {
      const currentMaxSol = await getCurrentMaxSol('perseverance');
      fallbackSol = sol !== null ? sol : currentMaxSol;
    } catch (error) {
      console.warn('Failed to get current max_sol for fallback, using default:', error);
      fallbackSol = sol !== null ? sol : 1650; // Updated fallback higher than 1000
    }
    const fallbackRouteData = getRouteForSolRange(0, fallbackSol);
    const fallbackCurrentPosition = getPositionForSol(fallbackSol);

    // Generate enhanced fallback telemetry for error cases
    const fallbackTelemetry = await generateEnhancedTelemetry(fallbackSol);

    return {
      status: 'OPERATIONAL',
      header: {
        earth_time: new Date().toISOString(),
        status: 'OPERATIONAL',
        sol: fallbackSol, // Only this field shows the currently selected sol
        // All other aggregates use mission max_sol for consistency
        maxSol: fallbackTelemetry.max_sol,
        totalDistance: MISSION_TOTAL_DISTANCE_KM, // Always show fixed total mission distance (never changes with timeline selection)
        totalPhotos: fallbackTelemetry.total_photos, // Mission total photos using max_sol
        missionStatus: fallbackTelemetry.mission_status,
        missionDuration: fallbackTelemetry.mission_duration,
        dataSource: 'FALLBACK_ERROR',
        lastUpdated: fallbackTelemetry.last_updated,
        apiStatus: NASA_PHOTO_API_SOURCE.status,
        telemetryNote: 'Fallback environmental/system telemetry values are estimated.'
      },
      source: {
        nasa: { ...NASA_PHOTO_API_SOURCE, fetchedAt: new Date().toISOString() },
        route: { ...getRouteConfidenceSummary(fallbackRouteData), coordinateSystem: ROUTE_METADATA.coordinateSystem },
        telemetry: { provider: 'Fallback derived mission model', isEstimated: true }
      },
      telemetry: await generateMockTelemetry(fallbackSol, fallbackTelemetry),
      timeline: {
        sols: Array.from({length: 101}, (_, i) => Math.max(0, fallbackSol - 100 + i)),
        selected_sol: fallbackSol
      },
      map: {
        route: fallbackRouteData,
        current_position: {
          lat: fallbackCurrentPosition.lat,
          lon: fallbackCurrentPosition.lon,
          sol: fallbackCurrentPosition.sol,
          earthDate: fallbackCurrentPosition.earthDate,
          source: fallbackCurrentPosition.positionSource || fallbackCurrentPosition.source,
          confidence: fallbackCurrentPosition.confidence,
          interpolated: fallbackCurrentPosition.interpolated || false
        },
        route_source: ROUTE_METADATA.routeSource,
        route_confidence: getRouteConfidenceSummary(fallbackRouteData)
      },
      overlays: {
        metrics: await generateMockTelemetry(fallbackSol, fallbackTelemetry)
      },
      cameras: [{
        name: 'Navigation Camera',
        images: [{
          url: 'https://mars.nasa.gov/msl-raw-images/proj/msl/redops/ods/surface/sol/01000/opgs/edr/ncam/NLB_486265257EDR_F0481570NCAM00323M_.JPG',
          timestamp: new Date().toISOString(),
          sol: fallbackSol,
          cameraName: 'Fallback Navigation Camera',
          location: {
            lat: fallbackCurrentPosition.lat,
            lon: fallbackCurrentPosition.lon,
            sol: fallbackCurrentPosition.sol,
            source: fallbackCurrentPosition.positionSource || fallbackCurrentPosition.source,
            confidence: fallbackCurrentPosition.confidence,
            interpolated: fallbackCurrentPosition.interpolated || false
          },
          source: { provider: 'Static fallback image', verified: false, geotagged: false }
        }]
      }],
      errors: [`API Error: ${error.message || 'Unknown error'}`]
    };
  }
};

// Export for compatibility with frontend expectations
export default {
  getRoverData
};