import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
  UserCog
} from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';

interface SuperAdminProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const SuperAdminProfileTab: React.FC = () => {
  const { staffUser, updateStaffUser } = useAuth();
  const queryClient = useQueryClient();

  const { data: profile, isLoading, isError } = useQuery<SuperAdminProfile>({
    queryKey: ['superadmin-profile'],
    queryFn: async () => (await api.get('/superadmin/profile')).data?.data
  });

  // Profile info form
  const [fullName, setFullName] = useState(staffUser?.fullName || '');
  const [email, setEmail] = useState(staffUser?.email || '');
  const [phone, setPhone] = useState(staffUser?.phone || '');
  const [emailConfirmPassword, setEmailConfirmPassword] = useState('');
  const [showEmailConfirmPassword, setShowEmailConfirmPassword] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setEmail(profile.email || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  const currentEmail = (profile?.email || staffUser?.email || '').toLowerCase().trim();
  const isEmailChanged = email.toLowerCase().trim() !== currentEmail;

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      const payload: {
        fullName: string;
        email: string;
        phone: string | null;
        currentPassword?: string;
      } = {
        fullName: fullName.trim(),
        email: email.toLowerCase().trim(),
        phone: phone.trim() ? phone.trim() : null
      };
      if (isEmailChanged) {
        payload.currentPassword = emailConfirmPassword;
      }
      return (await api.put('/superadmin/profile', payload)).data;
    },
    onSuccess: (res: any) => {
      const updatedUser = res?.data?.user;
      const newToken = res?.data?.token;
      if (updatedUser) {
        updateStaffUser(
          {
            fullName: updatedUser.fullName,
            email: updatedUser.email,
            phone: updatedUser.phone
          },
          newToken
        );
      }
      setEmailConfirmPassword('');
      setProfileFeedback({
        type: 'success',
        text: res?.message || 'Profil Super Administrator berhasil diperbarui.'
      });
      queryClient.invalidateQueries({ queryKey: ['superadmin-profile'] });
    },
    onError: (err: any) => {
      setProfileFeedback({
        type: 'error',
        text: err?.response?.data?.message || 'Gagal memperbarui profil Super Administrator.'
      });
    }
  });

  const updatePasswordMutation = useMutation({
    mutationFn: async () => {
      return (
        await api.put('/superadmin/profile/password', {
          currentPassword,
          newPassword,
          confirmPassword
        })
      ).data;
    },
    onSuccess: (res: any) => {
      if (res?.data?.token) {
        updateStaffUser({}, res.data.token);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        type: 'success',
        text: res?.message || 'Kata sandi berhasil diperbarui.'
      });
    },
    onError: (err: any) => {
      setPasswordFeedback({
        type: 'error',
        text: err?.response?.data?.message || 'Gagal memperbarui kata sandi.'
      });
    }
  });

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);

    if (fullName.trim().length < 2) {
      setProfileFeedback({ type: 'error', text: 'Nama lengkap minimal 2 karakter.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setProfileFeedback({ type: 'error', text: 'Format email tidak valid.' });
      return;
    }
    if (isEmailChanged && !emailConfirmPassword.trim()) {
      setProfileFeedback({
        type: 'error',
        text: 'Masukkan kata sandi saat ini untuk mengonfirmasi perubahan email login.'
      });
      return;
    }
    updateProfileMutation.mutate();
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword.trim()) {
      setPasswordFeedback({ type: 'error', text: 'Kata sandi saat ini wajib diisi.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordFeedback({ type: 'error', text: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'error', text: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }
    if (currentPassword === newPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'Kata sandi baru harus berbeda dari kata sandi saat ini.'
      });
      return;
    }
    updatePasswordMutation.mutate();
  };

  const formatDateTime = (value?: string) => {
    if (!value) return '-';
    return new Date(value).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13] block">
            Akun &amp; Keamanan Platform
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-neutral-950 dark:text-white flex items-center gap-2.5 mt-0.5">
            <UserCog className="h-6 w-6 text-[#FC4C13]" />
            <span>Profil Super Administrator</span>
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Kelola informasi akun, alamat email login, nomor telepon, dan kata sandi akses panel platform.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            to="/superadmin?tab=overview"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1D1D1D] hover:bg-neutral-100 dark:hover:bg-[#262626] border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-800 dark:text-neutral-200 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </Link>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-900 dark:text-neutral-200">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <span>SUPER ADMIN</span>
          </div>
        </div>
      </div>

      {/* Account Summary Card */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl p-5 border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-14 w-14 rounded-2xl bg-[#FC4C13]/15 border border-[#FC4C13]/30 text-[#FC4C13] flex items-center justify-center shrink-0">
            <User className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-neutral-950 dark:text-white truncate">
              {profile?.fullName || staffUser?.fullName || 'Super Administrator'}
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 truncate mt-0.5">
              {profile?.email || staffUser?.email || '-'}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-neutral-500 dark:text-neutral-400 mt-1.5">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                <span>Terdaftar: {formatDateTime(profile?.createdAt)}</span>
              </span>
              <span>Diperbarui: {formatDateTime(profile?.updatedAt)}</span>
            </div>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 text-[11px] font-bold self-start sm:self-center shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Akun Aktif</span>
        </span>
      </div>

      {isError && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Gagal memuat data profil terbaru dari server. Silakan muat ulang halaman.</span>
        </div>
      )}

      {/* Main Forms Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Card 1: Profile Info & Email */}
        <form
          onSubmit={handleProfileSubmit}
          className="bg-white dark:bg-[#1D1D1D] rounded-xl p-6 border border-neutral-200 dark:border-neutral-800 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-2">
                <User className="h-4 w-4 text-[#FC4C13]" />
                <span>Informasi Profil &amp; Email</span>
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Perubahan nama, nomor telepon, atau alamat email login Super Admin.
              </p>
            </div>

            {profileFeedback && (
              <div
                className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                  profileFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
                }`}
              >
                {profileFeedback.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{profileFeedback.text}</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-1.5">
                Nama Lengkap <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  disabled={isLoading || updateProfileMutation.isPending}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama Lengkap Super Admin"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-1.5">
                Email Login <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  disabled={isLoading || updateProfileMutation.isPending}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@domain.com"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-1.5">
                Nomor Telepon / WhatsApp
              </label>
              <div className="relative">
                <Phone className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={phone}
                  disabled={isLoading || updateProfileMutation.isPending}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] disabled:opacity-60"
                />
              </div>
            </div>

            {isEmailChanged && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 space-y-2">
                <p className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                  Anda sedang mengubah alamat email login. Masukkan kata sandi saat ini untuk konfirmasi keamanan.
                </p>
                <div className="relative">
                  <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showEmailConfirmPassword ? 'text' : 'password'}
                    required
                    value={emailConfirmPassword}
                    disabled={updateProfileMutation.isPending}
                    onChange={(e) => setEmailConfirmPassword(e.target.value)}
                    placeholder="Kata sandi saat ini"
                    autoComplete="current-password"
                    className="w-full pl-9 pr-10 py-2 bg-white dark:bg-[#141414] border border-amber-300 dark:border-amber-500/40 rounded-lg text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEmailConfirmPassword((prev) => !prev)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                  >
                    {showEmailConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
            <button
              type="submit"
              disabled={isLoading || updateProfileMutation.isPending}
              className="px-4 py-2.5 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>{updateProfileMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan Profil'}</span>
            </button>
          </div>
        </form>

        {/* Card 2: Change Password */}
        <form
          onSubmit={handlePasswordSubmit}
          className="bg-white dark:bg-[#1D1D1D] rounded-xl p-6 border border-neutral-200 dark:border-neutral-800 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-2">
                <Lock className="h-4 w-4 text-[#FC4C13]" />
                <span>Ubah Kata Sandi</span>
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Gunakan kata sandi yang kuat minimal 8 karakter untuk menjaga keamanan platform.
              </p>
            </div>

            {passwordFeedback && (
              <div
                className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
                  passwordFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
                }`}
              >
                {passwordFeedback.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{passwordFeedback.text}</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-1.5">
                Kata Sandi Saat Ini <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showCurrentPassword ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  disabled={updatePasswordMutation.isPending}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Masukkan kata sandi saat ini"
                  autoComplete="current-password"
                  className="w-full pl-9 pr-10 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                >
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-1.5">
                Kata Sandi Baru <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  disabled={updatePasswordMutation.isPending}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  autoComplete="new-password"
                  className="w-full pl-9 pr-10 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-1.5">
                Konfirmasi Kata Sandi Baru <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  disabled={updatePasswordMutation.isPending}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  autoComplete="new-password"
                  className="w-full pl-9 pr-10 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/25 focus:border-[#FC4C13] disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
            <button
              type="submit"
              disabled={updatePasswordMutation.isPending}
              className="px-4 py-2.5 bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-950 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              <span>{updatePasswordMutation.isPending ? 'Menyimpan...' : 'Perbarui Kata Sandi'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
