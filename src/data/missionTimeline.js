// Mission Timeline Data Sources & Events
// Comprehensive Sol-based mission data for Perseverance rover
import { generateRealRoverPath } from './perseveranceWaypoints.js';
//
// Coordinate notes:
//   Landing site: 18.4447°N, 77.4508°E (exact — NASA official)
//   All other event coordinates: approximate from published NASA traverse maps.
//   Traverse direction: south into Séítah → northwest to ancient river delta (WEST of landing).
//
// Sources: NASA/JPL mission updates, Farley et al. (2022) Science, JPL traverse maps

// Mission phases and major events
export const MISSION_PHASES = {
  LANDING:      { name: 'Landing & Checkout',        color: '#4CAF50', sols: [0,   60]   },
  EXPLORATION:  { name: 'Crater Floor Exploration',  color: '#2196F3', sols: [61,  235]  },
  DELTA_APPROACH: { name: 'Delta Approach',          color: '#FF9800', sols: [236, 414]  },
  DELTA_CAMPAIGN: { name: 'Delta Campaign',          color: '#9C27B0', sols: [415, 707]  },
  SAMPLE_DEPOT: { name: 'Sample Depot Operations',   color: '#F44336', sols: [708, 900]  },
  CRATER_RIM:   { name: 'Crater Rim Exploration',    color: '#795548', sols: [901, 1700] }
};

// Detailed mission events with Sol-accurate data.
// Coordinates reflect the actual traverse: south from landing, then northwest to the delta.
// The ancient river delta (fan front) is ~2.5km WEST of the landing site (lower longitude).
export const MISSION_EVENTS = {
  0: {
    type: 'landing',
    title: 'Landing at Jezero Crater',
    description: 'Successfully landed in Jezero Crater using sky crane technology. Touchdown at Octavia E. Butler Landing Site.',
    coordinates: { lat: 18.4447, lon: 77.4508 }, // EXACT — NASA official
    significance: 'historic',
    cameras_active: ['navcam', 'hazcam'],
    science_objectives: ['Terrain assessment', 'System health checks']
  },

  3: {
    type: 'milestone',
    title: 'First Wheel Movement',
    description: 'First successful drive test — 6.5 meters. Perseverance proves its wheels work on Mars.',
    coordinates: { lat: 18.4446, lon: 77.4507 }, // ~6m from landing
    significance: 'medium',
    distance_driven: 6.5
  },

  18: {
    type: 'science',
    title: 'First Rock Analysis',
    description: 'PIXL and SHERLOC contact analysis of "Yeehgo" rock outcrop — first in-situ science.',
    coordinates: { lat: 18.4444, lon: 77.4506 },
    significance: 'high',
    samples: ['yeehgo_analysis'],
    instruments: ['PIXL', 'SHERLOC', 'SUPERCAM']
  },

  43: {
    type: 'companion',
    title: 'Ingenuity Helicopter Deployment',
    description: 'Ingenuity helicopter deployed from rover belly onto Wright Brothers Field airstrip.',
    coordinates: { lat: 18.4440, lon: 77.4499 }, // Rover drove SW to the airstrip
    significance: 'high',
    related_mission: 'Ingenuity Mars Helicopter'
  },

  58: {
    type: 'companion',
    title: 'Ingenuity First Flight',
    description: 'First powered controlled flight on another planet — 3m altitude, 39 seconds airborne.',
    coordinates: { lat: 18.4437, lon: 77.4496 }, // Wright Brothers Field
    significance: 'historic',
    flight_data: { altitude: 3, duration: 39, distance: 0 }
  },

  76: {
    type: 'sample',
    title: 'First Coring Attempt',
    description: 'First attempt at collecting core sample from "Roubion" rock. Rock was too crumbly — no sample retained.',
    coordinates: { lat: 18.4427, lon: 77.4486 }, // Moving south
    significance: 'high',
    outcome: 'No sample collected — rock was too crumbly'
  },

  190: {
    type: 'sample',
    title: 'First Successful Rock Core',
    description: 'Successfully cored and collected first rock sample from "Rochette" in South Séítah region.',
    coordinates: { lat: 18.4308, lon: 77.4497 }, // South Séítah — south of landing
    significance: 'historic',
    sample_name: 'Rochette',
    sample_number: 1
  },

  235: {
    type: 'milestone',
    title: 'One Earth Year on Mars',
    description: 'Completed one Earth year of surface operations. ~5.15 km driven, 6 samples collected, 21 Ingenuity flights witnessed.',
    coordinates: { lat: 18.4285, lon: 77.4502 }, // Deep South Séítah
    significance: 'high',
    stats: {
      distance_traveled: 5.15,  // NASA published km at one year
      samples_collected: 6,
      flights_witnessed: 21
    }
  },

  414: {
    type: 'exploration',
    title: 'Ancient River Delta Arrival',
    description: 'Reached Hawksbill Gap — the base of the ancient river delta fan front scarp, ~2.5km northwest of landing.',
    coordinates: { lat: 18.4470, lon: 77.4242 }, // Northwest of landing — delta front is WEST
    significance: 'high',
    geological_significance: 'Sedimentary fan deposits with highest potential for preserved biosignatures'
  },

  500: {
    type: 'sample',
    title: 'Wildcat Ridge — Delta Sediment Sample',
    description: 'Collected sedimentary rock core from "Wildcat Ridge" — possible ancient lakebed material with organic potential.',
    coordinates: { lat: 18.4535, lon: 77.4105 }, // Up the delta fan
    significance: 'high',
    sample_name: 'Wildcat Ridge',
    sample_number: 12,
    science_value: 'High potential for preserved organic matter in ancient lake sediments'
  },

  707: {
    type: 'milestone',
    title: 'Three Forks Sample Depot',
    description: 'Created sample depot at Three Forks — 10 titanium tubes deposited for future Mars Sample Return mission.',
    coordinates: { lat: 18.4448, lon: 77.4335 }, // Base of delta fan — returned down
    significance: 'historic',
    depot_samples: 10
  },

  900: {
    type: 'exploration',
    title: 'Crater Rim Ascent',
    description: 'Began ascending toward Jezero Crater rim — highest elevation in the mission so far.',
    coordinates: { lat: 18.4568, lon: 77.4005 }, // Northwest, climbing
    significance: 'high',
    elevation_gain: 200
  },

  1000: {
    type: 'milestone',
    title: 'Sol 1000 Achievement',
    description: '1000 sols of successful Mars surface operations — 24.97 km driven, 24 samples collected.',
    coordinates: { lat: 18.4615, lon: 77.3968 }, // Belva Crater region
    significance: 'historic',
    stats: {
      distance_traveled: 24.97, // NASA published
      samples_collected: 24,
      rock_analysis: 300,
      weather_reports: 1000
    }
  }
};

// Camera configurations for each rover
export const CAMERA_CONFIGS = {
  perseverance: {
    NAVCAM_LEFT: { name: 'Navigation Camera - Left', type: 'navigation', typical_count: 10 },
    NAVCAM_RIGHT: { name: 'Navigation Camera - Right', type: 'navigation', typical_count: 10 },
    MCZ_LEFT: { name: 'Mastcam-Z Left', type: 'science', typical_count: 5 },
    MCZ_RIGHT: { name: 'Mastcam-Z Right', type: 'science', typical_count: 5 },
    FRONT_HAZCAM_LEFT: { name: 'Front Hazard Camera - Left', type: 'engineering', typical_count: 2 },
    FRONT_HAZCAM_RIGHT: { name: 'Front Hazard Camera - Right', type: 'engineering', typical_count: 2 },
    REAR_HAZCAM_LEFT: { name: 'Rear Hazard Camera - Left', type: 'engineering', typical_count: 2 },
    REAR_HAZCAM_RIGHT: { name: 'Rear Hazard Camera - Right', type: 'engineering', typical_count: 2 },
    SKYCAM: { name: 'Sky Camera', type: 'atmospheric', typical_count: 1 }
  },
  curiosity: {
    NAVCAM_LEFT: { name: 'Navigation Camera - Left', type: 'navigation', typical_count: 8 },
    NAVCAM_RIGHT: { name: 'Navigation Camera - Right', type: 'navigation', typical_count: 8 },
    MAST: { name: 'Mast Camera', type: 'science', typical_count: 15 },
    CHEMCAM: { name: 'Chemistry and Camera Complex', type: 'science', typical_count: 3 },
    FRONT_HAZCAM_LEFT: { name: 'Front Hazard Camera - Left', type: 'engineering', typical_count: 2 },
    FRONT_HAZCAM_RIGHT: { name: 'Front Hazard Camera - Right', type: 'engineering', typical_count: 2 },
    REAR_HAZCAM_LEFT: { name: 'Rear Hazard Camera - Left', type: 'engineering', typical_count: 2 },
    REAR_HAZCAM_RIGHT: { name: 'Rear Hazard Camera - Right', type: 'engineering', typical_count: 2 }
  }
};

// Generate rover path coordinates using real published NASA traverse waypoints
export const generateRoverPath = (rover = 'perseverance', maxSol = 1000) => {
  return generateRealRoverPath(maxSol);
};

// Get mission events for specific sol range
export const getEventsForSolRange = (startSol, endSol) => {
  return Object.entries(MISSION_EVENTS)
    .filter(([sol]) => {
      const solNum = parseInt(sol);
      return solNum >= startSol && solNum <= endSol;
    })
    .map(([sol, event]) => ({ sol: parseInt(sol), ...event }))
    .sort((a, b) => a.sol - b.sol);
};

// Get current mission phase for a given sol
export const getMissionPhase = (sol) => {
  for (const [phase, data] of Object.entries(MISSION_PHASES)) {
    if (sol >= data.sols[0] && sol <= data.sols[1]) {
      return { phase, ...data };
    }
  }
  return { phase: 'UNKNOWN', name: 'Unknown Phase', color: '#666', sols: [sol, sol] };
};

// Convert Sol to Earth date (approximate)
export const solToEarthDate = (sol) => {
  const LANDING_DATE = new Date('2021-02-18T20:55:00Z'); // Perseverance landing
  const SOL_TO_EARTH_RATIO = 1.0274912517; // Mars sol is ~24h 37m
  const earthMilliseconds = sol * SOL_TO_EARTH_RATIO * 24 * 60 * 60 * 1000;
  return new Date(LANDING_DATE.getTime() + earthMilliseconds);
};

// Convert Earth date to Sol (approximate)
export const earthDateToSol = (earthDate) => {
  const LANDING_DATE = new Date('2021-02-18T20:55:00Z');
  const earthMilliseconds = earthDate.getTime() - LANDING_DATE.getTime();
  const SOL_TO_EARTH_RATIO = 1.0274912517;
  return Math.floor(earthMilliseconds / (SOL_TO_EARTH_RATIO * 24 * 60 * 60 * 1000));
};

export default {
  MISSION_PHASES,
  MISSION_EVENTS,
  CAMERA_CONFIGS,
  generateRoverPath,
  getEventsForSolRange,
  getMissionPhase,
  solToEarthDate,
  earthDateToSol
};