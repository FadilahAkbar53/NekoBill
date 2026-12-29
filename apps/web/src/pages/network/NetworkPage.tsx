import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import {
  Plus,
  MapPin,
  Server,
  Pencil,
  Trash2,
  Save,
  Map as MapIcon,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';
import { CoordinatePicker } from '../../components/network/CoordinatePicker';
import { NetworkMapView, MapSelection } from '../../components/network/NetworkMapView';
import { buildOsmShareUrl, isValidCoord } from '../../components/network/mapUtils';

export const NetworkPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'map' | 'odp' | 'odc' | 'regions'>('map');
  const [mapSelection, setMapSelection] = useState<MapSelection>(null);
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);

  // Add Modals state
  const [showAddRegion, setShowAddRegion] = useState(false);
  const [showAddOdc, setShowAddOdc] = useState(false);
  const [showAddOdp, setShowAddOdp] = useState(false);

  // Edit Modals state
  const [editingOdp, setEditingOdp] = useState<any | null>(null);
  const [editOdpForm, setEditOdpForm] = useState<{
    odcId: string;
    code: string;
    name: string;
    latitude: number | null;
    longitude: number | null;
  }>({ odcId: '', code: '', name: '', latitude: null, longitude: null });

  const [editingOdc, setEditingOdc] = useState<any | null>(null);
  const [editOdcForm, setEditOdcForm] = useState<{
    regionId: string;
    code: string;
    name: string;
    description: string;
    latitude: number | null;
    longitude: number | null;
  }>({ regionId: '', code: '', name: '', description: '', latitude: null, longitude: null });

  const [editingRegion, setEditingRegion] = useState<any | null>(null);
  const [editRegionForm, setEditRegionForm] = useState({ code: '', name: '', description: '' });

  // Add Forms
  const [regionForm, setRegionForm] = useState({ code: '', name: '', description: '' });
  const [odcForm, setOdcForm] = useState<{
    regionId: string;
    code: string;
    name: string;
    description: string;
    latitude: number | null;
    longitude: number | null;
  }>({ regionId: '', code: '', name: '', description: '', latitude: null, longitude: null });
  const [odpForm, setOdpForm] = useState<{
    odcId: string;
    code: string;
    name: string;
    totalPorts: number;
    latitude: number | null;
    longitude: number | null;
  }>({ odcId: '', code: '', name: '', totalPorts: 8, latitude: null, longitude: null });
  const [selectedRegionForOdp, setSelectedRegionForOdp] = useState<string>('');

  // Queries
  const { data: regions } = useQuery({
    queryKey: ['network-regions'],
    queryFn: async () => (await api.get('/network/regions')).data.data
  });

  const { data: odcs } = useQuery({
    queryKey: ['odcs'],
    queryFn: async () => (await api.get('/network/odcs')).data.data
  });

  const { data: odps, isLoading: loadingOdps } = useQuery({
    queryKey: ['odps'],
    queryFn: async () => (await api.get('/network/odps')).data.data
  });

  const { data: mapData, isLoading: loadingMap } = useQuery({
    queryKey: ['network-map'],
    queryFn: async () => (await api.get('/network/map')).data.data
  });

  const invalidateNetwork = () => {
    queryClient.invalidateQueries({ queryKey: ['odps'] });
    queryClient.invalidateQueries({ queryKey: ['odcs'] });
    queryClient.invalidateQueries({ queryKey: ['network-regions'] });
    queryClient.invalidateQueries({ queryKey: ['network-map'] });
  };

  const plottedCount =
    (mapData?.odcs?.filter((o: any) => isValidCoord(o.latitude, o.longitude)).length || 0) +
    (mapData?.odps?.filter((o: any) => isValidCoord(o.latitude, o.longitude)).length || 0);

  const handleCopyCardLink = async (id: string, lat: number, lng: number) => {
    try {
      await navigator.clipboard.writeText(buildOsmShareUrl(lat, lng));
      setCopiedCardId(id);
      setTimeout(() => setCopiedCardId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      alert('Gagal menyalin link peta.');
    }
  };

  const openEditOdc = (odc: any) => {
    setEditingOdc(odc);
    setEditOdcForm({
      regionId: odc.regionId || odc.region?.id || '',
      code: odc.code || '',
      name: odc.name || '',
      description: odc.description || '',
      latitude: isValidCoord(odc.latitude, odc.longitude) ? odc.latitude : null,
      longitude: isValidCoord(odc.latitude, odc.longitude) ? odc.longitude : null
    });
  };

  const openEditOdp = (odp: any) => {
    setEditingOdp(odp);
    setEditOdpForm({
      odcId: odp.odcId || odp.odc?.id || '',
      code: odp.code || '',
      name: odp.name || '',
      latitude: isValidCoord(odp.latitude, odp.longitude) ? odp.latitude : null,
      longitude: isValidCoord(odp.latitude, odp.longitude) ? odp.longitude : null
    });
  };

  // Create Mutations
  const createRegionMutation = useMutation({
    mutationFn: async (data: any) => api.post('/network/regions', data),
    onSuccess: () => {
      invalidateNetwork();
      setShowAddRegion(false);
      setRegionForm({ code: '', name: '', description: '' });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menambah wilayah layanan');
    }
  });

  const createOdcMutation = useMutation({
    mutationFn: async (data: any) => api.post('/network/odcs', data),
    onSuccess: () => {
      invalidateNetwork();
      setShowAddOdc(false);
      setOdcForm({ regionId: '', code: '', name: '', description: '', latitude: null, longitude: null });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menambah kabinet ODC');
    }
  });

  const createOdpMutation = useMutation({
    mutationFn: async (data: any) => api.post('/network/odps', data),
    onSuccess: () => {
      invalidateNetwork();
      setShowAddOdp(false);
      setOdpForm({ odcId: '', code: '', name: '', totalPorts: 8, latitude: null, longitude: null });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menambah titik ODP');
    }
  });

  // Update Mutations
  const updateOdpMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => api.put(`/network/odps/${id}`, data),
    onSuccess: () => {
      invalidateNetwork();
      setEditingOdp(null);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal memperbarui titik ODP');
    }
  });

  const updateOdcMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => api.put(`/network/odcs/${id}`, data),
    onSuccess: () => {
      invalidateNetwork();
      setEditingOdc(null);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal memperbarui kabinet ODC');
    }
  });

  const updateRegionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => api.put(`/network/regions/${id}`, data),
    onSuccess: () => {
      invalidateNetwork();
      setEditingRegion(null);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal memperbarui wilayah layanan');
    }
  });

  // Delete Mutations
  const deleteOdpMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/network/odps/${id}`),
    onSuccess: () => {
      invalidateNetwork();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus titik ODP');
    }
  });

  const deleteOdcMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/network/odcs/${id}`),
    onSuccess: () => {
      invalidateNetwork();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus kabinet ODC');
    }
  });

  const deleteRegionMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/network/regions/${id}`),
    onSuccess: () => {
      invalidateNetwork();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal menghapus wilayah layanan');
    }
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 pb-3.5 sm:pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Infrastruktur FTTH
          </p>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            Manajemen Jaringan (ODC & ODP)
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Hierarki distribusi serat optik: Wilayah Layanan → ODC → ODP → Port Pelanggan.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            onClick={() => setShowAddRegion(true)}
            className="px-3 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-neutral-950 shrink-0" />
            <span>Tambah Wilayah</span>
          </button>
          <button
            onClick={() => setShowAddOdc(true)}
            className="px-3 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-neutral-950 shrink-0" />
            <span>Tambah ODC</span>
          </button>
          <button
            onClick={() => setShowAddOdp(true)}
            className="col-span-2 sm:col-span-1 px-3.5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Tambah ODP Baru</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-800 gap-4 sm:gap-6 text-xs sm:text-[13px] font-medium text-neutral-600 dark:text-neutral-400 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('map')}
          className={`pb-2.5 sm:pb-3 border-b-2 flex items-center gap-1.5 sm:gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'map'
              ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
              : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
          }`}
        >
          <MapIcon className="h-3.5 w-3.5 shrink-0" />
          <span>Peta Jaringan ({plottedCount})</span>
        </button>
        <button
          onClick={() => setActiveTab('odp')}
          className={`pb-2.5 sm:pb-3 border-b-2 flex items-center gap-1.5 sm:gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'odp'
              ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
              : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
          }`}
        >
          <span>Titik Distribusi ODP ({odps?.length || 0})</span>
        </button>
        <button
          onClick={() => setActiveTab('odc')}
          className={`pb-2.5 sm:pb-3 border-b-2 flex items-center gap-1.5 sm:gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'odc'
              ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
              : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
          }`}
        >
          <span>Kabinet ODC ({odcs?.length || 0})</span>
        </button>
        <button
          onClick={() => setActiveTab('regions')}
          className={`pb-2.5 sm:pb-3 border-b-2 flex items-center gap-1.5 sm:gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'regions'
              ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
              : 'border-transparent hover:text-neutral-950 dark:hover:text-white'
          }`}
        >
          <span>Wilayah Layanan ({regions?.length || 0})</span>
        </button>
      </div>

      {/* Tab Content: Peta Jaringan (OpenStreetMap + Leaflet) */}
      {activeTab === 'map' && (
        <NetworkMapView
          regions={mapData?.regions || regions || []}
          odcs={mapData?.odcs || []}
          odps={mapData?.odps || []}
          selection={mapSelection}
          onSelect={setMapSelection}
          onEditOdc={openEditOdc}
          onEditOdp={openEditOdp}
          isLoading={loadingMap}
        />
      )}

      {/* Tab Content: ODP */}
      {activeTab === 'odp' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loadingOdps ? (
            <div className="col-span-full py-12 text-center text-xs text-neutral-600 dark:text-neutral-400">Memuat ODP...</div>
          ) : odps && odps.length > 0 ? (
            odps.map((odp: any) => {
              const odcLabel = `ODC: ${odp.odc?.name || '-'} (${odp.odc?.region?.name || '-'})`;
              const usedPercent = odp.totalPorts > 0 ? Math.min(100, (odp.usedPorts / odp.totalPorts) * 100) : 0;
              return (
                <div
                  key={odp.id}
                  className="bg-white dark:bg-[#1D1D1D] rounded-xl p-5 border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between gap-3 h-full"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span
                        title={odp.code}
                        className="font-mono text-xs font-semibold text-neutral-950 dark:text-white block truncate"
                      >
                        {odp.code}
                      </span>
                      <h4
                        title={odp.name}
                        className="font-semibold text-neutral-950 dark:text-white text-sm mt-0.5 truncate"
                      >
                        {odp.name}
                      </h4>
                      <span
                        title={odcLabel}
                        className="block text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 truncate"
                      >
                        {odcLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {odp.isFull ? (
                        <span className="px-2 py-0.5 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0">
                          PENUH
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0">
                          TERSEDIA
                        </span>
                      )}

                      {/* Tombol Edit ODP */}
                      <button
                        onClick={() => openEditOdp(odp)}
                        title="Edit Titik ODP"
                        className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] hover:bg-neutral-100 dark:hover:bg-[#262626] rounded-lg transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {/* Tombol Hapus ODP */}
                      <button
                        onClick={() => {
                          if (
                            window.confirm(
                              `Apakah Anda yakin ingin menghapus titik ODP "${odp.name}" (${odp.code})? ODP hanya bisa dihapus jika tidak ada port yang terhubung ke pelanggan aktif.`
                            )
                          ) {
                            deleteOdpMutation.mutate(odp.id);
                          }
                        }}
                        disabled={deleteOdpMutation.isPending}
                        title="Hapus Titik ODP"
                        className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5 pt-2.5 border-t border-neutral-200 dark:border-neutral-800">
                      <div className="flex items-center justify-between gap-2 text-xs text-neutral-600 dark:text-neutral-400">
                        <span className="whitespace-nowrap">Kapasitas Port:</span>
                        <span className="font-semibold text-neutral-950 dark:text-white tabular-nums whitespace-nowrap">
                          {odp.usedPorts} / {odp.totalPorts} Terpakai ({odp.availablePorts} Sisa)
                        </span>
                      </div>
                      <div className="w-full bg-neutral-100 dark:bg-[#262626] rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full ${
                            odp.isFull ? 'bg-rose-500' : odp.usedPorts > 0 ? 'bg-[#FC4C13]' : 'bg-neutral-300 dark:bg-neutral-600'
                          }`}
                          style={{ width: `${usedPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* Ports visual dots */}
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                      {odp.ports?.map((p: any) => (
                        <div
                          key={p.id}
                          title={`Port ${p.portNumber}: ${p.isUsed ? 'Terpakai' : 'Kosong'}`}
                          className={`h-6 rounded flex items-center justify-center text-[10px] font-mono font-bold ${
                            p.isUsed
                              ? 'bg-[#FC4C13] text-white'
                              : 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                          }`}
                        >
                          {p.portNumber}
                        </div>
                      ))}
                    </div>

                    {/* Location & Share Bar */}
                    <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 text-[11px]">
                      {isValidCoord(odp.latitude, odp.longitude) ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setMapSelection({ type: 'odp', id: odp.id });
                              setActiveTab('map');
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer truncate"
                          >
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>Lihat di Peta</span>
                          </button>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopyCardLink(odp.id, odp.latitude, odp.longitude)}
                              title="Salin Link Peta OpenStreetMap"
                              className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] font-medium cursor-pointer"
                            >
                              {copiedCardId === odp.id ? (
                                <Check className="h-3 w-3 text-emerald-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedCardId === odp.id ? 'Disalin' : 'Salin'}</span>
                            </button>
                            <a
                              href={buildOsmShareUrl(odp.latitude, odp.longitude)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Buka di OpenStreetMap"
                              className="text-neutral-600 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditOdp(odp)}
                          className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 hover:underline font-medium cursor-pointer"
                        >
                          <MapPin className="h-3 w-3" />
                          <span>Belum ada koordinat — Atur</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full py-12 text-center text-xs text-neutral-600 dark:text-neutral-400">
              Belum ada titik ODP yang didaftarkan.
            </div>
          )}
        </div>
      )}

      {/* Tab Content: ODC */}
      {activeTab === 'odc' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {odcs?.map((odc: any) => {
            const regionLabel = `Wilayah: ${odc.region?.name || '-'}`;
            return (
              <div
                key={odc.id}
                className="bg-white dark:bg-[#1D1D1D] rounded-xl p-5 border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between gap-3 h-full"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span
                      title={odc.code}
                      className="font-mono text-xs font-semibold text-neutral-950 dark:text-white block truncate"
                    >
                      {odc.code}
                    </span>
                    <h4
                      title={odc.name}
                      className="font-semibold text-neutral-950 dark:text-white text-sm mt-0.5 truncate"
                    >
                      {odc.name}
                    </h4>
                    <p
                      title={regionLabel}
                      className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 truncate"
                    >
                      {regionLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEditOdc(odc)}
                      title="Edit Kabinet ODC"
                      className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] hover:bg-neutral-100 dark:hover:bg-[#262626] rounded-lg transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            `Apakah Anda yakin ingin menghapus kabinet ODC "${odc.name}" (${odc.code})? ODC hanya bisa dihapus jika tidak ada titik ODP aktif yang terhubung.`
                          )
                        ) {
                          deleteOdcMutation.mutate(odc.id);
                        }
                      }}
                      disabled={deleteOdcMutation.isPending}
                      title="Hapus Kabinet ODC"
                      className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="pt-2.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 flex items-center justify-between gap-2 border-t border-neutral-200 dark:border-neutral-800">
                  <span className="truncate">{odc._count?.odps || 0} Titik ODP terhubung</span>
                  {isValidCoord(odc.latitude, odc.longitude) ? (
                    <div className="flex items-center gap-2 shrink-0 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setMapSelection({ type: 'odc', id: odc.id });
                          setActiveTab('map');
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <MapPin className="h-3 w-3" />
                        <span>Peta</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyCardLink(odc.id, odc.latitude, odc.longitude)}
                        title="Salin Link Peta OpenStreetMap"
                        className="text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] cursor-pointer"
                      >
                        {copiedCardId === odc.id ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      <a
                        href={buildOsmShareUrl(odc.latitude, odc.longitude)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Buka di OpenStreetMap"
                        className="text-neutral-600 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEditOdc(odc)}
                      className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-medium shrink-0 cursor-pointer"
                    >
                      + Koordinat
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab Content: Regions */}
      {activeTab === 'regions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {regions?.map((reg: any) => {
            const descLabel = reg.description || 'Tidak ada keterangan tambahan';
            return (
              <div
                key={reg.id}
                className="bg-white dark:bg-[#1D1D1D] rounded-xl p-5 border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between gap-3 h-full"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <span
                      title={reg.code}
                      className="font-mono text-xs font-semibold text-neutral-950 dark:text-white block truncate"
                    >
                      {reg.code}
                    </span>
                    <h4
                      title={reg.name}
                      className="font-semibold text-neutral-950 dark:text-white text-sm mt-0.5 truncate"
                    >
                      {reg.name}
                    </h4>
                    <p
                      title={descLabel}
                      className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 truncate"
                    >
                      {descLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        setEditingRegion(reg);
                        setEditRegionForm({
                          code: reg.code || '',
                          name: reg.name || '',
                          description: reg.description || ''
                        });
                      }}
                      title="Edit Wilayah Layanan"
                      className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-[#FC4C13] hover:bg-neutral-100 dark:hover:bg-[#262626] rounded-lg transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            `Apakah Anda yakin ingin menghapus wilayah layanan "${reg.name}" (${reg.code})? Wilayah hanya bisa dihapus jika tidak ada kabinet ODC yang terdaftar di dalamnya.`
                          )
                        ) {
                          deleteRegionMutation.mutate(reg.id);
                        }
                      }}
                      disabled={deleteRegionMutation.isPending}
                      title="Hapus Wilayah Layanan"
                      className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="pt-2.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5 border-t border-neutral-200 dark:border-neutral-800">
                  <span>{reg._count?.odcs || 0} ODC di wilayah ini</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL EDIT ODP */}
      {editingOdp && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base flex items-center gap-2">
                <Pencil className="h-4 w-4 text-[#FC4C13]" />
                <span>Edit Titik ODP</span>
              </h3>
              <button onClick={() => setEditingOdp(null)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold cursor-pointer">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateOdpMutation.mutate({
                  id: editingOdp.id,
                  data: editOdpForm
                });
              }}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">ODC Induk</label>
                <select
                  required
                  value={editOdpForm.odcId}
                  onChange={(e) => setEditOdpForm({ ...editOdpForm, odcId: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  {odcs?.map((odc: any) => (
                    <option key={odc.id} value={odc.id}>
                      {odc.name} ({odc.code}) - {odc.region?.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Kode ODP</label>
                  <input
                    type="text"
                    required
                    value={editOdpForm.code}
                    onChange={(e) => setEditOdpForm({ ...editOdpForm, code: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama / Lokasi Titik ODP</label>
                  <input
                    type="text"
                    required
                    value={editOdpForm.name}
                    onChange={(e) => setEditOdpForm({ ...editOdpForm, name: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  />
                </div>
              </div>

              <CoordinatePicker
                latitude={editOdpForm.latitude}
                longitude={editOdpForm.longitude}
                onChange={({ latitude, longitude }) =>
                  setEditOdpForm((prev) => ({ ...prev, latitude, longitude }))
                }
                markerColor="orange"
                label="Titik Koordinat ODP (OpenStreetMap)"
              />

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingOdp(null)}
                  className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateOdpMutation.isPending}
                  className="px-4 py-2 bg-[#FC4C13] text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{updateOdpMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL EDIT ODC */}
      {editingOdc && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base flex items-center gap-2">
                <Pencil className="h-4 w-4 text-[#FC4C13]" />
                <span>Edit Kabinet ODC</span>
              </h3>
              <button onClick={() => setEditingOdc(null)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold cursor-pointer">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateOdcMutation.mutate({
                  id: editingOdc.id,
                  data: editOdcForm
                });
              }}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Wilayah Layanan</label>
                <select
                  required
                  value={editOdcForm.regionId}
                  onChange={(e) => setEditOdcForm({ ...editOdcForm, regionId: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  {regions?.map((r: any) => (
                    <option key={r.id} value={r.id}>{r.name} ({r.code})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Kode ODC</label>
                  <input
                    type="text"
                    required
                    value={editOdcForm.code}
                    onChange={(e) => setEditOdcForm({ ...editOdcForm, code: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama ODC</label>
                  <input
                    type="text"
                    required
                    value={editOdcForm.name}
                    onChange={(e) => setEditOdcForm({ ...editOdcForm, name: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={editOdcForm.description}
                  onChange={(e) => setEditOdcForm({ ...editOdcForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <CoordinatePicker
                latitude={editOdcForm.latitude}
                longitude={editOdcForm.longitude}
                onChange={({ latitude, longitude }) =>
                  setEditOdcForm((prev) => ({ ...prev, latitude, longitude }))
                }
                markerColor="blue"
                label="Titik Koordinat ODC (OpenStreetMap)"
              />

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingOdc(null)}
                  className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateOdcMutation.isPending}
                  className="px-4 py-2 bg-[#FC4C13] text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{updateOdcMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL EDIT WILAYAH */}
      {editingRegion && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base flex items-center gap-2">
                <Pencil className="h-4 w-4 text-[#FC4C13]" />
                <span>Edit Wilayah Layanan</span>
              </h3>
              <button onClick={() => setEditingRegion(null)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateRegionMutation.mutate({
                  id: editingRegion.id,
                  data: editRegionForm
                });
              }}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Kode Wilayah</label>
                <input
                  type="text"
                  required
                  value={editRegionForm.code}
                  onChange={(e) => setEditRegionForm({ ...editRegionForm, code: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama Wilayah</label>
                <input
                  type="text"
                  required
                  value={editRegionForm.name}
                  onChange={(e) => setEditRegionForm({ ...editRegionForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={editRegionForm.description}
                  onChange={(e) => setEditRegionForm({ ...editRegionForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingRegion(null)}
                  className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateRegionMutation.isPending}
                  className="px-4 py-2 bg-[#FC4C13] text-white rounded-xl font-semibold flex items-center gap-1.5 shadow-sm"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{updateRegionMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Add ODP */}
      {showAddOdp && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Tambah Titik ODP Baru</h3>
              <button onClick={() => setShowAddOdp(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold cursor-pointer">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createOdpMutation.mutate({ ...odpForm, totalPorts: Number(odpForm.totalPorts) });
              }}
              className="space-y-3 text-xs"
            >
              {/* Dropdown Filter Wilayah untuk Menyortir ODC */}
              <div>
                <label className="flex items-center gap-1.5 font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                  <MapPin className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Filter Wilayah Layanan (Opsional)</span>
                </label>
                <select
                  value={selectedRegionForOdp}
                  onChange={(e) => {
                    setSelectedRegionForOdp(e.target.value);
                    setOdpForm({ ...odpForm, odcId: '' });
                  }}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value="">-- Semua Wilayah Layanan --</option>
                  {regions?.map((r: any) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.code})
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 block">
                  Pilih wilayah untuk menyortir ODC terkait secara instan
                </span>
              </div>

              {/* Dropdown Pilih ODC Induk */}
              <div>
                <label className="flex items-center gap-1.5 font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                  <Server className="h-3.5 w-3.5 text-[#FC4C13]" />
                  <span>Pilih ODC Induk <span className="text-rose-600 dark:text-rose-400">*</span></span>
                </label>
                <select
                  required
                  value={odpForm.odcId}
                  onChange={(e) => setOdpForm({ ...odpForm, odcId: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                >
                  <option value="">
                    {selectedRegionForOdp
                      ? '-- Pilih ODC di Wilayah Ini --'
                      : '-- Pilih ODC Induk --'}
                  </option>
                  {(selectedRegionForOdp
                    ? odcs?.filter((o: any) => o.regionId === selectedRegionForOdp)
                    : odcs
                  )?.map((odc: any) => (
                    <option key={odc.id} value={odc.id}>
                      {odc.name} ({odc.code}) - {odc.region?.name}
                    </option>
                  ))}
                </select>
                {selectedRegionForOdp &&
                  odcs?.filter((o: any) => o.regionId === selectedRegionForOdp).length === 0 && (
                    <span className="text-[11px] text-amber-600 dark:text-amber-400 mt-1 block">
                      Belum ada ODC yang terdaftar di wilayah ini.
                    </span>
                  )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Kode ODP (Unik)</label>
                  <input
                    type="text"
                    required
                    placeholder="misal: ODP-DAGO-01/02"
                    value={odpForm.code}
                    onChange={(e) => setOdpForm({ ...odpForm, code: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama / Lokasi Titik ODP</label>
                  <input
                    type="text"
                    required
                    placeholder="misal: ODP Tiang Depan Indomaret Dago"
                    value={odpForm.name}
                    onChange={(e) => setOdpForm({ ...odpForm, name: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Jumlah Port</label>
                <select
                  value={odpForm.totalPorts}
                  onChange={(e) => setOdpForm({ ...odpForm, totalPorts: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  <option value={8}>8 Port</option>
                  <option value={16}>16 Port</option>
                  <option value={24}>24 Port</option>
                </select>
                <span className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                  Sistem akan membuat port 1 sampai {odpForm.totalPorts} secara otomatis.
                </span>
              </div>

              <CoordinatePicker
                latitude={odpForm.latitude}
                longitude={odpForm.longitude}
                onChange={({ latitude, longitude }) =>
                  setOdpForm((prev) => ({ ...prev, latitude, longitude }))
                }
                markerColor="orange"
                label="Titik Koordinat ODP (OpenStreetMap)"
              />

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddOdp(false)}
                  className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createOdpMutation.isPending}
                  className="px-4 py-2 bg-[#FC4C13] text-white rounded-xl font-semibold cursor-pointer disabled:opacity-50"
                >
                  {createOdpMutation.isPending ? 'Menyimpan...' : 'Simpan ODP'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Add Region */}
      {showAddRegion && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Tambah Wilayah Layanan</h3>
              <button onClick={() => setShowAddRegion(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createRegionMutation.mutate(regionForm);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Kode Wilayah</label>
                <input
                  type="text"
                  required
                  placeholder="misal: BDG-SELATAN"
                  value={regionForm.code}
                  onChange={(e) => setRegionForm({ ...regionForm, code: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama Wilayah</label>
                <input
                  type="text"
                  required
                  placeholder="misal: Bandung Selatan (Dayeuhkolot)"
                  value={regionForm.name}
                  onChange={(e) => setRegionForm({ ...regionForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Keterangan</label>
                <input
                  type="text"
                  placeholder="Opsional"
                  value={regionForm.description}
                  onChange={(e) => setRegionForm({ ...regionForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddRegion(false)} className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-xl transition-colors cursor-pointer">Batal</button>
                <button type="submit" disabled={createRegionMutation.isPending} className="px-4 py-2 bg-[#FC4C13] text-white rounded-xl font-semibold disabled:opacity-50">{createRegionMutation.isPending ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Add ODC */}
      {showAddOdc && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">Tambah Kabinet ODC</h3>
              <button onClick={() => setShowAddOdc(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white font-bold cursor-pointer">✕</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createOdcMutation.mutate(odcForm);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Wilayah Layanan</label>
                <select
                  required
                  value={odcForm.regionId}
                  onChange={(e) => setOdcForm({ ...odcForm, regionId: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                >
                  <option value="">-- Pilih Wilayah --</option>
                  {regions?.map((r: any) => (
                    <option key={r.id} value={r.id}>{r.name} ({r.code})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Kode ODC</label>
                  <input
                    type="text"
                    required
                    placeholder="misal: ODC-DAGO-02"
                    value={odcForm.code}
                    onChange={(e) => setOdcForm({ ...odcForm, code: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nama ODC</label>
                  <input
                    type="text"
                    required
                    placeholder="misal: ODC Dago Atas"
                    value={odcForm.name}
                    onChange={(e) => setOdcForm({ ...odcForm, name: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Keterangan (Opsional)</label>
                <input
                  type="text"
                  placeholder="misal: Depan Alfamart Simpang Dago"
                  value={odcForm.description}
                  onChange={(e) => setOdcForm({ ...odcForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <CoordinatePicker
                latitude={odcForm.latitude}
                longitude={odcForm.longitude}
                onChange={({ latitude, longitude }) =>
                  setOdcForm((prev) => ({ ...prev, latitude, longitude }))
                }
                markerColor="blue"
                label="Titik Koordinat ODC (OpenStreetMap)"
              />

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddOdc(false)} className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-semibold rounded-xl transition-colors cursor-pointer">Batal</button>
                <button type="submit" disabled={createOdcMutation.isPending} className="px-4 py-2 bg-[#FC4C13] text-white rounded-xl font-semibold disabled:opacity-50 cursor-pointer">{createOdcMutation.isPending ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
