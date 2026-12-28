import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  Link2,
  MapPin,
  Trash2
} from 'lucide-react';
import { api } from '../../lib/api';
import {
  DEFAULT_MAP_CENTER,
  MapTileStyle,
  buildOsmShareUrl,
  createBaseTileLayerGroup,
  formatCoords,
  isShortMapLink,
  isValidCoord,
  parseCoordinateDetailed
} from './mapUtils';

interface CoordinatePickerProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (coords: { latitude: number | null; longitude: number | null }) => void;
  markerColor?: 'blue' | 'orange';
  label?: string;
}

function createPickerIcon(color: 'blue' | 'orange') {
  const bg = color === 'blue' ? '#2563EB' : '#FC4C13';
  return L.divIcon({
    className: 'nekobill-picker-pin',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${bg};border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
}

export const CoordinatePicker: React.FC<CoordinatePickerProps> = ({
  latitude,
  longitude,
  onChange,
  markerColor = 'orange',
  label = 'Titik Koordinat Peta (Opsional)'
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [tileStyle, setTileStyle] = useState<MapTileStyle>('earth');
  const [pasteInput, setPasteInput] = useState('');
  const [resolvingLink, setResolvingLink] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);
  const [hintSuccess, setHintSuccess] = useState<string | null>(null);

  const hasCoords = isValidCoord(latitude, longitude);

  // Initialize Leaflet picker map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter = isValidCoord(latitude, longitude)
      ? [latitude, longitude]
      : [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter as L.LatLngExpression,
      zoom: isValidCoord(latitude, longitude) ? 17 : 12,
      maxZoom: 20,
      zoomControl: true
    });

    tileGroupRef.current = createBaseTileLayerGroup(tileStyle, true).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      setHintError(null);
      onChangeRef.current({
        latitude: Number(e.latlng.lat.toFixed(6)),
        longitude: Number(e.latlng.lng.toFixed(6))
      });
    });

    mapRef.current = map;

    // Ensure proper sizing inside animated/mounted modal
    const timer = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileGroupRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Switch tile style (Satelit / Jalan) inside picker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileGroupRef.current) {
      tileGroupRef.current.remove();
    }
    tileGroupRef.current = createBaseTileLayerGroup(tileStyle, true).addTo(map);
  }, [tileStyle]);

  // Sync marker position with latitude/longitude props
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (hasCoords && latitude !== null && longitude !== null) {
      const latLng: L.LatLngExpression = [latitude, longitude];
      if (!markerRef.current) {
        const marker = L.marker(latLng, {
          draggable: true,
          icon: createPickerIcon(markerColor)
        }).addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          setHintError(null);
          onChangeRef.current({
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6))
          });
        });

        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng(latLng);
        markerRef.current.setIcon(createPickerIcon(markerColor));
      }
      map.setView(latLng, Math.max(map.getZoom(), 16), { animate: true });
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [latitude, longitude, hasCoords, markerColor]);

  const applyCoordinateText = async (rawValue: string, autoClearOnSuccess = true) => {
    const text = rawValue.trim();
    if (!text) return;

    setHintError(null);
    setHintSuccess(null);

    // 1. Direct instant extraction (exact dropped pin prioritized over camera viewport)
    const parsed = parseCoordinateDetailed(text);
    if (parsed) {
      onChange({ latitude: parsed.lat, longitude: parsed.lng });
      if (parsed.precision === 'viewport') {
        setHintSuccess(
          `Koordinat diambil dari ${parsed.source} (${formatCoords(parsed.lat, parsed.lng)}) — mungkin meleset beberapa meter dari pin asli, silakan geser pin jika perlu.`
        );
      } else {
        setHintSuccess(`Pin akurat diterapkan (${parsed.source}): ${formatCoords(parsed.lat, parsed.lng)}`);
      }
      if (autoClearOnSuccess) setPasteInput('');
      return;
    }

    // 2. Short link resolver (maps.app.goo.gl / goo.gl/maps / osm.org) via backend
    if (isShortMapLink(text)) {
      setResolvingLink(true);
      try {
        const res = await api.post('/network/resolve-map-link', { url: text });
        const lat = Number(res.data?.data?.latitude);
        const lng = Number(res.data?.data?.longitude);
        const precision = res.data?.data?.precision;
        const source = res.data?.data?.source || 'link peta';
        if (isValidCoord(lat, lng)) {
          onChange({ latitude: lat, longitude: lng });
          if (precision === 'viewport') {
            setHintSuccess(
              `Koordinat diambil dari ${source} (${formatCoords(lat, lng)}) — silakan geser pin sedikit agar tepat di titik lokasi.`
            );
          } else {
            setHintSuccess(`Pin akurat berhasil diambil (${source}): ${formatCoords(lat, lng)}`);
          }
          if (autoClearOnSuccess) setPasteInput('');
          return;
        }
        setHintError('Koordinat tidak ditemukan di dalam link tersebut.');
      } catch (err: any) {
        setHintError(
          err?.response?.data?.message ||
            'Gagal mengurai link pendek peta. Silakan buka link di browser lalu salin URL lengkapnya.'
        );
      } finally {
        setResolvingLink(false);
      }
      return;
    }

    setHintError('Format tidak dikenali. Tempel link Google Maps (termasuk maps.app.goo.gl), OpenStreetMap, DMS, atau "lat, lng".');
  };

  const handleApplyPaste = () => {
    void applyCoordinateText(pasteInput, true);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setHintError('Browser ini tidak mendukung fitur lokasi GPS.');
      return;
    }
    setHintError(null);
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6))
        });
        setGpsLoading(false);
      },
      () => {
        setHintError('Tidak dapat mengambil lokasi GPS. Pastikan izin lokasi diaktifkan.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCopyShareLink = async () => {
    if (!hasCoords || latitude === null || longitude === null) return;
    try {
      await navigator.clipboard.writeText(buildOsmShareUrl(latitude, longitude));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setHintError('Gagal menyalin link peta.');
    }
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-neutral-200 dark:border-neutral-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 font-bold text-neutral-900 dark:text-neutral-200 text-xs">
          <MapPin className="h-3.5 w-3.5 text-[#FC4C13]" />
          <span>{label}</span>
        </label>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUseGps}
            disabled={gpsLoading}
            className="px-2 py-1 bg-neutral-100 hover:bg-neutral-200 dark:bg-[#262626] dark:hover:bg-[#333] text-neutral-900 dark:text-neutral-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Crosshair className="h-3 w-3 text-[#FC4C13]" />
            <span>{gpsLoading ? 'Mencari...' : 'Lokasi Saya'}</span>
          </button>

          {hasCoords && (
            <button
              type="button"
              onClick={() => onChange({ latitude: null, longitude: null })}
              title="Hapus Koordinat"
              className="px-2 py-1 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
              <span>Hapus</span>
            </button>
          )}
        </div>
      </div>

      {/* Paste Link / Coordinate box */}
      <div className="flex gap-1.5">
        <div className="relative flex-1 min-w-0">
          <Link2 className="h-3.5 w-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={pasteInput}
            disabled={resolvingLink}
            onChange={(e) => setPasteInput(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (pasted && (parseCoordinateDetailed(pasted) || isShortMapLink(pasted))) {
                e.preventDefault();
                setPasteInput(pasted);
                void applyCoordinateText(pasted, true);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyPaste();
              }
            }}
            placeholder="Tempel link Google Maps (termasuk maps.app.goo.gl), OSM, atau lat, lng..."
            className="w-full pl-8 pr-2.5 py-1.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-[11px] text-neutral-900 dark:text-white disabled:opacity-60"
          />
        </div>
        <button
          type="button"
          onClick={handleApplyPaste}
          disabled={resolvingLink}
          className="px-2.5 py-1.5 bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-50"
        >
          {resolvingLink ? 'Membaca...' : 'Terapkan'}
        </button>
      </div>

      {/* Interactive mini map */}
      <div className="rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700 relative z-0">
        <div ref={mapContainerRef} className="h-80 sm:h-96 w-full" />
        <div className="absolute top-2 right-2 z-[400] inline-flex rounded-lg bg-white/95 dark:bg-[#1D1D1D]/95 border border-neutral-200 dark:border-neutral-700 shadow-md overflow-hidden text-[10px] font-bold">
          <button
            type="button"
            onClick={() => setTileStyle('earth')}
            className={`px-2 py-1 cursor-pointer transition-colors ${
              tileStyle === 'earth'
                ? 'bg-[#FC4C13] text-white'
                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#262626]'
            }`}
          >
            Satelit
          </button>
          <button
            type="button"
            onClick={() => setTileStyle('voyager')}
            className={`px-2 py-1 cursor-pointer transition-colors ${
              tileStyle === 'voyager'
                ? 'bg-[#FC4C13] text-white'
                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#262626]'
            }`}
          >
            Peta Bersih
          </button>
          <button
            type="button"
            onClick={() => setTileStyle('osm')}
            className={`px-2 py-1 cursor-pointer transition-colors ${
              tileStyle === 'osm'
                ? 'bg-[#FC4C13] text-white'
                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#262626]'
            }`}
          >
            OSM
          </button>
        </div>
      </div>

      {/* Manual Lat / Lng inputs */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-0.5">
            Latitude
          </span>
          <input
            type="number"
            step="any"
            min={-90}
            max={90}
            value={latitude ?? ''}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '') {
                onChange({ latitude: null, longitude });
              } else {
                const val = Number(raw);
                if (Number.isFinite(val)) {
                  onChange({ latitude: val, longitude });
                }
              }
            }}
            placeholder="-6.917500"
            className="w-full px-2.5 py-1.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg font-mono text-[11px]"
          />
        </div>
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-0.5">
            Longitude
          </span>
          <input
            type="number"
            step="any"
            min={-180}
            max={180}
            value={longitude ?? ''}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === '') {
                onChange({ latitude, longitude: null });
              } else {
                const val = Number(raw);
                if (Number.isFinite(val)) {
                  onChange({ latitude, longitude: val });
                }
              }
            }}
            placeholder="107.619100"
            className="w-full px-2.5 py-1.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg font-mono text-[11px]"
          />
        </div>
      </div>

      {hintError && (
        <p className="text-[11px] text-rose-600 dark:text-rose-400">{hintError}</p>
      )}
      {hintSuccess && (
        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">{hintSuccess}</p>
      )}

      {hasCoords && latitude !== null && longitude !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-lg px-2.5 py-1.5">
          <span className="font-mono text-neutral-700 dark:text-neutral-300 truncate">
            {formatCoords(latitude, longitude)}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="text-neutral-700 dark:text-neutral-300 hover:text-[#FC4C13] font-semibold flex items-center gap-1 cursor-pointer"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? 'Disalin' : 'Salin Link'}</span>
            </button>
            <a
              href={buildOsmShareUrl(latitude, longitude)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 dark:text-blue-400 hover:underline font-semibold flex items-center gap-1"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Buka Peta</span>
            </a>
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
          Klik langsung pada peta, geser pin, gunakan GPS, atau tempel koordinat/link peta.
        </p>
      )}
    </div>
  );
};
