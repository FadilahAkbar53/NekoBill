import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import {
  History,
  Search,
  RefreshCw,
  Filter,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  Clock,
  Shield,
  User,
  Wrench,
  CreditCard,
  Bot,
  X,
  ChevronLeft,
  ChevronRight,
  Eye
} from 'lucide-react';

type SortField = 'createdAt' | 'category' | 'action' | 'role';

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'Semua Kategori' },
  { value: 'AUTH', label: 'Login & Keamanan' },
  { value: 'CUSTOMER', label: 'Pelanggan' },
  { value: 'BILLING', label: 'Tagihan & Siklus' },
  { value: 'PAYMENT', label: 'Kasir & Pembayaran' },
  { value: 'NETWORK', label: 'Jaringan ODC/ODP' },
  { value: 'PACKAGE', label: 'Paket Layanan' },
  { value: 'TICKET', label: 'Tiket Bantuan' },
  { value: 'STAFF', label: 'Manajemen Staf' },
  { value: 'BROADCAST', label: 'Broadcast' },
  { value: 'TENANT', label: 'Profil & SaaS' },
  { value: 'OTHER', label: 'Lainnya' }
];

const ACTION_OPTIONS = [
  { value: 'ALL', label: 'Semua Aksi' },
  { value: 'LOGIN', label: 'LOGIN (Masuk)' },
  { value: 'CREATE', label: 'CREATE (Tambah)' },
  { value: 'UPDATE', label: 'UPDATE (Ubah)' },
  { value: 'DELETE', label: 'DELETE (Hapus)' },
  { value: 'STATUS_CHANGE', label: 'STATUS_CHANGE' },
  { value: 'ISOLATE', label: 'ISOLATE (Isolir)' },
  { value: 'REACTIVATE', label: 'REACTIVATE (Aktifkan)' },
  { value: 'VOID', label: 'VOID (Batal)' }
];

const ROLE_OPTIONS = [
  { value: 'ALL', label: 'Semua Role' },
  { value: 'OWNER', label: 'Owner' },
  { value: 'BILLING_ADMIN', label: 'Kasir (Billing)' },
  { value: 'TECHNICIAN', label: 'Teknisi' },
  { value: 'CUSTOMER', label: 'Pelanggan' },
  { value: 'SYSTEM', label: 'Sistem Otomatis' }
];

const getActionBadgeClass = (action: string) => {
  switch (action) {
    case 'LOGIN':
      return 'bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30';
    case 'CREATE':
      return 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30';
    case 'UPDATE':
    case 'STATUS_CHANGE':
      return 'bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
    case 'DELETE':
    case 'VOID':
    case 'ISOLATE':
      return 'bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30';
    case 'REACTIVATE':
      return 'bg-teal-100 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-500/30';
    default:
      return 'bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700';
  }
};

const getRoleBadge = (actorType: string, label: string) => {
  switch (actorType) {
    case 'OWNER':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FC4C13]/10 text-[#FC4C13] border border-[#FC4C13]/30 text-[10px] font-bold whitespace-nowrap">
          <Shield className="h-3 w-3" />
          <span>{label}</span>
        </span>
      );
    case 'BILLING_ADMIN':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30 text-[10px] font-bold whitespace-nowrap">
          <CreditCard className="h-3 w-3" />
          <span>{label}</span>
        </span>
      );
    case 'TECHNICIAN':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 text-[10px] font-bold whitespace-nowrap">
          <Wrench className="h-3 w-3" />
          <span>{label}</span>
        </span>
      );
    case 'CUSTOMER':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 dark:bg-violet-500/15 text-purple-800 dark:text-violet-300 border border-purple-200 dark:border-violet-500/30 text-[10px] font-bold whitespace-nowrap">
          <User className="h-3 w-3" />
          <span>{label}</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-[#262626] text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 text-[10px] font-bold whitespace-nowrap">
          <Bot className="h-3 w-3" />
          <span>{label}</span>
        </span>
      );
  }
};

const formatSummary = (log: any): string => {
  const d = log.parsedDetails;
  if (d && typeof d === 'object') {
    if (d.summary) return String(d.summary);
    if (d.message) return String(d.message);
    if (d.note) return String(d.note);
    if (d.notes) return String(d.notes);
    if (d.reason) return String(d.reason);
    const parts: string[] = [];
    if (d.invoiceNumber) parts.push(`Invoice ${d.invoiceNumber}`);
    if (d.receiptNumber) parts.push(`Kuitansi ${d.receiptNumber}`);
    if (d.customerName || d.fullName) parts.push(String(d.customerName || d.fullName));
    if (d.code) parts.push(String(d.code));
    if (d.name) parts.push(String(d.name));
    if (d.email) parts.push(String(d.email));
    if (d.amount !== undefined && !isNaN(Number(d.amount))) {
      parts.push(`Rp ${Number(d.amount).toLocaleString('id-ID')}`);
    }
    if (d.oldStatus && d.newStatus) parts.push(`${d.oldStatus} → ${d.newStatus}`);
    else if (d.newStatus || d.status) parts.push(`Status: ${d.newStatus || d.status}`);
    if (parts.length > 0) return parts.join(' • ');
  }
  if (typeof log.details === 'string' && log.details.trim() && !log.details.trim().startsWith('{')) {
    return log.details.slice(0, 140);
  }
  return `${log.action} pada ${log.entity}`;
};

export const ActivityLogsPage: React.FC = () => {
  const [category, setCategory] = useState('ALL');
  const [action, setAction] = useState('ALL');
  const [role, setRole] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [selectedLog, setSelectedLog] = useState<any | null>(null);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['tenant-audit-logs', category, action, role, startDate, endDate, search, sortBy, sortOrder, page, limit],
    queryFn: async () => {
      const res = await api.get('/tenant/audit-logs', {
        params: {
          category,
          action,
          role,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          search: search.trim() || undefined,
          sortBy,
          sortOrder,
          page,
          limit
        }
      });
      return res.data;
    }
  });

  const logs: any[] = data?.data || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit, totalPages: 1 };
  const retentionDays = data?.retentionDays || 60;

  const hasFilters =
    category !== 'ALL' || action !== 'ALL' || role !== 'ALL' || startDate !== '' || endDate !== '' || search !== '';

  const resetFilters = () => {
    setCategory('ALL');
    setAction('ALL');
    setRole('ALL');
    setStartDate('');
    setEndDate('');
    setSearch('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  const handleHeaderSort = (field: SortField) => {
    setPage(1);
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'createdAt' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) return <ArrowUpDown className="h-3 w-3 opacity-45 shrink-0" />;
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[#FC4C13] shrink-0" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[#FC4C13] shrink-0" />
    );
  };

  const handleExportCsv = () => {
    if (logs.length === 0) return;
    const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = ['Waktu (WIB)', 'Kategori', 'Aksi', 'Entitas', 'Eksekutor', 'Role', 'Ringkasan', 'IP Address'];
    const rows = logs.map((l) => [
      new Date(l.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
      l.categoryLabel,
      l.action,
      l.entity,
      l.actorName,
      l.actorRoleLabel,
      formatSummary(l),
      l.ipAddress || '-'
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riwayat-aktivitas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 pb-3.5 sm:pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Administrasi & Audit Sistem
          </p>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5 flex items-center gap-2">
            <History className="h-5 w-5 sm:h-6 sm:w-6 text-[#FC4C13] shrink-0" />
            <span>Riwayat Aktivitas</span>
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Catatan audit read-only seluruh aktivitas Owner, Staf (Kasir & Teknisi), Pelanggan, dan Sistem otomatis di ISP Anda.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={logs.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white dark:bg-[#1D1D1D] hover:bg-neutral-50 dark:hover:bg-[#262626] text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Retention Policy Notice */}
      <div className="bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl px-3.5 py-2.5 flex items-start sm:items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
        <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
        <span>
          <strong>Retensi otomatis {retentionDays} hari (2 bulan):</strong> Log yang lebih dari {retentionDays} hari akan terhapus otomatis setiap hari agar penyimpanan tetap ringan. Gunakan tombol <strong>Ekspor CSV</strong> jika ingin menyimpan arsip jangka panjang.
        </span>
      </div>

      {/* Category Quick Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {CATEGORY_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              setCategory(opt.value);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === opt.value
                ? 'bg-[#FC4C13] text-white border-[#FC4C13]'
                : 'bg-white dark:bg-[#1D1D1D] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800 hover:border-[#FC4C13]/60'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Filter & Sort Panel */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
            <Filter className="h-3.5 w-3.5 text-[#FC4C13]" />
            <span>Filter & Urutkan Log</span>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#FC4C13] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-6 gap-2">
          <div className="col-span-2 lg:col-span-2 relative">
            <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, email, IP, invoice, rincian..."
              className="w-full h-9 pl-8 pr-3 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs text-neutral-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
            />
          </div>

          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 px-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-medium text-neutral-950 dark:text-white"
          >
            {ROLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            className="w-full h-9 px-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-medium text-neutral-950 dark:text-white"
          >
            {ACTION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            title="Dari Tanggal"
            className="w-full h-9 px-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs text-neutral-950 dark:text-white"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            title="Sampai Tanggal"
            className="w-full h-9 px-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs text-neutral-950 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-neutral-100 dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-neutral-500 dark:text-neutral-400">Urutkan:</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortField);
                setPage(1);
              }}
              className="h-8 px-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-medium text-neutral-950 dark:text-white"
            >
              <option value="createdAt">Waktu Aktivitas</option>
              <option value="category">Kategori Aktivitas</option>
              <option value="action">Jenis Aksi</option>
              <option value="role">Role Eksekutor</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                setPage(1);
              }}
              className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#141414] text-xs font-semibold text-neutral-900 dark:text-neutral-200 inline-flex items-center gap-1 cursor-pointer hover:border-[#FC4C13]/60"
            >
              {sortOrder === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
              <span>{sortOrder === 'asc' ? (sortBy === 'createdAt' ? 'Terlama' : 'A–Z') : sortBy === 'createdAt' ? 'Terbaru' : 'Z–A'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <span className="tabular-nums font-medium">{pagination.total} log</span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 px-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs text-neutral-950 dark:text-white"
            >
              <option value={25}>25 / hal</option>
              <option value={50}>50 / hal</option>
              <option value={100}>100 / hal</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-[#242424] text-neutral-600 dark:text-neutral-400 font-semibold border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleHeaderSort('createdAt')}
                    className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                  >
                    <span>Waktu</span>
                    {renderSortIcon('createdAt')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleHeaderSort('category')}
                    className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                  >
                    <span>Kategori</span>
                    {renderSortIcon('category')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleHeaderSort('action')}
                    className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                  >
                    <span>Aksi</span>
                    {renderSortIcon('action')}
                  </button>
                </th>
                <th className="py-3 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleHeaderSort('role')}
                    className="inline-flex items-center gap-1 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                  >
                    <span>Eksekutor</span>
                    {renderSortIcon('role')}
                  </button>
                </th>
                <th className="py-3 px-4 min-w-[220px]">Rincian Aktivitas</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-neutral-500 dark:text-neutral-400">
                    Memuat riwayat aktivitas...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-neutral-500 dark:text-neutral-400">
                    <History className="h-7 w-7 mx-auto mb-2 opacity-40" />
                    <div className="font-semibold text-neutral-800 dark:text-neutral-200">
                      Belum ada riwayat aktivitas yang cocok
                    </div>
                    <div className="text-[11px] mt-0.5">
                      Coba ubah filter kategori, role, atau rentang tanggal (maks. {retentionDays} hari terakhir).
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-neutral-700 dark:text-neutral-300">
                      <div>{new Date(log.createdAt).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })}</div>
                      <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                        {new Date(log.createdAt).toLocaleTimeString('id-ID', {
                          timeZone: 'Asia/Jakarta',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit'
                        })}{' '}
                        WIB
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 font-semibold text-[10px]">
                        {log.categoryLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md border font-mono font-bold text-[10px] ${getActionBadgeClass(log.action)}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-neutral-950 dark:text-white truncate max-w-[180px]" title={log.actorName}>
                        {log.actorName}
                      </div>
                      <div className="mt-1">{getRoleBadge(log.actorType, log.actorRoleLabel)}</div>
                    </td>
                    <td className="py-3 px-4 text-neutral-800 dark:text-neutral-300 max-w-[360px]">
                      <div className="line-clamp-2">{formatSummary(log)}</div>
                      {log.ipAddress && (
                        <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono mt-0.5">
                          IP: {log.ipAddress}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#141414] hover:border-[#FC4C13] text-neutral-900 dark:text-neutral-200 text-[11px] font-semibold cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Detail</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
            <span className="tabular-nums">
              Halaman <strong className="text-neutral-950 dark:text-white">{pagination.page}</strong> dari{' '}
              <strong className="text-neutral-950 dark:text-white">{pagination.totalPages}</strong> ({pagination.total} log)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-[#262626] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-[#262626] disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal via Portal */}
      {selectedLog &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-slate-900/55 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedLog(null)}
          >
            <div
              className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-neutral-950 dark:text-white">Detail Log Aktivitas</h3>
                  <p className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {selectedLog.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="p-1 rounded-lg text-neutral-500 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block text-[10px] uppercase font-semibold">Waktu (WIB)</span>
                  <span className="font-semibold text-neutral-950 dark:text-white tabular-nums">
                    {new Date(selectedLog.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block text-[10px] uppercase font-semibold">Kategori</span>
                  <span className="font-semibold text-neutral-950 dark:text-white">{selectedLog.categoryLabel}</span>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block text-[10px] uppercase font-semibold">Aksi / Entitas</span>
                  <span className="font-mono font-semibold text-neutral-950 dark:text-white">
                    {selectedLog.action} • {selectedLog.entity}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block text-[10px] uppercase font-semibold">Eksekutor</span>
                  <div className="font-semibold text-neutral-950 dark:text-white">{selectedLog.actorName}</div>
                  {selectedLog.actorEmail && (
                    <div className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">{selectedLog.actorEmail}</div>
                  )}
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block text-[10px] uppercase font-semibold">IP Address</span>
                  <span className="font-mono text-neutral-950 dark:text-white">{selectedLog.ipAddress || '-'}</span>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block text-[10px] uppercase font-semibold">ID Entitas</span>
                  <span className="font-mono text-neutral-950 dark:text-white break-all">{selectedLog.entityId || '-'}</span>
                </div>
              </div>

              {selectedLog.userAgent && (
                <div className="text-xs">
                  <span className="text-neutral-500 dark:text-neutral-400 block text-[10px] uppercase font-semibold mb-1">
                    Perangkat / Browser
                  </span>
                  <div className="p-2.5 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 text-[11px] font-mono break-all text-neutral-700 dark:text-neutral-300">
                    {selectedLog.userAgent}
                  </div>
                </div>
              )}

              <div className="text-xs">
                <span className="text-neutral-500 dark:text-neutral-400 block text-[10px] uppercase font-semibold mb-1">
                  Data Rincian (Tersanitasi)
                </span>
                <pre className="p-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 text-[11px] font-mono whitespace-pre-wrap break-words text-neutral-800 dark:text-neutral-200 max-h-60 overflow-y-auto">
                  {selectedLog.parsedDetails
                    ? JSON.stringify(selectedLog.parsedDetails, null, 2)
                    : selectedLog.details || 'Tidak ada rincian tambahan.'}
                </pre>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
