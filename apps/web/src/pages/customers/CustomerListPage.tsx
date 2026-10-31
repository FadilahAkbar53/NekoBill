import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Link } from 'react-router-dom';
import {
  Users,
  Search,
  UserPlus,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Phone,
  MapPin,
  Wifi,
  Pencil,
  Save,
  Clock,
  Network
} from 'lucide-react';
import { CustomerStatus } from '@isp/shared';

export const CustomerListPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [activeCustomerForAction, setActiveCustomerForAction] = useState<any | null>(null);
  const [statusActionReason, setStatusActionReason] = useState('');

  // Edit Customer State
  const [editingCustomer, setEditingCustomer] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    altPhone: '',
    email: '',
    installationAddress: '',
    rtRw: '',
    village: '',
    district: '',
    packageId: '',
    notes: ''
  });

  // Fetch customers
  const { data, isLoading } = useQuery({
    queryKey: ['customers', searchTerm, selectedStatus],
    queryFn: async () => {
      const res = await api.get('/customers', {
        params: {
          search: searchTerm || undefined,
          status: selectedStatus || undefined
        }
      });
      return res.data;
    }
  });

  // Fetch active packages for editing
  const { data: packages } = useQuery({
    queryKey: ['packages', 'active'],
    queryFn: async () => (await api.get('/packages', { params: { active: 'true' } })).data.data
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, reason }: { id: string; status: CustomerStatus; reason?: string }) => {
      await api.patch(`/customers/${id}/status`, { status, reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setActiveCustomerForAction(null);
      setStatusActionReason('');
    }
  });

  const updateCustomerMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      await api.put(`/customers/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      setEditingCustomer(null);
    }
  });

  const openEditModal = (c: any) => {
    setEditingCustomer(c);
    setEditForm({
      fullName: c.fullName || '',
      phone: c.phone || '',
      altPhone: c.altPhone || '',
      email: c.email || '',
      installationAddress: c.installationAddress || '',
      rtRw: c.rtRw || '',
      village: c.village || '',
      district: c.district || '',
      packageId: c.services?.[0]?.packageId || '',
      notes: c.notes || ''
    });
  };

  const handlePhoneInput = (val: string, field: 'phone' | 'altPhone') => {
    let cleaned = val.replace(/[^\d+]/g, '');
    if (cleaned.includes('+')) {
      cleaned = '+' + cleaned.replace(/\+/g, '');
    }
    cleaned = cleaned.slice(0, 16);
    setEditForm((prev) => ({ ...prev, [field]: cleaned }));
  };

  const getStatusBadge = (status: CustomerStatus) => {
    switch (status) {
      case CustomerStatus.ACTIVE:
        return <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-semibold">Aktif</span>;
      case CustomerStatus.ISOLATED:
        return <span className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-semibold">Terisolir</span>;
      case CustomerStatus.SURVEY_PENDING:
        return <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-semibold">Menunggu Survei</span>;
      case CustomerStatus.SCHEDULED:
        return <span className="px-2.5 py-1 bg-sky-100 text-sky-800 rounded-full text-xs font-semibold">Terjadwal</span>;
      case CustomerStatus.TERMINATED:
        return <span className="px-2.5 py-1 bg-slate-200 text-slate-700 rounded-full text-xs font-semibold">Berhenti</span>;
      default:
        return <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-semibold">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-sky-600" />
            <span>Manajemen Pelanggan FTTH</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daftar seluruh pelanggan, status sambungan PPPoE, dan penetapan ODP port.
          </p>
        </div>
        <Link
          to="/customers/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
        >
          <UserPlus className="h-4 w-4" />
          <span>Pendaftaran Pelanggan Baru</span>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama, ID pelanggan, nomor WhatsApp, atau alamat..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
          >
            <option value="">Semua Status</option>
            <option value={CustomerStatus.ACTIVE}>Aktif</option>
            <option value={CustomerStatus.ISOLATED}>Terisolir</option>
            <option value={CustomerStatus.SURVEY_PENDING}>Menunggu Survei</option>
            <option value={CustomerStatus.SCHEDULED}>Terjadwal</option>
            <option value={CustomerStatus.TERMINATED}>Berhenti</option>
          </select>
        </div>
      </div>

      {/* Customer Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100/80 text-slate-700 uppercase font-bold text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">No. Pelanggan</th>
                <th className="py-3.5 px-4">Nama Pelanggan</th>
                <th className="py-3.5 px-4">Paket & Layanan</th>
                <th className="py-3.5 px-4">ODP & Port</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Memuat data pelanggan...
                  </td>
                </tr>
              ) : data?.data && data.data.length > 0 ? (
                data.data.map((c: any) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-4 font-mono font-semibold text-sky-700 text-sm">{c.customerNumber}</td>
                    <td className="py-4 px-4">
                      <div className="font-semibold text-slate-900 text-sm">{c.fullName}</div>
                      <div className="flex items-center gap-3 text-slate-500 text-xs mt-1">
                        <span className="flex items-center gap-1 font-mono">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          <span>{c.phone}</span>
                        </span>
                        <span className="flex items-center gap-1 truncate max-w-xs" title={c.installationAddress}>
                          <MapPin className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                          <span>{c.installationAddress}</span>
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      {c.activeService ? (
                        <div>
                          <div className="font-semibold text-slate-800 text-sm">{c.activeService.packageName}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {c.activeService.speedMbps} Mbps • Rp {c.activeService.monthlyFee.toLocaleString('id-ID')}/bln
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      {c.activeService?.odpCode ? (
                        <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-700">
                          <Wifi className="h-4 w-4 text-sky-600" />
                          <span>
                            {c.activeService.odpCode} (Port {c.activeService.portNumber})
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-xs">Belum terhubung ODP</span>
                      )}
                    </td>
                    <td className="py-4 px-4">{getStatusBadge(c.status)}</td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Tombol Edit Pelanggan */}
                        <button
                          onClick={() => openEditModal(c)}
                          title="Edit Data Pelanggan"
                          className="px-3 py-1.5 text-sky-700 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit</span>
                        </button>

                        <button
                          onClick={() => setActiveCustomerForAction(c)}
                          className="px-3 py-1.5 text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                        >
                          Kelola Status
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Tidak ditemukan data pelanggan yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL EDIT DATA PELANGGAN */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div>
                <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
                  <Pencil className="h-4 w-4 text-sky-600" />
                  <span>Edit Data Pelanggan</span>
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  ID: {editingCustomer.customerNumber} • Terdaftar sejak {new Date(editingCustomer.createdAt).toLocaleDateString('id-ID')}
                </p>
              </div>
              <button
                onClick={() => setEditingCustomer(null)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateCustomerMutation.mutate({
                  id: editingCustomer.id,
                  payload: editForm
                });
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nomor WhatsApp Aktif</label>
                  <input
                    type="tel"
                    required
                    maxLength={16}
                    value={editForm.phone}
                    onChange={(e) => handlePhoneInput(e.target.value, 'phone')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Telepon Alternatif (Opsional)</label>
                  <input
                    type="tel"
                    maxLength={16}
                    value={editForm.altPhone}
                    onChange={(e) => handlePhoneInput(e.target.value, 'altPhone')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Pelanggan</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Alamat Pemasangan</label>
                  <textarea
                    rows={2}
                    required
                    value={editForm.installationAddress}
                    onChange={(e) => setEditForm({ ...editForm, installationAddress: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kelurahan / Desa</label>
                  <input
                    type="text"
                    value={editForm.village}
                    onChange={(e) => setEditForm({ ...editForm, village: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kecamatan</label>
                  <input
                    type="text"
                    value={editForm.district}
                    onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Paket Layanan Internet</label>
                  <select
                    value={editForm.packageId}
                    onChange={(e) => setEditForm({ ...editForm, packageId: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                  >
                    <option value="">-- Pertahankan Paket Saat Ini --</option>
                    {packages?.map((pkg: any) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.name} ({pkg.speedMbps} Mbps) - Rp {pkg.monthlyFee.toLocaleString('id-ID')}/bln
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Catatan Tambahan</label>
                  <input
                    type="text"
                    placeholder="misal: Pelanggan minta pasang stopkontak dekat TV..."
                    value={editForm.notes}
                    onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateCustomerMutation.isPending}
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-xl flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>{updateCustomerMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Action Modal (Change Status: Activate / Isolate / Terminate) */}
      {activeCustomerForAction && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div>
                <h3 className="font-bold text-slate-800 text-base">Kelola Status Pelanggan</h3>
                <p className="text-xs text-slate-500">{activeCustomerForAction.fullName} ({activeCustomerForAction.customerNumber})</p>
              </div>
              <button
                onClick={() => setActiveCustomerForAction(null)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Alasan / Catatan Aksi</label>
              <textarea
                rows={2}
                placeholder="misal: Isolir tunggakan tagihan 2 bulan..."
                value={statusActionReason}
                onChange={(e) => setStatusActionReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>

            <div className="space-y-2 pt-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Pilih Perubahan Status
              </div>

              {activeCustomerForAction.status !== CustomerStatus.ACTIVE && (
                <button
                  type="button"
                  onClick={() =>
                    updateStatusMutation.mutate({
                      id: activeCustomerForAction.id,
                      status: CustomerStatus.ACTIVE,
                      reason: statusActionReason
                    })
                  }
                  className="w-full py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Aktifkan Layanan (Status Aktif)</span>
                </button>
              )}

              {activeCustomerForAction.status !== CustomerStatus.ISOLATED && (
                <button
                  type="button"
                  onClick={() =>
                    updateStatusMutation.mutate({
                      id: activeCustomerForAction.id,
                      status: CustomerStatus.ISOLATED,
                      reason: statusActionReason
                    })
                  }
                  className="w-full py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>Isolir Layanan (Tunggakan - Tangguhkan Tagihan Baru)</span>
                </button>
              )}

              {activeCustomerForAction.status !== CustomerStatus.TERMINATED && (
                <button
                  type="button"
                  onClick={() =>
                    updateStatusMutation.mutate({
                      id: activeCustomerForAction.id,
                      status: CustomerStatus.TERMINATED,
                      reason: statusActionReason
                    })
                  }
                  className="w-full py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Putus Berlangganan (Lepas Port ODP)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
