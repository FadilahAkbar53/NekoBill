import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { StaffSubRole } from '@isp/shared';
import {
  Users,
  UserPlus,
  ShieldCheck,
  Wrench,
  CreditCard,
  Phone,
  Mail,
  Pencil,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  Info,
  Lock,
  Sparkles
} from 'lucide-react';

export const StaffManagementPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedStaffForEdit, setSelectedStaffForEdit] = useState<any | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<any | null>(null);

  // Form states for Create
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createPhone, setCreatePhone] = useState('');
  const [createSubRole, setCreateSubRole] = useState<StaffSubRole>(StaffSubRole.BILLING_ADMIN);

  // Form states for Edit
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSubRole, setEditSubRole] = useState<StaffSubRole>(StaffSubRole.BILLING_ADMIN);
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [editNewPassword, setEditNewPassword] = useState('');

  // Fetch Staff and dynamic Quota
  const { data, isLoading, error } = useQuery({
    queryKey: ['staff-management'],
    queryFn: async () => {
      const res = await api.get('/staff');
      return res.data.data;
    }
  });

  // Create Staff Mutation
  const createMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/staff', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-management'] });
      setShowCreateModal(false);
      resetCreateForm();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Gagal menambahkan akun staf');
    }
  });

  // Update Staff Mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) =>
      api.put(`/staff/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-management'] });
      setShowEditModal(false);
      setSelectedStaffForEdit(null);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Gagal memperbarui data staf');
    }
  });

  // Toggle Active Status Mutation
  const toggleStatusMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/staff/${id}/toggle`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-management'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Gagal mengubah status aktif staf');
    }
  });

  // Delete Staff Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/staff/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-management'] });
      setStaffToDelete(null);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Gagal menghapus akun staf');
    }
  });

  const resetCreateForm = () => {
    setCreateName('');
    setCreateEmail('');
    setCreatePassword('');
    setCreatePhone('');
    setCreateSubRole(StaffSubRole.BILLING_ADMIN);
  };

  const openEditModal = (staff: any) => {
    setSelectedStaffForEdit(staff);
    setEditName(staff.fullName || '');
    setEditPhone(staff.phone || '');
    setEditSubRole(staff.subRole || StaffSubRole.BILLING_ADMIN);
    setEditIsActive(staff.isActive);
    setEditNewPassword('');
    setShowEditModal(true);
  };

  const getSubRoleBadge = (subRole?: string) => {
    switch (subRole) {
      case StaffSubRole.BILLING_ADMIN:
        return (
          <span className="px-2.5 py-1 bg-sky-100 text-sky-800 border border-sky-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <CreditCard className="h-3.5 w-3.5 text-sky-600" />
            <span>Admin Kasir (Billing)</span>
          </span>
        );
      case StaffSubRole.TECHNICIAN:
        return (
          <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <Wrench className="h-3.5 w-3.5 text-amber-700" />
            <span>Teknisi Lapangan</span>
          </span>
        );
      case StaffSubRole.CUSTOMER_SERVICE:
        return (
          <span className="px-2.5 py-1 bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <Users className="h-3.5 w-3.5 text-indigo-700" />
            <span>Customer Service</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold">
            {subRole || 'Staf Operasional'}
          </span>
        );
    }
  };

  const quota = data?.quota || { currentCount: 0, maxStaff: 2, planTier: 'STARTER', remainingSlots: 2, isQuotaFull: false };
  const staffList = data?.staffList || [];
  const quotaPercent = Math.min(100, Math.round((quota.currentCount / (quota.maxStaff || 1)) * 100));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-sky-600" />
            <span>Manajemen Akun Staf Operasional</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola hak akses akun pegawai ISP Anda (Admin Kasir & Teknisi Lapangan). Kuota akun diatur dinamis sesuai paket SaaS Anda.
          </p>
        </div>

        <button
          onClick={() => {
            if (quota.isQuotaFull) {
              alert(
                `Batas kuota staf untuk tenant Anda (${quota.maxStaff} staf) telah penuh. Silakan upgrade paket atau hubungi Administrator untuk menambah kuota.`
              );
              return;
            }
            resetCreateForm();
            setShowCreateModal(true);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer ${
            quota.isQuotaFull
              ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
              : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sky-600/30'
          }`}
        >
          <UserPlus className="h-4 w-4" />
          <span>Tambah Akun Staf</span>
        </button>
      </div>

      {/* Dynamic Quota Banner Card (Never Hardcoded, from Database) */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-sky-950 text-white rounded-2xl p-5 shadow-lg border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm md:text-base">
                  Kuota Staf ISP: {quota.currentCount} / {quota.maxStaff} Akun Terpakai
                </span>
                <span className="px-2 py-0.5 bg-sky-500/30 text-sky-200 border border-sky-400/30 rounded-full text-[10px] font-mono font-bold uppercase">
                  Paket {quota.planTier}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {quota.remainingSlots > 0 ? (
                  <span>Tersedia <strong>{quota.remainingSlots} slot staf lagi</strong> yang dapat didaftarkan.</span>
                ) : (
                  <span className="text-amber-300 font-semibold">
                    Semua kuota staf terisi penuh ({quota.maxStaff} dari {quota.maxStaff} akun).
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block">Kapasitas Kuota</span>
            <span className="text-xl font-black text-sky-400">{quotaPercent}%</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
          <div
            className={`h-2.5 rounded-full transition-all duration-500 ${
              quotaPercent >= 100
                ? 'bg-rose-500'
                : quotaPercent >= 75
                ? 'bg-amber-400'
                : 'bg-emerald-400'
            }`}
            style={{ width: `${quotaPercent}%` }}
          />
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-0.5">
          <Info className="h-3.5 w-3.5 text-sky-400 flex-shrink-0" />
          <span>
            Batas kuota staf ini terhubung langsung dengan konfigurasi tenant di database (dapat di-upgrade fleksibel via panel admin tanpa perubahan kode).
          </span>
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-white">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-800 text-sm">Daftar Pegawai & Akun Staf Aktif</h3>
            <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-mono font-semibold">
              {staffList.length} Akun
            </span>
          </div>
          <span className="text-xs text-slate-500 hidden sm:inline">
            Role Staf: Admin Kasir & Teknisi Lapangan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100/80 text-slate-700 uppercase font-bold text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">Nama Pegawai</th>
                <th className="py-3.5 px-4">Kategori Peran</th>
                <th className="py-3.5 px-4">Kontak WhatsApp</th>
                <th className="py-3.5 px-4">Status Akun</th>
                <th className="py-3.5 px-4">Tanggal Dibuat</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                    Memuat data staf...
                  </td>
                </tr>
              ) : staffList && staffList.length > 0 ? (
                staffList.map((st: any) => (
                  <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-4">
                      <div className="font-semibold text-slate-900 text-sm">{st.fullName}</div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5 font-mono">
                        <Mail className="h-3 w-3 text-slate-400" />
                        <span>{st.email}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4">{getSubRoleBadge(st.subRole)}</td>

                    <td className="py-4 px-4 font-mono text-slate-700 text-xs">
                      {st.phone ? (
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          <span>{st.phone}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">-</span>
                      )}
                    </td>

                    <td className="py-4 px-4">
                      <button
                        type="button"
                        onClick={() => toggleStatusMutation.mutate(st.id)}
                        title={st.isActive ? 'Klik untuk menonaktifkan akun' : 'Klik untuk mengaktifkan akun'}
                        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          st.isActive ? 'bg-emerald-600' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            st.isActive ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span className={`text-xs font-semibold ml-2 ${st.isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {st.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>

                    <td className="py-4 px-4 text-xs text-slate-500">
                      {new Date(st.createdAt).toLocaleDateString('id-ID')}
                    </td>

                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(st)}
                          className="px-2.5 py-1.5 text-sky-700 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
                          title="Edit Akun Staf"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => setStaffToDelete(st)}
                          className="p-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg text-xs transition-all cursor-pointer"
                          title="Hapus Akun Staf"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Users className="h-8 w-8 text-slate-300" />
                      <span className="font-semibold text-slate-700">Belum ada akun staf yang didaftarkan.</span>
                      <span className="text-slate-400 text-[11px]">
                        Klik tombol "+ Tambah Akun Staf" di atas untuk menambahkan Admin Kasir atau Teknisi Anda.
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah Staf Baru */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Tambah Akun Staf Baru</h3>
                <p className="text-slate-400 text-[11px]">
                  Daftarkan pegawai dengan hak akses operasional (Kasir atau Teknisi)
                </p>
              </div>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  resetCreateForm();
                }}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                const trimmedName = createName.trim();
                const cleanEmail = createEmail.trim().toLowerCase();
                const cleanPhone = createPhone.trim();

                if (trimmedName.length < 3 || trimmedName.length > 70) {
                  alert('Nama lengkap pegawai harus antara 3 hingga 70 karakter');
                  return;
                }
                if (!cleanEmail.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/) || cleanEmail.length > 100) {
                  alert('Format email login akun tidak valid atau melebihi batas');
                  return;
                }
                if (createPassword.length < 6 || createPassword.length > 64) {
                  alert('Password awal login harus antara 6 hingga 64 karakter');
                  return;
                }
                if (cleanPhone && (cleanPhone.length < 10 || cleanPhone.length > 15)) {
                  alert('Nomor WhatsApp / HP harus berupa angka dengan panjang 10 hingga 15 digit (contoh: 081234567890)');
                  return;
                }

                createMutation.mutate({
                  fullName: trimmedName,
                  email: cleanEmail,
                  password: createPassword,
                  phone: cleanPhone || undefined,
                  subRole: createSubRole
                });
              }}
              className="space-y-3.5"
            >
              {/* Anti-Autofill Honeypot Decoys to prevent Chrome/Edge from injecting saved credentials */}
              <div className="hidden" aria-hidden="true" style={{ display: 'none' }}>
                <input type="text" name="fake_username_anti_autofill" tabIndex={-1} autoComplete="off" defaultValue="" />
                <input type="password" name="fake_password_anti_autofill" tabIndex={-1} autoComplete="new-password" defaultValue="" />
              </div>
              {/* Kategori Peran (Pilihan Kasir vs Teknisi) */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Kategori Peran Staf <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    onClick={() => setCreateSubRole(StaffSubRole.BILLING_ADMIN)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      createSubRole === StaffSubRole.BILLING_ADMIN
                        ? 'border-sky-500 bg-sky-50/70 text-sky-900 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <CreditCard className="h-4 w-4 text-sky-600" />
                      <input
                        type="radio"
                        checked={createSubRole === StaffSubRole.BILLING_ADMIN}
                        onChange={() => setCreateSubRole(StaffSubRole.BILLING_ADMIN)}
                        className="text-sky-600 cursor-pointer"
                      />
                    </div>
                    <span className="font-bold text-xs block">Admin Kasir</span>
                    <span className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Catat pembayaran, verifikasi bukti transfer & kelola invoice.
                    </span>
                  </div>

                  <div
                    onClick={() => setCreateSubRole(StaffSubRole.TECHNICIAN)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      createSubRole === StaffSubRole.TECHNICIAN
                        ? 'border-amber-500 bg-amber-50/70 text-amber-900 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Wrench className="h-4 w-4 text-amber-600" />
                      <input
                        type="radio"
                        checked={createSubRole === StaffSubRole.TECHNICIAN}
                        onChange={() => setCreateSubRole(StaffSubRole.TECHNICIAN)}
                        className="text-amber-600 cursor-pointer"
                      />
                    </div>
                    <span className="font-bold text-xs block">Teknisi Lapangan</span>
                    <span className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Kelola port ODP, survei kabel, dan aktivasi ONT pelanggan.
                    </span>
                  </div>
                </div>
              </div>

              {/* Nama Lengkap */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">
                    Nama Lengkap Pegawai <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {createName.length}/70
                  </span>
                </div>
                <input
                  type="text"
                  name="staff_new_fullname_unique"
                  autoComplete="off"
                  required
                  minLength={3}
                  maxLength={70}
                  placeholder="misal: Ahmad Fauzi"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value.slice(0, 70))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>

              {/* Email Login */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">
                    Email Login Akun <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {createEmail.length}/100
                  </span>
                </div>
                <input
                  type="email"
                  name="staff_new_email_unique"
                  id="staff_new_email_unique"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                  required
                  maxLength={100}
                  placeholder="misal: ahmad.kasir@isp.net"
                  value={createEmail}
                  onChange={(e) => setCreateEmail(e.target.value.trim().toLowerCase().slice(0, 100))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 font-mono"
                />
              </div>

              {/* Password Awal */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">
                    Password Awal Login <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {createPassword.length}/64
                  </span>
                </div>
                <input
                  type="password"
                  name="staff_new_password_unique"
                  id="staff_new_password_unique"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  maxLength={64}
                  placeholder="Minimal 6 karakter"
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value.slice(0, 64))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 font-mono"
                />
              </div>

              {/* No WhatsApp */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">
                    Nomor WhatsApp / HP Pegawai
                  </label>
                  <span
                    className={`text-[10px] font-mono ${
                      createPhone.length > 0 && (createPhone.length < 10 || createPhone.length > 15)
                        ? 'text-amber-600 font-bold'
                        : 'text-slate-400'
                    }`}
                  >
                    {createPhone.length}/15 digit
                  </span>
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={15}
                  name="staff_new_phone_unique"
                  autoComplete="off"
                  placeholder="misal: 081234567890"
                  value={createPhone}
                  onChange={(e) => {
                    const cleanDigits = e.target.value.replace(/[^0-9]/g, '').slice(0, 15);
                    setCreatePhone(cleanDigits);
                  }}
                  className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-xs focus:outline-none focus:ring-2 font-mono ${
                    createPhone.length > 0 && (createPhone.length < 10 || createPhone.length > 15)
                      ? 'border-amber-300 focus:ring-amber-500/20 focus:border-amber-500'
                      : 'border-slate-200 focus:ring-sky-500/20 focus:border-sky-500'
                  }`}
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Hanya angka, panjang 10 - 15 digit (opsional)
                </span>
                {createPhone.length > 0 && createPhone.length < 10 && (
                  <span className="text-[10px] text-amber-600 font-semibold mt-0.5 block">
                    ⚠️ Nomor telepon minimal 10 digit (saat ini {createPhone.length} digit)
                  </span>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    resetCreateForm();
                  }}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold shadow-md shadow-sky-600/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Menyimpan...' : 'Simpan & Buat Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Staf */}
      {showEditModal && selectedStaffForEdit && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Edit Data Akun Staf</h3>
                <p className="text-slate-400 text-[11px] font-mono">{selectedStaffForEdit.email}</p>
              </div>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setSelectedStaffForEdit(null);
                  setEditNewPassword('');
                }}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                const trimmedName = editName.trim();
                const cleanPhone = editPhone.trim();

                if (trimmedName.length < 3 || trimmedName.length > 70) {
                  alert('Nama lengkap pegawai harus antara 3 hingga 70 karakter');
                  return;
                }
                if (cleanPhone && (cleanPhone.length < 10 || cleanPhone.length > 15)) {
                  alert('Nomor WhatsApp / HP harus berupa angka dengan panjang 10 hingga 15 digit (contoh: 081234567890)');
                  return;
                }
                if (editNewPassword && (editNewPassword.length < 6 || editNewPassword.length > 64)) {
                  alert('Password baru harus antara 6 hingga 64 karakter');
                  return;
                }

                updateMutation.mutate({
                  id: selectedStaffForEdit.id,
                  payload: {
                    fullName: trimmedName,
                    phone: cleanPhone || null,
                    subRole: editSubRole,
                    isActive: editIsActive,
                    password: editNewPassword ? editNewPassword : undefined
                  }
                });
              }}
              className="space-y-3.5"
            >
              {/* Anti-Autofill Honeypot Decoys to prevent Chrome/Edge from injecting saved credentials */}
              <div className="hidden" aria-hidden="true" style={{ display: 'none' }}>
                <input type="text" name="fake_username_anti_autofill_edit" tabIndex={-1} autoComplete="off" defaultValue="" />
                <input type="password" name="fake_password_anti_autofill_edit" tabIndex={-1} autoComplete="new-password" defaultValue="" />
              </div>
              {/* Kategori Peran */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Kategori Peran Staf</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    onClick={() => setEditSubRole(StaffSubRole.BILLING_ADMIN)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      editSubRole === StaffSubRole.BILLING_ADMIN
                        ? 'border-sky-500 bg-sky-50/70 text-sky-900 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <CreditCard className="h-4 w-4 text-sky-600" />
                      <input
                        type="radio"
                        checked={editSubRole === StaffSubRole.BILLING_ADMIN}
                        onChange={() => setEditSubRole(StaffSubRole.BILLING_ADMIN)}
                        className="text-sky-600 cursor-pointer"
                      />
                    </div>
                    <span className="font-bold text-xs block">Admin Kasir</span>
                    <span className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Akses billing, kasir, invoice, dan kuitansi.
                    </span>
                  </div>

                  <div
                    onClick={() => setEditSubRole(StaffSubRole.TECHNICIAN)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      editSubRole === StaffSubRole.TECHNICIAN
                        ? 'border-amber-500 bg-amber-50/70 text-amber-900 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Wrench className="h-4 w-4 text-amber-600" />
                      <input
                        type="radio"
                        checked={editSubRole === StaffSubRole.TECHNICIAN}
                        onChange={() => setEditSubRole(StaffSubRole.TECHNICIAN)}
                        className="text-amber-600 cursor-pointer"
                      />
                    </div>
                    <span className="font-bold text-xs block">Teknisi Lapangan</span>
                    <span className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      Akses ODP, port mapping, dan aktivasi fisik.
                    </span>
                  </div>
                </div>
              </div>

              {/* Nama Lengkap */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">Nama Lengkap</label>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {editName.length}/70
                  </span>
                </div>
                <input
                  type="text"
                  name="staff_edit_fullname_unique"
                  autoComplete="off"
                  required
                  minLength={3}
                  maxLength={70}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value.slice(0, 70))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>

              {/* Nomor Telepon */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">Nomor WhatsApp / HP</label>
                  <span
                    className={`text-[10px] font-mono ${
                      editPhone.length > 0 && (editPhone.length < 10 || editPhone.length > 15)
                        ? 'text-amber-600 font-bold'
                        : 'text-slate-400'
                    }`}
                  >
                    {editPhone.length}/15 digit
                  </span>
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={15}
                  name="staff_edit_phone_unique"
                  autoComplete="off"
                  placeholder="misal: 081234567890"
                  value={editPhone}
                  onChange={(e) => {
                    const cleanDigits = e.target.value.replace(/[^0-9]/g, '').slice(0, 15);
                    setEditPhone(cleanDigits);
                  }}
                  className={`w-full px-3.5 py-2.5 bg-slate-50 border rounded-xl text-xs focus:outline-none focus:ring-2 font-mono ${
                    editPhone.length > 0 && (editPhone.length < 10 || editPhone.length > 15)
                      ? 'border-amber-300 focus:ring-amber-500/20 focus:border-amber-500'
                      : 'border-slate-200 focus:ring-sky-500/20 focus:border-sky-500'
                  }`}
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Hanya angka, panjang 10 - 15 digit (opsional)
                </span>
                {editPhone.length > 0 && editPhone.length < 10 && (
                  <span className="text-[10px] text-amber-600 font-semibold mt-0.5 block">
                    ⚠️ Nomor telepon minimal 10 digit (saat ini {editPhone.length} digit)
                  </span>
                )}
              </div>

              {/* Status Akun */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Status Keaktifan Akun</label>
                <select
                  value={editIsActive ? 'active' : 'inactive'}
                  onChange={(e) => setEditIsActive(e.target.value === 'active')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                >
                  <option value="active">Aktif (Dapat Login)</option>
                  <option value="inactive">Nonaktif (Diblokir / Tidak Dapat Login)</option>
                </select>
              </div>

              {/* Reset Password Baru (Opsional) */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">
                    <span>Ganti Password Baru</span>
                  </label>
                  <span className="text-slate-400 font-normal text-[10px]">Opsional (Kosongkan jika tetap)</span>
                </div>
                <input
                  type="password"
                  name="staff_edit_new_password_unique"
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={64}
                  placeholder="Masukkan password baru jika ingin diganti (min. 6 karakter)"
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value.slice(0, 64))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedStaffForEdit(null);
                    setEditNewPassword('');
                  }}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold shadow-md shadow-sky-600/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  {updateMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {staffToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="h-10 w-10 rounded-xl bg-rose-50 flex items-center justify-center flex-shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Hapus Akun Staf?</h3>
            </div>

            <p className="text-slate-600 leading-relaxed">
              Apakah Anda yakin ingin menghapus akun staf <strong>{staffToDelete.fullName}</strong> ({staffToDelete.email})? Pegawai ini tidak akan bisa login lagi ke sistem.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStaffToDelete(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(staffToDelete.id)}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                {deleteMutation.isPending ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

