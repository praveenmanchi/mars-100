export const NASA_PHOTO_API_SOURCE = {
  provider: 'NASA Mars Rover Photos API',
  status: 'archived',
  verifiedFields: ['photo id', 'sol', 'earth date', 'camera metadata', 'image URL', 'rover manifest metadata'],
  caveat: 'Photo records do not include rover latitude/longitude; map placement is joined by sol to a curated/interpolated route.'
};

export const normalizeManifest = (manifest) => {
  if (!manifest) return null;

  return {
    rover: manifest.name || 'Perseverance',
    landingDate: manifest.landing_date,
    launchDate: manifest.launch_date,
    status: manifest.status,
    maxSol: manifest.max_sol,
    maxDate: manifest.max_date,
    totalPhotos: manifest.total_photos,
    photosBySol: Array.isArray(manifest.photos) ? manifest.photos.map((entry) => ({
      sol: entry.sol,
      earthDate: entry.earth_date,
      totalPhotos: entry.total_photos,
      cameras: entry.cameras || []
    })) : [],
    source: {
      ...NASA_PHOTO_API_SOURCE,
      fetchedAt: new Date().toISOString()
    }
  };
};

export const normalizePhoto = (photo) => {
  if (!photo) return null;

  return {
    id: photo.id,
    sol: photo.sol,
    earthDate: photo.earth_date,
    url: photo.img_src,
    cameraCode: photo.camera?.name || 'UNKNOWN',
    cameraName: photo.camera?.full_name || photo.camera?.name || 'Unknown Camera',
    rover: {
      id: photo.rover?.id,
      name: photo.rover?.name,
      status: photo.rover?.status,
      landingDate: photo.rover?.landing_date,
      launchDate: photo.rover?.launch_date
    },
    timestamp: photo.earth_date ? `${photo.earth_date}T12:00:00Z` : new Date().toISOString(),
    source: {
      provider: NASA_PHOTO_API_SOURCE.provider,
      status: NASA_PHOTO_API_SOURCE.status,
      verified: true,
      geotagged: false
    }
  };
};

export const groupPhotosByCamera = (photos) => {
  const groups = photos
    .filter((photo) => photo && photo.url && photo.cameraName)
    .reduce((cameraGroups, photo) => {
      if (!cameraGroups[photo.cameraName]) {
        cameraGroups[photo.cameraName] = [];
      }

      cameraGroups[photo.cameraName].push({
        ...photo,
        local_time: photo.timestamp,
        img_src: photo.url
      });

      return cameraGroups;
    }, {});

  return Object.entries(groups).map(([name, images]) => ({ name, images }));
};

export default {
  NASA_PHOTO_API_SOURCE,
  normalizeManifest,
  normalizePhoto,
  groupPhotosByCamera
};
