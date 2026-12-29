import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Layers,
  MapPin,
  Maximize2,
  MessageCircle,
  Moon,
  Pencil,
  Search,
  Server,
  Sun,
  User,
  Wifi,
  X
} from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  MAP_TILE_STYLE_LABELS,
  MapTileStyle,
  buildOsmShareUrl,
  createBaseTileLayerGroup,
  formatCoords,
  getCustomerStatusBadge,
  isValidCoord,
  normalizeWaPhone
} from './mapUtils';

export interface MapCustomer {
  id: string;
  customerNumber: string;
  fullName: string;
  phone?: string | null;
  status: string;
  installationAddress?: string | null;
}

export interface MapPort {
  id: string;
  portNumber: number;
  isUsed: boolean;
  pppoeUsername?: string | null;
  serviceStatus?: string | null;
  packageName?: string | null;
  speedMbps?: number | null;
  customer?: MapCustomer | null;
}

export interface MapOdp {
  id: string;
  odcId: string;
  code: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  totalPorts: number;
  usedPorts: number;
  availablePorts: number;
  isFull: boolean;
  odc?: {
    id: string;
    code: string;
    name: string;
    latitude: number | null;
    longitude: number | null;
    region?: { id: string; code: string; name: string };
  };
  ports: MapPort[];
}

export interface MapOdc {
  id: string;
  regionId: string;
  code: string;
  name: string;
  description?: string | null;
  latitude: number | null;
  longitude: number | null;
  region?: { id: string; code: string; name: string };
  odpCount: number;
  totalPorts: number;
  usedPorts: number;
  availablePorts: number;
}

export interface MapRegion {
  id: string;
  code: string;
  name: string;
}

export type MapSelection = { type: 'odc'; id: string } | { type: 'odp'; id: string } | null;

interface NetworkMapViewProps {
  regions: MapRegion[];
  odcs: MapOdc[];
  odps: MapOdp[];
  selection: MapSelection;
  onSelect: (sel: MapSelection) => void;
  onEditOdc: (odc: MapOdc) => void;
  onEditOdp: (odp: MapOdp) => void;
  isLoading?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createOdcIcon(code: string, selected: boolean) {
  const ring = selected ? '0 0 0 4px rgba(37,99,235,0.35), 0 6px 14px rgba(0,0,0,0.4)' : '0 4px 10px rgba(0,0,0,0.32)';
  return L.divIcon({
    className: 'nekobill-map-marker',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
        <div style="width:28px;height:28px;border-radius:8px;background:#2563EB;border:2.5px solid #fff;box-shadow:${ring};display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:800;font-family:monospace;">
          C
        </div>
        <span style="margin-top:2px;padding:1px 5px;border-radius:4px;background:rgba(15,23,42,0.88);color:#fff;font-size:9px;font-weight:700;font-family:monospace;white-space:nowrap;border:1px solid rgba(255,255,255,0.2);">
          ${escapeHtml(code)}
        </span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
}

function createOdpIcon(odp: MapOdp, selected: boolean) {
  const bg = odp.isFull ? '#E11D48' : odp.usedPorts > 0 ? '#FC4C13' : '#10B981';
  const glow = odp.isFull
    ? 'rgba(225,29,72,0.35)'
    : odp.usedPorts > 0
    ? 'rgba(252,76,19,0.35)'
    : 'rgba(16,185,129,0.35)';
  const shadow = selected ? `0 0 0 5px ${glow}, 0 6px 14px rgba(0,0,0,0.4)` : '0 3px 8px rgba(0,0,0,0.32)';
  return L.divIcon({
    className: 'nekobill-map-marker',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
        <div style="width:22px;height:22px;border-radius:9999px;background:${bg};border:2.5px solid #fff;box-shadow:${shadow};display:flex;align-items:center;justify-content:center;color:#fff;font-size:9px;font-weight:800;font-family:monospace;">
          ${odp.usedPorts}
        </div>
        <span style="margin-top:2px;padding:1px 4px;border-radius:4px;background:rgba(255,255,255,0.92);color:#0f172a;font-size:9px;font-weight:700;font-family:monospace;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.2);">
          ${escapeHtml(odp.code)}
        </span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
}

export const NetworkMapView: React.FC<NetworkMapViewProps> = ({
  regions,
  odcs,
  odps,
  selection,
  onSelect,
  onEditOdc,
  onEditOdp,
  isLoading = false
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileGroupRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const linesLayerRef = useRef<L.LayerGroup | null>(null);
  const hasFittedInitiallyRef = useRef(false);

  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [layerMode, setLayerMode] = useState<'ALL' | 'ODC' | 'ODP'>('ALL');
  const [showLines, setShowLines] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [tileStyle, setTileStyle] = useState<MapTileStyle>('earth');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMissingDrawer, setShowMissingDrawer] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Filtered nodes
  const filteredOdcs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return odcs.filter((odc) => {
      if (regionFilter !== 'ALL' && odc.regionId !== regionFilter) return false;
      if (q && !`${odc.code} ${odc.name} ${odc.region?.name || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [odcs, regionFilter, searchQuery]);

  const filteredOdps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return odps.filter((odp) => {
      if (regionFilter !== 'ALL' && odp.odc?.region?.id !== regionFilter) return false;
      if (
        q &&
        !`${odp.code} ${odp.name} ${odp.odc?.code || ''} ${odp.odc?.name || ''} ${odp.odc?.region?.name || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [odps, regionFilter, searchQuery]);

  const plottedPoints = useMemo(() => {
    const pts: Array<[number, number]> = [];
    if (layerMode === 'ALL' || layerMode === 'ODC') {
      for (const o of filteredOdcs) {
        if (isValidCoord(o.latitude, o.longitude) && o.latitude !== null && o.longitude !== null) {
          pts.push([o.latitude, o.longitude]);
        }
      }
    }
    if (layerMode === 'ALL' || layerMode === 'ODP') {
      for (const o of filteredOdps) {
        if (isValidCoord(o.latitude, o.longitude) && o.latitude !== null && o.longitude !== null) {
          pts.push([o.latitude, o.longitude]);
        }
      }
    }
    return pts;
  }, [filteredOdcs, filteredOdps, layerMode]);

  const missingOdcs = useMemo(
    () => odcs.filter((o) => !isValidCoord(o.latitude, o.longitude)),
    [odcs]
  );
  const missingOdps = useMemo(
    () => odps.filter((o) => !isValidCoord(o.latitude, o.longitude)),
    [odps]
  );
  const totalMissing = missingOdcs.length + missingOdps.length;

  // Currently selected entity data
  const selectedOdc = useMemo(
    () => (selection?.type === 'odc' ? odcs.find((o) => o.id === selection.id) || null : null),
    [selection, odcs]
  );
  const selectedOdcChildren = useMemo(
    () => (selectedOdc ? odps.filter((o) => o.odcId === selectedOdc.id) : []),
    [selectedOdc, odps]
  );
  const selectedOdp = useMemo(
    () => (selection?.type === 'odp' ? odps.find((o) => o.id === selection.id) || null : null),
    [selection, odps]
  );

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng],
      zoom: 12,
      maxZoom: 20,
      zoomControl: true
    });

    tileGroupRef.current = createBaseTileLayerGroup(tileStyle, showLabels).addTo(map);

    linesLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    const timer = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileGroupRef.current = null;
      markersLayerRef.current = null;
      linesLayerRef.current = null;
      hasFittedInitiallyRef.current = false;
    };
  }, []);

  // Switch tile layer (Satelit Earth / Jalan OSM / Gelap) & label overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileGroupRef.current) {
      tileGroupRef.current.remove();
    }
    tileGroupRef.current = createBaseTileLayerGroup(tileStyle, showLabels).addTo(map);
  }, [tileStyle, showLabels]);

  // Draw topology lines & markers
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    const linesLayer = linesLayerRef.current;
    if (!map || !markersLayer || !linesLayer) return;

    markersLayer.clearLayers();
    linesLayer.clearLayers();

    const odcById = new Map<string, MapOdc>();
    for (const o of odcs) odcById.set(o.id, o);

    // Draw dashed fiber link lines from ODC to child ODPs
    if (showLines) {
      for (const odp of filteredOdps) {
        if (!isValidCoord(odp.latitude, odp.longitude) || odp.latitude === null || odp.longitude === null) continue;
        const parent = odcById.get(odp.odcId);
        if (!parent || !isValidCoord(parent.latitude, parent.longitude) || parent.latitude === null || parent.longitude === null) continue;
        const isHighlighted =
          (selection?.type === 'odc' && selection.id === parent.id) ||
          (selection?.type === 'odp' && selection.id === odp.id);

        L.polyline(
          [
            [parent.latitude, parent.longitude],
            [odp.latitude, odp.longitude]
          ],
          {
            color: isHighlighted ? '#FC4C13' : '#2563EB',
            weight: isHighlighted ? 3 : 1.75,
            opacity: isHighlighted ? 0.95 : 0.45,
            dashArray: isHighlighted ? undefined : '6 6'
          }
        ).addTo(linesLayer);
      }
    }

    // Plot ODC markers
    if (layerMode === 'ALL' || layerMode === 'ODC') {
      for (const odc of filteredOdcs) {
        if (!isValidCoord(odc.latitude, odc.longitude) || odc.latitude === null || odc.longitude === null) continue;
        const isSelected = selection?.type === 'odc' && selection.id === odc.id;
        const marker = L.marker([odc.latitude, odc.longitude], {
          icon: createOdcIcon(odc.code, isSelected),
          zIndexOffset: isSelected ? 1000 : 500
        }).addTo(markersLayer);

        marker.on('click', () => {
          onSelectRef.current({ type: 'odc', id: odc.id });
          map.flyTo([odc.latitude!, odc.longitude!], Math.max(map.getZoom(), 16), { duration: 0.5 });
        });
      }
    }

    // Plot ODP markers
    if (layerMode === 'ALL' || layerMode === 'ODP') {
      for (const odp of filteredOdps) {
        if (!isValidCoord(odp.latitude, odp.longitude) || odp.latitude === null || odp.longitude === null) continue;
        const isSelected = selection?.type === 'odp' && selection.id === odp.id;
        const marker = L.marker([odp.latitude, odp.longitude], {
          icon: createOdpIcon(odp, isSelected),
          zIndexOffset: isSelected ? 1100 : 300
        }).addTo(markersLayer);

        marker.on('click', () => {
          onSelectRef.current({ type: 'odp', id: odp.id });
          map.flyTo([odp.latitude!, odp.longitude!], Math.max(map.getZoom(), 17), { duration: 0.5 });
        });
      }
    }

    // Fit map bounds once on initial load when points exist
    if (!hasFittedInitiallyRef.current && plottedPoints.length > 0) {
      hasFittedInitiallyRef.current = true;
      const bounds = L.latLngBounds(plottedPoints);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 17 });
    }
  }, [filteredOdcs, filteredOdps, odcs, layerMode, showLines, selection, plottedPoints]);

  // Focus selected node when selection comes from outside (e.g. clicking card badge)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selection) return;
    if (selection.type === 'odc') {
      const odc = odcs.find((o) => o.id === selection.id);
      if (odc && isValidCoord(odc.latitude, odc.longitude) && odc.latitude !== null && odc.longitude !== null) {
        map.flyTo([odc.latitude, odc.longitude], 16, { duration: 0.5 });
      }
    } else if (selection.type === 'odp') {
      const odp = odps.find((o) => o.id === selection.id);
      if (odp && isValidCoord(odp.latitude, odp.longitude) && odp.latitude !== null && odp.longitude !== null) {
        map.flyTo([odp.latitude, odp.longitude], 17, { duration: 0.5 });
      }
    }
  }, [selection?.type, selection?.id]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map || plottedPoints.length === 0) return;
    map.fitBounds(L.latLngBounds(plottedPoints), { padding: [50, 50], maxZoom: 17 });
  };

  const handleCopyLink = async (id: string, lat: number, lng: number) => {
    try {
      await navigator.clipboard.writeText(buildOsmShareUrl(lat, lng));
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      alert('Gagal menyalin link peta.');
    }
  };

  return (
    <div className="space-y-3">
      {/* Toolbar Controls */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl p-3 sm:p-3.5 border border-neutral-200 dark:border-neutral-800 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full xl:flex-1 min-w-0">
          {/* Search */}
          <div className="relative w-full sm:flex-1 sm:min-w-[180px] sm:max-w-xs min-w-0">
            <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode / nama ODC atau ODP..."
              className="w-full h-8 pl-8 pr-3 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs text-neutral-900 dark:text-white"
            />
          </div>

          {/* Region Filter + Layer Mode */}
          <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="flex-1 min-w-0 sm:flex-none h-8 px-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-medium text-neutral-900 dark:text-white truncate"
            >
              <option value="ALL">Semua Wilayah</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>

            <div className="inline-flex shrink-0 h-8 rounded-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden text-[11px] font-semibold">
              {(['ALL', 'ODC', 'ODP'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setLayerMode(m)}
                  className={`px-2.5 cursor-pointer transition-colors whitespace-nowrap ${
                    layerMode === m
                      ? 'bg-[#FC4C13] text-white'
                      : 'bg-neutral-50 dark:bg-[#141414] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#262626]'
                  }`}
                >
                  {m === 'ALL' ? 'Semua' : m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right actions */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full xl:w-auto min-w-0">
          {/* Action toggles row */}
          <div className="flex flex-wrap items-center gap-1.5">
            {totalMissing > 0 && (
              <button
                type="button"
                onClick={() => setShowMissingDrawer((v) => !v)}
                className="h-8 px-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{totalMissing} belum ada titik</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowLines((v) => !v)}
              className={`h-8 flex-1 sm:flex-none justify-center px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                showLines
                  ? 'bg-blue-50 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/40 text-blue-700 dark:text-blue-300'
                  : 'bg-neutral-50 dark:bg-[#141414] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'
              }`}
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span>Garis Jalur</span>
            </button>

            <button
              type="button"
              onClick={handleFitAll}
              disabled={plottedPoints.length === 0}
              title="Tampilkan Semua Titik"
              className="h-8 flex-1 sm:flex-none justify-center px-2.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-[#262626] dark:hover:bg-[#333] text-neutral-900 dark:text-neutral-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <Maximize2 className="h-3.5 w-3.5 shrink-0" />
              <span>Fokus</span>
            </button>

            {/* Label Jalan Toggle (berlaku pada Satelit & Gelap) */}
            {(tileStyle === 'earth' || tileStyle === 'dark') && (
              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                title="Tampilkan / Sembunyikan Nama Jalan & Daerah"
                className={`h-8 flex-1 sm:flex-none justify-center px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  showLabels
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-neutral-50 dark:bg-[#141414] border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Label Jalan
              </button>
            )}
          </div>

          {/* Tile Style Switcher: Satelit (Earth) / Peta Bersih / Jalan OSM / Gelap */}
          <div className="grid grid-cols-4 sm:inline-flex w-full sm:w-auto h-8 rounded-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden text-[10px] sm:text-[11px] font-semibold">
            {(['earth', 'voyager', 'osm', 'dark'] as MapTileStyle[]).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setTileStyle(style)}
                className={`px-1 sm:px-2.5 cursor-pointer transition-colors flex items-center justify-center gap-1 min-w-0 whitespace-nowrap ${
                  tileStyle === style
                    ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950'
                    : 'bg-neutral-50 dark:bg-[#141414] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#262626]'
                }`}
              >
                {style === 'dark' ? (
                  <Moon className="h-3 w-3 hidden sm:block shrink-0" />
                ) : style === 'osm' ? (
                  <Sun className="h-3 w-3 hidden sm:block shrink-0" />
                ) : null}
                <span className="truncate">{MAP_TILE_STYLE_LABELS[style]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Missing Coordinates Quick Drawer */}
      {showMissingDrawer && totalMissing > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4" />
              <span>Titik yang Belum Memiliki Koordinat ({totalMissing})</span>
            </h4>
            <button
              type="button"
              onClick={() => setShowMissingDrawer(false)}
              className="text-amber-700 dark:text-amber-400 hover:text-amber-950 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {missingOdcs.map((odc) => (
              <button
                key={`m-odc-${odc.id}`}
                type="button"
                onClick={() => onEditOdc(odc)}
                className="px-2.5 py-1.5 bg-white dark:bg-[#1D1D1D] border border-blue-200 dark:border-blue-500/40 rounded-lg text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:border-[#FC4C13] flex items-center gap-1.5 cursor-pointer"
              >
                <span className="w-2 h-2 rounded-xs bg-blue-600" />
                <span className="font-mono">{odc.code}</span>
                <span className="text-neutral-500 dark:text-neutral-400 font-normal">+ Atur Koordinat</span>
              </button>
            ))}
            {missingOdps.map((odp) => (
              <button
                key={`m-odp-${odp.id}`}
                type="button"
                onClick={() => onEditOdp(odp)}
                className="px-2.5 py-1.5 bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-lg text-[11px] font-semibold text-neutral-900 dark:text-neutral-200 hover:border-[#FC4C13] flex items-center gap-1.5 cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="font-mono">{odp.code}</span>
                <span className="text-neutral-500 dark:text-neutral-400 font-normal">+ Atur Koordinat</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Map + Interactive Drill-Down Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Map Canvas */}
        <div
          className={`${
            selection ? 'lg:col-span-8' : 'lg:col-span-12'
          } relative bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden min-h-[380px] sm:min-h-[480px] lg:min-h-[600px]`}
        >
          <div ref={mapContainerRef} className="w-full h-[380px] sm:h-[480px] lg:h-[600px] z-0" />

          {/* Empty state overlay when no markers plotted yet */}
          {!isLoading && plottedPoints.length === 0 && (
            <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center p-4">
              <div className="pointer-events-auto bg-white/95 dark:bg-[#1D1D1D]/95 backdrop-blur-xs border border-neutral-200 dark:border-neutral-700 rounded-2xl p-5 max-w-sm text-center shadow-xl space-y-2">
                <MapPin className="h-8 w-8 text-[#FC4C13] mx-auto" />
                <h4 className="font-bold text-neutral-950 dark:text-white text-sm">
                  Belum Ada Titik Koordinat pada Peta
                </h4>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Edit ODC atau ODP yang ada (atau tambahkan baru) lalu tentukan koordinat pada peta OpenStreetMap agar tampil di sini.
                </p>
                {totalMissing > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowMissingDrawer(true)}
                    className="mt-1 px-3.5 py-1.5 bg-[#FC4C13] text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Atur Koordinat ({totalMissing} Titik)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-3 sm:left-3 sm:right-auto z-[400] bg-white/95 dark:bg-[#1D1D1D]/95 backdrop-blur-xs border border-neutral-200 dark:border-neutral-700 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-lg flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 sm:gap-x-3 gap-y-1 text-[10px] sm:text-[11px] font-medium text-neutral-800 dark:text-neutral-200">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-blue-600 border border-white shadow-xs inline-block" />
              <span>ODC</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-500 border border-white shadow-xs inline-block" />
              <span>ODP Kosong</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#FC4C13] border border-white shadow-xs inline-block" />
              <span>ODP Terisi</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-600 border border-white shadow-xs inline-block" />
              <span>ODP Penuh</span>
            </span>
          </div>
        </div>

        {/* Drill-Down Detail Panel */}
        {selection && (selectedOdc || selectedOdp) && (
          <div className="lg:col-span-4 bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 flex flex-col max-h-[600px] overflow-hidden shadow-sm">
            {/* ODC DETAIL VIEW -> shows child ODP cards */}
            {selectedOdc && (
              <>
                <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 text-[10px] font-bold">
                          KABINET ODC
                        </span>
                        <span className="font-mono text-xs font-semibold text-neutral-950 dark:text-white truncate">
                          {selectedOdc.code}
                        </span>
                      </div>
                      <h4 className="font-bold text-neutral-950 dark:text-white text-sm mt-1 truncate" title={selectedOdc.name}>
                        {selectedOdc.name}
                      </h4>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate">
                        Wilayah: {selectedOdc.region?.name || '-'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelect(null)}
                      className="p-1 text-neutral-500 hover:text-neutral-950 dark:hover:text-white rounded-lg cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* ODC Coordinate & Share Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {isValidCoord(selectedOdc.latitude, selectedOdc.longitude) ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(selectedOdc.id, selectedOdc.latitude!, selectedOdc.longitude!)}
                          className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-[#262626] dark:hover:bg-[#333] text-neutral-900 dark:text-neutral-200 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === selectedOdc.id ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedId === selectedOdc.id ? 'Link Disalin' : 'Salin Link'}</span>
                        </button>
                        <a
                          href={buildOsmShareUrl(selectedOdc.latitude!, selectedOdc.longitude!)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold flex items-center gap-1"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Buka Peta</span>
                        </a>
                      </>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        Koordinat belum diatur
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditOdc(selectedOdc)}
                      className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-[#262626] dark:hover:bg-[#333] text-neutral-900 dark:text-neutral-200 font-semibold flex items-center gap-1 cursor-pointer ml-auto"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  </div>

                  {/* Summary Strip */}
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 py-1.5 px-2">
                      <span className="text-sm font-bold text-neutral-950 dark:text-white tabular-nums block">
                        {selectedOdc.odpCount}
                      </span>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400">Titik ODP</span>
                    </div>
                    <div className="rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 py-1.5 px-2">
                      <span className="text-sm font-bold text-[#FC4C13] tabular-nums block">
                        {selectedOdc.usedPorts}
                      </span>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400">Terpakai</span>
                    </div>
                    <div className="rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 py-1.5 px-2">
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums block">
                        {selectedOdc.availablePorts}
                      </span>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400">Sisa Port</span>
                    </div>
                  </div>
                </div>

                {/* Child ODP Cards */}
                <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 px-0.5">
                    Daftar ODP Terhubung ({selectedOdcChildren.length})
                  </div>

                  {selectedOdcChildren.length === 0 ? (
                    <div className="py-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
                      Belum ada titik ODP yang terhubung ke ODC ini.
                    </div>
                  ) : (
                    selectedOdcChildren.map((odp) => {
                      const pct = odp.totalPorts > 0 ? Math.min(100, (odp.usedPorts / odp.totalPorts) * 100) : 0;
                      const odpHasCoords = isValidCoord(odp.latitude, odp.longitude);
                      return (
                        <button
                          key={odp.id}
                          type="button"
                          onClick={() => onSelect({ type: 'odp', id: odp.id })}
                          className="w-full text-left bg-neutral-50 hover:bg-neutral-100 dark:bg-[#141414] dark:hover:bg-[#222] border border-neutral-200 dark:border-neutral-800 hover:border-[#FC4C13] rounded-xl p-3 space-y-2 transition-colors cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <span className="font-mono text-xs font-bold text-neutral-950 dark:text-white block truncate">
                                {odp.code}
                              </span>
                              <span className="text-[11px] text-neutral-600 dark:text-neutral-400 block truncate">
                                {odp.name}
                              </span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 border ${
                                odp.isFull
                                  ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                                  : 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                              }`}
                            >
                              {odp.isFull ? 'PENUH' : 'TERSEDIA'}
                            </span>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-neutral-500 dark:text-neutral-400">
                                {odpHasCoords ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                    <MapPin className="h-3 w-3" />
                                    <span>Di Peta</span>
                                  </span>
                                ) : (
                                  <span className="text-amber-600 dark:text-amber-400">Belum ada titik</span>
                                )}
                              </span>
                              <span className="font-semibold text-neutral-950 dark:text-white tabular-nums">
                                {odp.usedPorts} / {odp.totalPorts} Port
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-neutral-200 dark:bg-[#262626] rounded-full overflow-hidden">
                              <div
                                className={`h-1.5 rounded-full ${
                                  odp.isFull
                                    ? 'bg-rose-500'
                                    : odp.usedPorts > 0
                                    ? 'bg-[#FC4C13]'
                                    : 'bg-emerald-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}

            {/* ODP DETAIL VIEW -> shows customers per port */}
            {selectedOdp && (
              <>
                <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {selectedOdp.odc && (
                        <button
                          type="button"
                          onClick={() => onSelect({ type: 'odc', id: selectedOdp.odc!.id })}
                          className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 mb-1 cursor-pointer"
                        >
                          <ArrowLeft className="h-3 w-3" />
                          <span>Kembali ke {selectedOdp.odc.code}</span>
                        </button>
                      )}
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            selectedOdp.isFull
                              ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                              : selectedOdp.usedPorts > 0
                              ? 'bg-orange-100 dark:bg-[#FC4C13]/15 text-[#FC4C13] border-orange-200 dark:border-[#FC4C13]/30'
                              : 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                          }`}
                        >
                          ODP
                        </span>
                        <span className="font-mono text-xs font-bold text-neutral-950 dark:text-white truncate">
                          {selectedOdp.code}
                        </span>
                      </div>
                      <h4 className="font-bold text-neutral-950 dark:text-white text-sm mt-1 truncate" title={selectedOdp.name}>
                        {selectedOdp.name}
                      </h4>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate">
                        <Server className="h-3 w-3 inline mr-1 -mt-0.5" />
                        {selectedOdp.odc?.name || '-'} ({selectedOdp.odc?.region?.name || '-'})
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelect(null)}
                      className="p-1 text-neutral-500 hover:text-neutral-950 dark:hover:text-white rounded-lg cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Coordinate & Share Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {isValidCoord(selectedOdp.latitude, selectedOdp.longitude) ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(selectedOdp.id, selectedOdp.latitude!, selectedOdp.longitude!)}
                          className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-[#262626] dark:hover:bg-[#333] text-neutral-900 dark:text-neutral-200 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === selectedOdp.id ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedId === selectedOdp.id ? 'Link Disalin' : 'Salin Link'}</span>
                        </button>
                        <a
                          href={buildOsmShareUrl(selectedOdp.latitude!, selectedOdp.longitude!)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold flex items-center gap-1"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Buka Peta</span>
                        </a>
                      </>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 font-medium">
                        Koordinat belum diatur
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditOdp(selectedOdp)}
                      className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 dark:bg-[#262626] dark:hover:bg-[#333] text-neutral-900 dark:text-neutral-200 font-semibold flex items-center gap-1 cursor-pointer ml-auto"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                  </div>

                  {/* Port Capacity Progress */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-neutral-600 dark:text-neutral-400">Kapasitas Port</span>
                      <span className="font-bold text-neutral-950 dark:text-white tabular-nums">
                        {selectedOdp.usedPorts} / {selectedOdp.totalPorts} Terpakai ({selectedOdp.availablePorts} Sisa)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-neutral-100 dark:bg-[#262626] rounded-full overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full ${
                          selectedOdp.isFull
                            ? 'bg-rose-500'
                            : selectedOdp.usedPorts > 0
                            ? 'bg-[#FC4C13]'
                            : 'bg-emerald-500'
                        }`}
                        style={{
                          width: `${
                            selectedOdp.totalPorts > 0
                              ? Math.min(100, (selectedOdp.usedPorts / selectedOdp.totalPorts) * 100)
                              : 0
                          }%`
                        }}
                      />
                    </div>
                    {isValidCoord(selectedOdp.latitude, selectedOdp.longitude) && (
                      <p className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400 pt-0.5">
                        {formatCoords(selectedOdp.latitude!, selectedOdp.longitude!)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Port-by-Port Customers List */}
                <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 px-0.5">
                    Daftar Pelanggan per Port ({selectedOdp.ports.length})
                  </div>

                  {selectedOdp.ports.map((port) => {
                    const cust = port.customer;
                    const badge = cust ? getCustomerStatusBadge(cust.status) : null;
                    const waPhone = normalizeWaPhone(cust?.phone);

                    return (
                      <div
                        key={port.id}
                        className={`rounded-xl p-2.5 border text-xs ${
                          port.isUsed
                            ? 'bg-neutral-50 dark:bg-[#141414] border-neutral-200 dark:border-neutral-800'
                            : 'bg-emerald-50/40 dark:bg-emerald-500/5 border-dashed border-emerald-200 dark:border-emerald-500/30'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`w-7 h-7 rounded-lg font-mono font-bold text-[11px] flex items-center justify-center shrink-0 ${
                              port.isUsed
                                ? 'bg-[#FC4C13] text-white'
                                : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                            }`}
                          >
                            {port.portNumber}
                          </div>

                          {port.isUsed && cust ? (
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="font-bold text-neutral-950 dark:text-white truncate flex items-center gap-1">
                                  <User className="h-3 w-3 text-neutral-400 shrink-0" />
                                  <span className="truncate">{cust.fullName}</span>
                                </span>
                                {badge && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border shrink-0 whitespace-nowrap ${badge.className}`}
                                  >
                                    {badge.label}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">
                                <span>{cust.customerNumber}</span>
                                {port.pppoeUsername && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-neutral-200/70 dark:bg-[#262626] text-neutral-800 dark:text-neutral-200">
                                    <Wifi className="h-2.5 w-2.5 text-[#FC4C13]" />
                                    {port.pppoeUsername}
                                  </span>
                                )}
                              </div>

                              {port.packageName && (
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                                  Paket: {port.packageName}
                                  {port.speedMbps ? ` (${port.speedMbps} Mbps)` : ''}
                                </div>
                              )}

                              {cust.installationAddress && (
                                <div
                                  className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate"
                                  title={cust.installationAddress}
                                >
                                  {cust.installationAddress}
                                </div>
                              )}

                              {waPhone && (
                                <a
                                  href={`https://wa.me/${waPhone}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline pt-0.5"
                                >
                                  <MessageCircle className="h-3 w-3" />
                                  <span>{cust.phone}</span>
                                </a>
                              )}
                            </div>
                          ) : (
                            <div className="flex-1 flex items-center justify-between self-center">
                              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                Port Kosong — Siap Dipasang
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
