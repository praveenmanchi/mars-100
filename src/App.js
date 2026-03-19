import React, { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';
import TelemetryDetailModal from './components/TelemetryDetailModal';
import NASACameraGallery from './components/NASACameraGallery';
import AdvancedMissionTimeline from './components/AdvancedMissionTimeline';
import NASAMarsMap from './components/NASAMarsMap';
import { SkeletonLoader, TelemetryCardSkeleton, MapSkeleton, ImageSkeleton } from './components/SkeletonLoaders';
import NASANotifications from './components/NASANotifications';
import LoadingScreen from './components/common/LoadingScreen';
import ErrorScreen from './components/common/ErrorScreen';
import Header from './components/layout/Header';
import TelemetryPanel from './components/telemetry/TelemetryPanel';

import './animations.css';
import { getRoverData } from './api/roverData';
import { getMarsWeatherRange } from './api/marsWeatherService';
import { getDistanceForSol as getRoverDistanceForSol } from './data/perseveranceWaypoints';
import AdvancedFeaturesOverlay from './components/AdvancedFeaturesOverlay';
import unifiedCache from './api/unifiedCacheSystem.js';

// Live update interval for real-time data refreshing (30 seconds)
const LIVE_UPDATE_INTERVAL = 30000;

// Performance monitoring for App-level operations
const appPerformanceMetrics = {
  renderTime: [],
  dataFetchTime: [],
  cacheHits: 0,
  cacheMisses: 0,
  errors: 0
};






// Main App with Real-time Updates
function App() {
  const [roverData, setRoverData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedSol, setSelectedSol] = useState(null);
  const [lastUpdateTime, setLastUpdateTime] = useState(null);
  const [isLiveMode, setIsLiveMode] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [telemetryMode, setTelemetryMode] = useState('vertical'); // 'vertical' or 'horizontal'
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [telemetryGroup, setTelemetryGroup] = useState('all'); // 'all', 'environmental', 'systems', 'atmospheric'
  const [mapZoomLevel, setMapZoomLevel] = useState(1);
  const [mapZoomMemory, setMapZoomMemory] = useState({});
  
  // Modal state management
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTelemetryData, setModalTelemetryData] = useState(null);
  const [modalTelemetryType, setModalTelemetryType] = useState(null);
  
  // Handle telemetry card click to open modal
  const handleTelemetryCardClick = (telemetryData, telemetryType) => {
    setModalTelemetryData(telemetryData);
    setModalTelemetryType(telemetryType);
    setModalOpen(true);
  };
  
  // Handle modal close
  const handleModalClose = () => {
    setModalOpen(false);
    setModalTelemetryData(null);
    setModalTelemetryType(null);
  };
  
  // Optimized data fetching with unified cache and performance monitoring
  const fetchRoverData = useCallback(async (sol = null, forceRefresh = false) => {
    const startTime = Date.now();
    
    try {
      setLoading(true);
      const cacheKey = `rover-data-${sol || 'latest'}`;
      
      // Use unified cache with automatic request deduplication
      let response;
      if (forceRefresh) {
        // Force refresh: clear cache and fetch new data
        unifiedCache.invalidate(cacheKey);
        response = await getRoverData(sol);
        appPerformanceMetrics.cacheMisses++;
      } else {
        // Check unified cache first
        const cached = unifiedCache.get(cacheKey);
        if (cached) {
          response = cached;
          appPerformanceMetrics.cacheHits++;
        } else {
          response = await getRoverData(sol);
          appPerformanceMetrics.cacheMisses++;
        }
      }
      
      setRoverData(response);
      setSelectedSol(response.header.sol);
      setError(null);
      setLastUpdateTime(new Date());
      
      // Record performance metrics
      const fetchTime = Date.now() - startTime;
      appPerformanceMetrics.dataFetchTime.push({
        timestamp: Date.now(),
        duration: fetchTime,
        sol,
        cacheHit: !!unifiedCache.get(cacheKey)
      });
      
    } catch (err) {
      console.error('Error fetching rover data:', err);
      setError('Failed to load Mars rover data - Connection issues or rate limiting');
      appPerformanceMetrics.errors++;
    } finally {
      setLoading(false);
    }
  }, []);
  
  // Auto-refresh for live mode
  useEffect(() => {
    if (!isLiveMode) return;
    const interval = setInterval(() => {
      fetchRoverData(selectedSol, true); // Force refresh for live data
    }, LIVE_UPDATE_INTERVAL);
    return () => clearInterval(interval);
  }, [selectedSol, isLiveMode, fetchRoverData]);
  
  const handleSolChange = useCallback((newSol, forceRefresh = false) => {
    if (newSol !== selectedSol) {
      // Save current zoom level for the current SOL
      if (selectedSol !== null) {
        setMapZoomMemory(prev => ({
          ...prev,
          [selectedSol]: mapZoomLevel
        }));
      }
      
      // Restore zoom level for the new SOL
      const savedZoom = mapZoomMemory[newSol];
      if (savedZoom) {
        setMapZoomLevel(savedZoom);
      }
      
      fetchRoverData(newSol, forceRefresh);
    }
  }, [selectedSol, fetchRoverData, mapZoomLevel, mapZoomMemory]);
  
  const handleLocationClick = useCallback((location) => {
    // Handle location click interaction
  }, []);
  
  const handleNotificationDismiss = useCallback((index) => {
    setNotifications(prev => prev.filter((_, i) => i !== index));
  }, []);
  
  // Map zoom controls
  const handleZoomIn = useCallback(() => {
    setMapZoomLevel(prev => Math.min(prev * 1.2, 3));
  }, []);
  
  const handleZoomOut = useCallback(() => {
    setMapZoomLevel(prev => Math.max(prev / 1.2, 0.5));
  }, []);
  
  const handleResetZoom = useCallback(() => {
    setMapZoomLevel(1);
  }, []);
  
  // Generate telemetry chart data using real physics-based Mars weather model.
  // Data is deterministic (sol-based) — no random noise. Values match published MEDA ranges.
  const weatherRange = React.useMemo(() => {
    const startSol = Math.max(0, (selectedSol || 0) - 49);
    const endSol = selectedSol || 0;
    return getMarsWeatherRange(startSol, endSol);
  }, [selectedSol]);

  // Temperature in Kelvin (as expected by TelemetryPanel — 203K ≈ -70°C Mars average)
  const tempData = React.useMemo(
    () => weatherRange.map(w => w.temperature_k),
    [weatherRange]
  );
  // Wind speed in m/s
  const windData = React.useMemo(
    () => weatherRange.map(w => w.wind_speed),
    [weatherRange]
  );
  // Radiation in mSv/day scaled to match display (×1000 for μSv display)
  const radiationData = React.useMemo(
    () => weatherRange.map(w => Math.round(w.radiation_msv_day * 1000 * 10) / 10),
    [weatherRange]
  );
  // Distance: cumulative odometry values for the sol range
  const distanceData = React.useMemo(() => {
    const startSol = Math.max(0, (selectedSol || 0) - 49);
    return Array.from({ length: weatherRange.length }, (_, i) =>
      getRoverDistanceForSol(startSol + i)
    );
  }, [weatherRange, selectedSol]);
  // Dust opacity (tau) scaled to 0-300 range matching display
  const dustData = React.useMemo(
    () => weatherRange.map(w => Math.round(w.dust_opacity * 150)),
    [weatherRange]
  );
  // Battery health — slow degradation model (no random, starts at 100%)
  const batteryData = React.useMemo(() => {
    const startSol = Math.max(0, (selectedSol || 0) - 49);
    return Array.from({ length: weatherRange.length }, (_, i) =>
      Math.round(Math.max(70, 97 - (startSol + i) * 0.006) * 10) / 10
    );
  }, [weatherRange, selectedSol]);
  // Power generation in W — seasonal solar irradiance model
  const powerData = React.useMemo(
    () => weatherRange.map(w => {
      // Mars solar power peaks at perihelion (Ls≈250), dips at aphelion (Ls≈70)
      const lsRad = (w.ls * Math.PI) / 180;
      return Math.round(380 + 60 * Math.cos(lsRad - Math.PI * 1.39));
    }),
    [weatherRange]
  );
  // Atmospheric pressure in hPa (Mars ~6-9 hPa ≈ 600-900 Pa)
  const pressureData = React.useMemo(
    () => weatherRange.map(w => w.pressure_hpa),
    [weatherRange]
  );
  // Communications link quality — based on Earth-Mars distance cycle (~780 days)
  const commData = React.useMemo(() => {
    const startSol = Math.max(0, (selectedSol || 0) - 49);
    return Array.from({ length: weatherRange.length }, (_, i) => {
      const sol = startSol + i;
      // Earth-Mars synodic period ≈ 780 days ≈ 759 sols; opposition gives best signal
      const synodicFrac = (sol % 759) / 759;
      return Math.round((88 + 10 * Math.cos(synodicFrac * 2 * Math.PI)) * 10) / 10;
    });
  }, [weatherRange, selectedSol]);

  useEffect(() => {
    fetchRoverData();
  }, [fetchRoverData]);
  
  // Conditional returns AFTER all hooks
  if (loading) {
    return <LoadingScreen />;
  }
  
  if (error) {
    return <ErrorScreen error={error} onRetry={() => fetchRoverData()} />;
  }
  
  if (!roverData) return null;
  
  // Create telemetryData object to pass all data arrays
  const telemetryData = {
    tempData,
    windData,
    radiationData,
    distanceData,
    dustData,
    batteryData,
    powerData,
    pressureData,
    commData
  };
  
  return (
    <div className="nasa-app">
      {/* Real-time Notifications */}
      <NASANotifications 
        notifications={notifications} 
        onDismiss={handleNotificationDismiss} 
      />
      

      
      {/* NASA Header with Real-time Status */}
      <Header roverData={roverData} />

      {/* Main Interface */}
      <div className="nasa-main">
        {/* Left Panel - Enhanced Telemetry */}
        <TelemetryPanel
          leftPanelCollapsed={leftPanelCollapsed}
          telemetryMode={telemetryMode}
          isLiveMode={isLiveMode}
          telemetryGroup={telemetryGroup}
          setTelemetryGroup={setTelemetryGroup}
          handleTelemetryCardClick={handleTelemetryCardClick}
          telemetryData={telemetryData}
          roverData={roverData}
          loading={loading}
        />

        {/* Center Panel - NASA Mars Map */}
        <div className="nasa-center-panel">
          <div className="map-header">
            <div className="map-info">
              <div className="map-title">SURFACE OPERATIONS MAP</div>
              <div className="map-coordinates">
                {roverData?.map?.current_position?.lat?.toFixed(4) || '0.0000'}°N, {roverData?.map?.current_position?.lon?.toFixed(4) || '0.0000'}°E | Elevation: 4559 M
              </div>
            </div>
          </div>
          
          {loading ? (
            <MapSkeleton />
          ) : (
            <NASAMarsMap 
              route={roverData.map.route}
              currentPosition={roverData.map.current_position}
              selectedSol={selectedSol}
              onLocationClick={handleLocationClick}
              zoomLevel={mapZoomLevel}
            />
          )}
          
          {/* Map Zoom Controls */}
          {/* {!loading && (
            <div className="map-zoom-controls">
              <button className="zoom-btn" onClick={handleZoomIn} title="Zoom In">
                +
              </button>
              <button className="zoom-btn" onClick={handleResetZoom} title="Reset Zoom">
                ⌂
              </button>
              <button className="zoom-btn" onClick={handleZoomOut} title="Zoom Out">
                −
              </button>
              <div className="zoom-level">
                {Math.round(mapZoomLevel * 100)}%
              </div>
            </div>
          )} */}
        </div>

        {/* Right Panel - Camera Systems */}
        <div className={`nasa-right-panel ${rightPanelCollapsed ? 'collapsed' : ''}`}>
          {loading ? (
            <div className="nasa-camera-section">
              <div className="section-header">
                <h3>CAMERA SYSTEMS</h3>
                <div className="image-count">Loading...</div>
              </div>
              <div className="nasa-camera-grid-enhanced">
                <ImageSkeleton />
                <ImageSkeleton />
                <ImageSkeleton />
                <ImageSkeleton />
                <ImageSkeleton />
                <ImageSkeleton />
              </div>
            </div>
          ) : (
            <NASACameraGallery cameras={roverData.cameras} />
          )}
        </div>
      </div>

      {/* ADVANCED MISSION TIMELINE - Fixed Bottom */}
      <div className="nasa-timeline-container">
        <AdvancedMissionTimeline 
          sols={roverData.timeline.sols}
          selectedSol={selectedSol}
          onSolChange={handleSolChange}
        />
      </div>

      {/* ADVANCED FEATURES OVERLAY */}
      <AdvancedFeaturesOverlay 
        roverData={roverData}
        selectedSol={selectedSol}
        onSolChange={handleSolChange}
      />
      
      {/* Attribution Footer */}
      <div className="attribution-footer" style={{
        position: 'fixed',
        bottom: '10px',
        right: '20px',
        fontSize: '12px',
        color: '#64748b',
        fontFamily: '"Orbitron", monospace',
        zIndex: 10
      }}>
        <a 
          href="https://www.linkedin.com/in/praveenmanchi/" 
          target="_blank" 
          rel="noopener noreferrer"
          style={{
            color: '#3b82f6',
            textDecoration: 'none',
            opacity: 0.8
          }}
        >
          Created by Praveen Manchi
        </a>
      </div>
      
      {/* Telemetry Detail Modal */}
      <TelemetryDetailModal 
        isOpen={modalOpen}
        onClose={handleModalClose}
        telemetryData={modalTelemetryData}
        telemetryType={modalTelemetryType}
        roverData={roverData}
      />
    </div>
  );
}

export default App;