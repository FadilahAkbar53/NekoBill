import L from 'leaflet';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export type MapTileStyle = 'earth' | 'voyager' | 'osm' | 'dark';

export const MAP_TILE_STYLE_LABELS: Record<MapTileStyle, string> = {
  earth: 'Satelit',
  voyager: 'Peta Bersih',
  osm: 'Jalan OSM',
  dark: 'Gelap'
};

/**
 * Adds a base tile layer group using 100% free, API-key-free public tiles:
 * - `earth`: Esri World Imagery + Esri Transportation & Place Boundaries
 * - `voyager`: OpenStreetMap HOT (clean bright street map with sharp road labels & buildings)
 * - `osm`: OpenStreetMap Standard (high-detail streets & local POIs)
 * - `dark`: Esri World Dark Gray Canvas + Reference labels
 */
export function createBaseTileLayerGroup(style: MapTileStyle, showLabels = true): L.LayerGroup {
  const group = L.layerGroup();

  if (style === 'earth') {
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
      maxNativeZoom: 18,
      maxZoom: 20
    }).addTo(group);

    if (showLabels) {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 18,
          maxZoom: 20,
          opacity: 0.9
        }
      ).addTo(group);

      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 18,
          maxZoom: 20,
          opacity: 0.95
        }
      ).addTo(group);
    }
    return group;
  }

  if (style === 'voyager') {
    L.tileLayer('https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> &copy; HOT',
      subdomains: 'abc',
      maxNativeZoom: 19,
      maxZoom: 20
    }).addTo(group);
    return group;
  }

  if (style === 'dark') {
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri',
      maxNativeZoom: 16,
      maxZoom: 20
    }).addTo(group);

    if (showLabels) {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        {
          maxNativeZoom: 16,
          maxZoom: 20,
          opacity: 1
        }
      ).addTo(group);
    }
    return group;
  }

  // Default: OpenStreetMap Standard (most detailed Indonesian street & alley names)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    maxNativeZoom: 19,
    maxZoom: 20
  }).addTo(group);

  return group;
}

// Default center: Bandung, Indonesia (neutral fallback when no node has coordinates yet)
export const DEFAULT_MAP_CENTER: GeoPoint = {
  lat: -6.9175,
  lng: 107.6191
};

export function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

/**
 * Generates a shareable OpenStreetMap link with marker pin.
 */
export function buildOsmShareUrl(lat: number, lng: number, zoom = 18): string {
  const latStr = lat.toFixed(6);
  const lngStr = lng.toFixed(6);
  return `https://www.openstreetmap.org/?mlat=${latStr}&mlon=${lngStr}#map=${zoom}/${latStr}/${lngStr}`;
}

export function isShortMapLink(raw: string): boolean {
  const text = raw.trim().toLowerCase();
  return (
    text.startsWith('https://maps.app.goo.gl/') ||
    text.startsWith('http://maps.app.goo.gl/') ||
    text.startsWith('https://goo.gl/maps/') ||
    text.startsWith('http://goo.gl/maps/') ||
    text.startsWith('https://osm.org/') ||
    text.startsWith('http://osm.org/')
  );
}

export interface ParsedCoordResult extends GeoPoint {
  precision: 'pin' | 'viewport';
  source: string;
}

function parseDmsToDecimal(raw: string): GeoPoint | null {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const m = decoded.match(
    /(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*["″]?\s*([NS])[\s,+]+(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*["″]?\s*([EW])/i
  );
  if (!m) return null;
  let lat = Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600;
  let lng = Number(m[5]) + Number(m[6]) / 60 + Number(m[7]) / 3600;
  if (m[4].toUpperCase() === 'S') lat = -lat;
  if (m[8].toUpperCase() === 'W') lng = -lng;
  if (isValidCoord(lat, lng)) {
    return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  }
  return null;
}

/**
 * Detailed coordinate parser returning both lat/lng and precision ('pin' vs 'viewport').
 * Priority favors exact dropped pins over camera viewport centers:
 * 1. Google Maps exact pin (!3dLAT!4dLNG)
 * 2. OpenStreetMap pin (?mlat=&mlon=)
 * 3. Google Maps path pin (/maps/search/LAT,+LNG or /maps/place/LAT,+LNG)
 * 4. Query param pin (?q= / ?ll= / ?query= / ?destination= / ?center=)
 * 5. DMS coordinates (7°03'04.4"S 107°45'18.5"E)
 * 6. Plain "lat, lng"
 * 7. OpenStreetMap hash (#map=z/lat/lng) -> viewport
 * 8. Google Maps camera (@lat,lng) -> viewport
 */
export function parseCoordinateDetailed(raw: string): ParsedCoordResult | null {
  const text = raw.trim();
  if (!text) return null;

  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    decoded = text;
  }

  const tryPair = (latRaw: string, lngRaw: string, precision: 'pin' | 'viewport', source: string): ParsedCoordResult | null => {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (isValidCoord(lat, lng)) {
      return {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        precision,
        source
      };
    }
    return null;
  };

  // 1. Google Maps exact pin (!8m2!3dLAT!4dLNG or !3dLAT!4dLNG)
  const gmDataExact = text.match(/!8m2!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i) ||
                      text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i);
  if (gmDataExact) {
    const p = tryPair(gmDataExact[1], gmDataExact[2], 'pin', 'Pin Google Maps');
    if (p) return p;
  }

  // 2. OSM mlat / mlon query params
  const mlatMatch = text.match(/[?&]mlat=(-?\d+(?:\.\d+)?)/i);
  const mlonMatch = text.match(/[?&]mlon=(-?\d+(?:\.\d+)?)/i);
  if (mlatMatch && mlonMatch) {
    const p = tryPair(mlatMatch[1], mlonMatch[1], 'pin', 'Pin OpenStreetMap');
    if (p) return p;
  }

  // 3. Google Maps path coordinates (/maps/search/LAT,+LNG or /maps/place/LAT,+LNG)
  const pathPin = decoded.match(/\/maps\/(?:search|place)\/\+?(-?\d+(?:\.\d+)?)\s*[,]\s*[+\s]*(-?\d+(?:\.\d+)?)/i);
  if (pathPin) {
    const p = tryPair(pathPin[1], pathPin[2], 'pin', 'Pin Google Maps');
    if (p) return p;
  }

  // 4. Query param ?q= / ?ll= / ?query= / ?destination= / ?center= (handles comma, +, space, %2C)
  const queryPairMatch = decoded.match(
    /[?&](?:q|ll|query|destination|center)=\+?(-?\d+(?:\.\d+)?)\s*[,]\s*[+\s]*(-?\d+(?:\.\d+)?)/i
  );
  if (queryPairMatch) {
    const p = tryPair(queryPairMatch[1], queryPairMatch[2], 'pin', 'Pin URL');
    if (p) return p;
  }

  // 5. DMS coordinates (e.g. 7°03'04.4"S 107°45'18.5"E)
  const dms = parseDmsToDecimal(decoded);
  if (dms) {
    return { ...dms, precision: 'pin', source: 'Koordinat DMS' };
  }

  // 6. Plain "lat, lng" or "lat lng"
  const plainMatch = text.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (plainMatch) {
    const p = tryPair(plainMatch[1], plainMatch[2], 'pin', 'Koordinat manual');
    if (p) return p;
  }

  // 7. OSM hash #map=zoom/lat/lng (viewport center)
  const osmHashMatch = text.match(/#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/i);
  if (osmHashMatch) {
    const p = tryPair(osmHashMatch[1], osmHashMatch[2], 'viewport', 'Pusat peta OSM');
    if (p) return p;
  }

  // 8. Google Maps viewport (@lat,lng) — ONLY fallback if no exact pin found
  const gmAtMatch = text.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (gmAtMatch) {
    const p = tryPair(gmAtMatch[1], gmAtMatch[2], 'viewport', 'Pusat layar Google Maps');
    if (p) return p;
  }

  return null;
}

/**
 * Simple helper returning { lat, lng } or null.
 */
export function parseCoordinateInput(raw: string): GeoPoint | null {
  const res = parseCoordinateDetailed(raw);
  return res ? { lat: res.lat, lng: res.lng } : null;
}

export function normalizeWaPhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return digits;
}

export function getCustomerStatusBadge(status?: string | null): { label: string; className: string } {
  switch (status) {
    case 'ACTIVE':
      return {
        label: 'Aktif',
        className: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
      };
    case 'ISOLATED':
      return {
        label: 'Terisolir',
        className: 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
      };
    case 'TERMINATED':
      return {
        label: 'Berhenti',
        className: 'bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 border-neutral-300 dark:border-neutral-600'
      };
    case 'SCHEDULED':
      return {
        label: 'Jadwal Pasang',
        className: 'bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
      };
    case 'SURVEY_PENDING':
    case 'PROSPECT':
    case 'WAITING_CONFIRMATION':
      return {
        label: 'Proses',
        className: 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
      };
    default:
      return {
        label: status || '-',
        className: 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
      };
  }
}
