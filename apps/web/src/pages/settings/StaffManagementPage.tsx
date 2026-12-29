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

  const getWhatsAppUrl = (phone: string) => {
    let cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('0')) {
      cleaned = '62' + cleaned.slice(1);
    }
    return cleaned ? `https://wa.me/${cleaned}` : '';
  };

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
          <span className="px-2.5 py-1 bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <CreditCard className="h-3.5 w-3.5 text-[#FC4C13]" />
            <span>Admin Kasir (Billing)</span>
          </span>
        );
      case StaffSubRole.TECHNICIAN:
        return (
          <span className="px-2.5 py-1 bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-500/30 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <Wrench className="h-3.5 w-3.5 text-amber-800 dark:text-amber-300" />
            <span>Teknisi Lapangan</span>
          </span>
        );
      case StaffSubRole.CUSTOMER_SERVICE:
        return (
          <span className="px-2.5 py-1 bg-purple-100 dark:bg-violet-500/15 text-purple-800 dark:text-violet-300 border border-purple-200 dark:border-violet-500/30 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <Users className="h-3.5 w-3.5 text-[#FC4C13] dark:text-[#FF8259]" />
            <span>Customer Service</span>
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-semibold">
            {subRole || 'Staf Operasional'}
          </span>
        );
    }
  };

  const quota = data?.quota || { currentCount: 0, maxStaff: 2, planTier: 'STARTER', remainingSlots: 2, isQuotaFull: false };
  const staffList = data?.staffList || [];
  const quotaPercent = Math.min(100, Math.round((quota.currentCount / (quota.maxStaff || 1)) * 100));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Administrasi Sistem
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            Manajemen Akun Staf Operasional
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Kelola hak akses akun pegawai ISP Anda (Admin Kasir & Teknisi Lapangan). Kuota akun diatur dinamis sesuai paket SaaS.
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
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            quota.isQuotaFull
              ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400 cursor-not-allowed'
              : 'bg-[#FC4C13] hover:bg-[#e0400d] text-white'
          }`}
        >
          <UserPlus className="h-4 w-4" />
          <span>Tambah Akun Staf</span>
        </button>
      </div>

      {/* Dynamic Quota Overview Card */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl p-5 border border-neutral-200 dark:border-neutral-800 border-t-2 border-t-[#FC4C13] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm md:text-base text-neutral-950 dark:text-white tabular-nums">
                Kuota Staf ISP: {quota.currentCount} / {quota.maxStaff} Akun Terpakai
              </span>
              <span className="px-2 py-0.5 bg-neutral-100 dark:bg-[#262626] text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-800 rounded text-[10px] font-mono font-semibold uppercase">
                Paket {quota.planTier}
              </span>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
              {quota.remainingSlots > 0 ? (
                <span>Tersedia <strong className="text-neutral-950 dark:text-white">{quota.remainingSlots} slot staf lagi</strong> yang dapat didaftarkan.</span>
              ) : (
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  Semua kuota staf terisi penuh ({quota.maxStaff} dari {quota.maxStaff} akun).
                </span>
              )}
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-neutral-600 dark:text-neutral-400 block">Kapasitas Kuota</span>
            <span className="text-xl font-semibold text-neutral-950 dark:text-white tabular-nums">{quotaPercent}%</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-neutral-100 dark:bg-[#262626] rounded-full h-2 overflow-hidden">
          <div
            className={`h-2 rounded-full transition-all duration-500 ${
              quotaPercent >= 100
                ? 'bg-rose-500/150'
                : quotaPercent >= 75
                ? 'bg-amber-500/150'
                : 'bg-[#FC4C13]'
            }`}
            style={{ width: `${quotaPercent}%` }}
          />
        </div>

        <div className="flex items-center gap-2 text-[11px] text-neutral-600 dark:text-neutral-400 pt-0.5">
          <Info className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
          <span>
            Batas kuota staf terhubung langsung dengan konfigurasi tenant di database.
          </span>
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex justify-between items-center bg-white dark:bg-[#1D1D1D]">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-neutral-950 dark:text-white text-sm">Daftar Pegawai & Akun Staf Aktif</h3>
            <span className="text-xs bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-400 px-2 py-0.5 rounded font-mono font-medium">
              {staffList.length} Akun
            </span>
          </div>
          <span className="text-xs text-neutral-600 dark:text-neutral-400 hidden sm:inline">
            Role Staf: Admin Kasir & Teknisi Lapangan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-50 dark:bg-[#242424] text-neutral-600 dark:text-neutral-400 font-medium text-xs border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-3 px-4">Nama Pegawai</th>
                <th className="py-3 px-4">Kategori Peran</th>
                <th className="py-3 px-4">Kontak WhatsApp</th>
                <th className="py-3 px-4">Status Akun</th>
                <th className="py-3 px-4">Tanggal Dibuat</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">
                    Memuat data staf...
                  </td>
                </tr>
              ) : staffList && staffList.length > 0 ? (
                staffList.map((st: any) => (
                  <tr key={st.id} className="hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-neutral-950 dark:text-white text-sm">{st.fullName}</div>
                      <div className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 mt-0.5 font-mono">
                        <Mail className="h-3 w-3 text-neutral-600 dark:text-neutral-400" />
                        <span>{st.email}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">{getSubRoleBadge(st.subRole)}</td>

                    <td className="py-3.5 px-4 font-mono text-neutral-950 dark:text-white text-xs">
                      {st.phone ? (() => {
                        const waUrl = getWhatsAppUrl(st.phone);
                        return waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Chat WhatsApp ke ${st.fullName} (${st.phone})`}
                            className="inline-flex items-center gap-1.5 hover:text-emerald-600 dark:hover:text-emerald-400 hover:underline transition-colors"
                          >
                            <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                            <span>{st.phone}</span>
                          </a>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400" />
                            <span>{st.phone}</span>
                          </div>
                        );
                      })() : (
                        <span className="text-neutral-600 dark:text-neutral-400 italic">-</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => toggleStatusMutation.mutate(st.id)}
                        title={st.isActive ? 'Klik untuk menonaktifkan akun' : 'Klik untuk mengaktifkan akun'}
                        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          st.isActive ? 'bg-emerald-600' : 'bg-neutral-300 dark:bg-neutral-600'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#1D1D1D] shadow-xs ring-0 transition duration-200 ease-in-out ${
                            st.isActive ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span className={`text-xs font-semibold ml-2 ${st.isActive ? 'text-emerald-800 dark:text-emerald-300' : 'text-neutral-600 dark:text-neutral-400'}`}>
                        {st.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-neutral-600 dark:text-neutral-400 tabular-nums">
                      {new Date(st.createdAt).toLocaleDateString('id-ID')}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(st)}
                          className="px-2.5 py-1.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                          title="Edit Akun Staf"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => setStaffToDelete(st)}
                          className="p-1.5 text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-lg text-xs transition-all cursor-pointer"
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
                  <td colSpan={6} className="py-10 text-center text-neutral-600 dark:text-neutral-400 text-xs">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Users className="h-8 w-8 text-neutral-800 dark:text-neutral-300" />
                      <span className="font-semibold text-neutral-900 dark:text-neutral-200">Belum ada akun staf yang didaftarkan.</span>
                      <span className="text-neutral-600 dark:text-neutral-400 text-[11px]">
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <div>
                <h3 className="font-bold text-neutral-950 dark:text-white text-base">Tambah Akun Staf Baru</h3>
                <p className="text-neutral-600 dark:text-neutral-400 text-[11px]">
                  Daftarkan pegawai dengan hak akses operasional (Kasir atau Teknisi)
                </p>
              </div>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  resetCreateForm();
                }}
                className="p-1 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 rounded-full cursor-pointer"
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
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">
                  Kategori Peran Staf <span className="text-rose-600 dark:text-rose-400">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    onClick={() => setCreateSubRole(StaffSubRole.BILLING_ADMIN)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      createSubRole === StaffSubRole.BILLING_ADMIN
                        ? 'border-[#FC4C13] bg-[#FC4C13]/15 text-neutral-950 dark:text-white shadow-xs'
                        : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 text-neutral-900 dark:text-neutral-200 bg-white dark:bg-[#1D1D1D]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <CreditCard className="h-4 w-4 text-[#FC4C13]" />
                      <input
                        type="radio"
                        checked={createSubRole === StaffSubRole.BILLING_ADMIN}
                        onChange={() => setCreateSubRole(StaffSubRole.BILLING_ADMIN)}
                        className="text-[#FC4C13] cursor-pointer"
                      />
                    </div>
                    <span className="font-bold text-xs block">Admin Kasir</span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 leading-tight mt-0.5">
                      Catat pembayaran, verifikasi bukti transfer & kelola invoice.
                    </span>
                  </div>

                  <div
                    onClick={() => setCreateSubRole(StaffSubRole.TECHNICIAN)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      createSubRole === StaffSubRole.TECHNICIAN
                        ? 'border-amber-500 bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 shadow-xs'
                        : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 text-neutral-900 dark:text-neutral-200 bg-white dark:bg-[#1D1D1D]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <input
                        type="radio"
                        checked={createSubRole === StaffSubRole.TECHNICIAN}
                        onChange={() => setCreateSubRole(StaffSubRole.TECHNICIAN)}
                        className="text-amber-600 dark:text-amber-400 cursor-pointer"
                      />
                    </div>
                    <span className="font-bold text-xs block">Teknisi Lapangan</span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 leading-tight mt-0.5">
                      Kelola port ODP, survei kabel, dan aktivasi ONT pelanggan.
                    </span>
                  </div>
                </div>
              </div>

              {/* Nama Lengkap */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200">
                    Nama Lengkap Pegawai <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">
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
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                />
              </div>

              {/* Email Login */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200">
                    Email Login Akun <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">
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
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] font-mono"
                />
              </div>

              {/* Password Awal */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200">
                    Password Awal Login <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">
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
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] font-mono"
                />
              </div>

              {/* No WhatsApp */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200">
                    Nomor WhatsApp / HP Pegawai
                  </label>
                  <span
                    className={`text-[10px] font-mono ${
                      createPhone.length > 0 && (createPhone.length < 10 || createPhone.length > 15)
                        ? 'text-amber-600 dark:text-amber-400 font-bold'
                        : 'text-neutral-600 dark:text-neutral-400'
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
                  className={`w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border rounded-xl text-xs focus:outline-none focus:ring-2 font-mono ${
                    createPhone.length > 0 && (createPhone.length < 10 || createPhone.length > 15)
                      ? 'border-amber-200 dark:border-amber-500/30 focus:ring-amber-500/20 focus:border-amber-500'
                      : 'border-neutral-200 dark:border-neutral-700 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]'
                  }`}
                />
                <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                  Hanya angka, panjang 10 - 15 digit (opsional)
                </span>
                {createPhone.length > 0 && createPhone.length < 10 && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5 block">
                    ⚠️ Nomor telepon minimal 10 digit (saat ini {createPhone.length} digit)
                  </span>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    resetCreateForm();
                  }}
                  className="px-4 py-2.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
              <div>
                <h3 className="font-bold text-neutral-950 dark:text-white text-base">Edit Data Akun Staf</h3>
                <p className="text-neutral-600 dark:text-neutral-400 text-[11px] font-mono">{selectedStaffForEdit.email}</p>
              </div>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setSelectedStaffForEdit(null);
                  setEditNewPassword('');
                }}
                className="p-1 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 rounded-full cursor-pointer"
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
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">Kategori Peran Staf</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    onClick={() => setEditSubRole(StaffSubRole.BILLING_ADMIN)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      editSubRole === StaffSubRole.BILLING_ADMIN
                        ? 'border-[#FC4C13] bg-[#FC4C13]/15 text-neutral-950 dark:text-white shadow-xs'
                        : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 text-neutral-900 dark:text-neutral-200 bg-white dark:bg-[#1D1D1D]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <CreditCard className="h-4 w-4 text-[#FC4C13]" />
                      <input
                        type="radio"
                        checked={editSubRole === StaffSubRole.BILLING_ADMIN}
                        onChange={() => setEditSubRole(StaffSubRole.BILLING_ADMIN)}
                        className="text-[#FC4C13] cursor-pointer"
                      />
                    </div>
                    <span className="font-bold text-xs block">Admin Kasir</span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 leading-tight mt-0.5">
                      Akses billing, kasir, invoice, dan kuitansi.
                    </span>
                  </div>

                  <div
                    onClick={() => setEditSubRole(StaffSubRole.TECHNICIAN)}
                    className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                      editSubRole === StaffSubRole.TECHNICIAN
                        ? 'border-amber-500 bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 shadow-xs'
                        : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 text-neutral-900 dark:text-neutral-200 bg-white dark:bg-[#1D1D1D]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <input
                        type="radio"
                        checked={editSubRole === StaffSubRole.TECHNICIAN}
                        onChange={() => setEditSubRole(StaffSubRole.TECHNICIAN)}
                        className="text-amber-600 dark:text-amber-400 cursor-pointer"
                      />
                    </div>
                    <span className="font-bold text-xs block">Teknisi Lapangan</span>
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400 leading-tight mt-0.5">
                      Akses ODP, port mapping, dan aktivasi fisik.
                    </span>
                  </div>
                </div>
              </div>

              {/* Nama Lengkap */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200">Nama Lengkap</label>
                  <span className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">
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
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                />
              </div>

              {/* Nomor Telepon */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200">Nomor WhatsApp / HP</label>
                  <span
                    className={`text-[10px] font-mono ${
                      editPhone.length > 0 && (editPhone.length < 10 || editPhone.length > 15)
                        ? 'text-amber-600 dark:text-amber-400 font-bold'
                        : 'text-neutral-600 dark:text-neutral-400'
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
                  className={`w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border rounded-xl text-xs focus:outline-none focus:ring-2 font-mono ${
                    editPhone.length > 0 && (editPhone.length < 10 || editPhone.length > 15)
                      ? 'border-amber-200 dark:border-amber-500/30 focus:ring-amber-500/20 focus:border-amber-500'
                      : 'border-neutral-200 dark:border-neutral-700 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]'
                  }`}
                />
                <span className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-1 block">
                  Hanya angka, panjang 10 - 15 digit (opsional)
                </span>
                {editPhone.length > 0 && editPhone.length < 10 && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5 block">
                    ⚠️ Nomor telepon minimal 10 digit (saat ini {editPhone.length} digit)
                  </span>
                )}
              </div>

              {/* Status Akun */}
              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Status Keaktifan Akun</label>
                <select
                  value={editIsActive ? 'active' : 'inactive'}
                  onChange={(e) => setEditIsActive(e.target.value === 'active')}
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold focus:outline-none"
                >
                  <option value="active">Aktif (Dapat Login)</option>
                  <option value="inactive">Nonaktif (Diblokir / Tidak Dapat Login)</option>
                </select>
              </div>

              {/* Reset Password Baru (Opsional) */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200">
                    <span>Ganti Password Baru</span>
                  </label>
                  <span className="text-neutral-600 dark:text-neutral-400 font-normal text-[10px]">Opsional (Kosongkan jika tetap)</span>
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
                  className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedStaffForEdit(null);
                    setEditNewPassword('');
                  }}
                  className="px-4 py-2.5 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="px-4 py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-500/15 flex items-center justify-center flex-shrink-0">
                <Trash2 className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-neutral-950 dark:text-white text-base">Hapus Akun Staf?</h3>
            </div>

            <p className="text-neutral-800 dark:text-neutral-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus akun staf <strong>{staffToDelete.fullName}</strong> ({staffToDelete.email})? Pegawai ini tidak akan bisa login lagi ke sistem.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setStaffToDelete(null)}
                className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold cursor-pointer transition-colors"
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

