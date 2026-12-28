import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  LifeBuoy,
  Search,
  PlusCircle,
  Filter,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ArrowRight,
  User,
  Phone,
  MapPin,
  MessageSquare,
  Send,
  UserCheck,
  Calendar,
  X,
  ExternalLink,
  RefreshCw,
  Image as ImageIcon,
  History,
  ShieldCheck,
  Check,
  AlertCircle,
  ChevronRight,
  Lock,
  Paperclip,
  FileText
} from 'lucide-react';
import {
  TicketStatus,
  TicketPriority,
  TicketCategory,
  SupportTicketItem,
  TicketStatusHistoryItem,
  TicketMessageItem
} from '@isp/shared';

const STATUS_LABELS: Record<TicketStatus, { label: string; bg: string; text: string; border: string }> = {
  [TicketStatus.OPEN]: {
    label: 'Open (Baru)',
    bg: 'bg-sky-100 dark:bg-sky-500/15',
    text: 'text-sky-800 dark:text-sky-300',
    border: 'border-sky-200 dark:border-sky-500/30'
  },
  [TicketStatus.IN_PROGRESS]: {
    label: 'In Progress (Dikerjakan)',
    bg: 'bg-amber-100 dark:bg-amber-500/15',
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-500/30'
  },
  [TicketStatus.WAITING_RESPONSE]: {
    label: 'Waiting Response (Menunggu)',
    bg: 'bg-purple-100 dark:bg-violet-500/15',
    text: 'text-[#FC4C13] dark:text-[#FF8259]',
    border: 'border-neutral-200 dark:border-neutral-700'
  },
  [TicketStatus.RESOLVED]: {
    label: 'Resolved (Selesai)',
    bg: 'bg-emerald-100 dark:bg-emerald-500/15',
    text: 'text-emerald-800 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-500/30'
  }
};

const PRIORITY_LABELS: Record<TicketPriority, { label: string; badge: string }> = {
  [TicketPriority.LOW]: { label: 'Rendah', badge: 'bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700' },
  [TicketPriority.MEDIUM]: { label: 'Sedang', badge: 'bg-neutral-50 dark:bg-[#242424] text-neutral-950 dark:text-neutral-100 border-neutral-200 dark:border-neutral-700' },
  [TicketPriority.HIGH]: { label: 'Tinggi', badge: 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30 font-semibold' },
  [TicketPriority.CRITICAL]: { label: 'Kritis / LOS', badge: 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30 font-bold animate-pulse' }
};

const CATEGORY_LABELS: Record<TicketCategory, string> = {
  [TicketCategory.GANGGUAN_INTERNET]: 'Koneksi Internet / LOS',
  [TicketCategory.PERANGKAT_ROUTER]: 'Perangkat Modem / Router',
  [TicketCategory.KABEL_DROPCORE_ODP]: 'Kabel Optik & ODP',
  [TicketCategory.TAGIHAN_BILLING]: 'Tagihan & Pembayaran',
  [TicketCategory.LAINNYA]: 'Bantuan Umum Lainnya'
};

export const TicketListPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { staffUser } = useAuth();

  // Filters state
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected ticket for modal / drawer
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [statusChangeModal, setStatusChangeModal] = useState<{
    targetStatus: TicketStatus;
    notes: string;
  } | null>(null);

  // Create Ticket Form State
  const [createForm, setCreateForm] = useState({
    customerId: '',
    title: '',
    description: '',
    category: TicketCategory.GANGGUAN_INTERNET,
    priority: TicketPriority.MEDIUM,
    assignedToUserId: '',
    attachmentUrl: ''
  });
  const [createError, setCreateError] = useState('');

  // Reply message form state in Ticket Detail
  const [replyMessage, setReplyMessage] = useState('');
  const [replyAttachmentUrl, setReplyAttachmentUrl] = useState('');
  const [showAttachmentInput, setShowAttachmentInput] = useState(false);
  const [markWaitingResponseOnReply, setMarkWaitingResponseOnReply] = useState(false);

  // Assignment state in Ticket Detail
  const [selectedAssignee, setSelectedAssignee] = useState('');

  // Query: Tickets Metrics
  const { data: metricsData } = useQuery({
    queryKey: ['ticket-metrics'],
    queryFn: async () => (await api.get('/tickets/metrics')).data.data
  });
  const metrics = metricsData || { total: 0, open: 0, inProgress: 0, waitingResponse: 0, resolved: 0, critical: 0 };

  // Query: Tickets List
  const { data: ticketsData, isLoading: loadingTickets, refetch: refetchTickets } = useQuery({
    queryKey: ['tickets-list', statusFilter, priorityFilter, categoryFilter, searchQuery],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (priorityFilter !== 'ALL') params.append('priority', priorityFilter);
      if (categoryFilter !== 'ALL') params.append('category', categoryFilter);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      return (await api.get(`/tickets?${params.toString()}`)).data.data as SupportTicketItem[];
    }
  });
  const tickets = ticketsData || [];

  // Query: Selected Ticket Detail
  const { data: activeTicket, isLoading: loadingDetail, refetch: refetchDetail } = useQuery({
    queryKey: ['ticket-detail', selectedTicketId],
    queryFn: async () => {
      if (!selectedTicketId) return null;
      return (await api.get(`/tickets/${selectedTicketId}`)).data.data as SupportTicketItem;
    },
    enabled: !!selectedTicketId
  });

  // Query: Technicians / Staff list
  const { data: techniciansData } = useQuery({
    queryKey: ['ticket-technicians'],
    queryFn: async () => (await api.get('/tickets/technicians')).data.data as any[]
  });
  const technicians = techniciansData || [];

  // Query: Customers list for create ticket modal
  const { data: customersData } = useQuery({
    queryKey: ['ticket-customers-list'],
    queryFn: async () => (await api.get('/customers?limit=100')).data.data as any[],
    enabled: showCreateModal
  });
  const customers = customersData || [];

  // Mutation: Create Ticket
  const createMutation = useMutation({
    mutationFn: async (payload: typeof createForm) => {
      return (await api.post('/tickets', payload)).data;
    },
    onSuccess: (data) => {
      setShowCreateModal(false);
      setCreateForm({
        customerId: '',
        title: '',
        description: '',
        category: TicketCategory.GANGGUAN_INTERNET,
        priority: TicketPriority.MEDIUM,
        assignedToUserId: '',
        attachmentUrl: ''
      });
      setCreateError('');
      queryClient.invalidateQueries({ queryKey: ['tickets-list'] });
      queryClient.invalidateQueries({ queryKey: ['ticket-metrics'] });
      if (data?.data?.id) {
        setSelectedTicketId(data.data.id);
      }
    },
    onError: (err: any) => {
      setCreateError(err.response?.data?.error || err.message || 'Gagal membuat tiket');
    }
  });

  // Mutation: Update Status (Strict FSM)
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: TicketStatus; notes: string }) => {
      return (await api.patch(`/tickets/${id}/status`, { status, notes })).data;
    },
    onSuccess: () => {
      setStatusChangeModal(null);
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', selectedTicketId] });
      queryClient.invalidateQueries({ queryKey: ['tickets-list'] });
      queryClient.invalidateQueries({ queryKey: ['ticket-metrics'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.error || err.message || 'Gagal mengubah status tiket');
    }
  });

  // Mutation: Assign Ticket
  const assignMutation = useMutation({
    mutationFn: async ({ id, staffUserId }: { id: string; staffUserId: string }) => {
      return (await api.patch(`/tickets/${id}/assign`, { staffUserId, assignedToUserId: staffUserId })).data;
    },
    onSuccess: () => {
      setSelectedAssignee('');
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', selectedTicketId] });
      queryClient.invalidateQueries({ queryKey: ['tickets-list'] });
      queryClient.invalidateQueries({ queryKey: ['ticket-metrics'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.response?.data?.error || err.message || 'Gagal menugaskan tiket');
    }
  });

  // Mutation: Add Reply Message
  const replyMutation = useMutation({
    mutationFn: async ({
      id,
      message,
      attachmentUrl,
      markWaitingResponse
    }: {
      id: string;
      message: string;
      attachmentUrl?: string;
      markWaitingResponse?: boolean;
    }) => {
      return (await api.post(`/tickets/${id}/messages`, { message, attachmentUrl, markWaitingResponse })).data;
    },
    onSuccess: () => {
      setReplyMessage('');
      setReplyAttachmentUrl('');
      setShowAttachmentInput(false);
      setMarkWaitingResponseOnReply(false);
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', selectedTicketId] });
      queryClient.invalidateQueries({ queryKey: ['tickets-list'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.error || err.message || 'Gagal mengirim pesan');
    }
  });

  // Format Date and Time in Indonesian with Seconds
  const formatDateTimeFull = (isoString?: string | null) => {
    if (!isoString) return '-';
    try {
      const d = new Date(isoString);
      return (
        d.toLocaleString('id-ID', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }) + ' WIB'
      );
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            Help Desk Teknik
          </p>
          <h1 className="text-2xl font-semibold text-neutral-950 dark:text-white tracking-tight mt-0.5">
            Pusat Bantuan & Tiket Support
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Kelola pelaporan gangguan jaringan FTTH, ONT & tiket pelanggan dengan transisi status FSM ketat.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              refetchTickets();
              queryClient.invalidateQueries({ queryKey: ['ticket-metrics'] });
            }}
            title="Muat Ulang Data"
            className="p-2 rounded-lg bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 border border-neutral-200 dark:border-neutral-300 text-neutral-950 transition-colors cursor-pointer shadow-xs"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FC4C13] hover:bg-[#e0400d] text-white font-medium text-xs transition-colors cursor-pointer"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Buka Tiket Baru</span>
          </button>
        </div>
      </div>

      {/* Metrics Cards (Clean White + Semantic Status Accents) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total */}
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`cursor-pointer p-4 rounded-xl border transition-colors ${
            statusFilter === 'ALL'
              ? 'bg-white dark:bg-[#1D1D1D] border-[#FC4C13] ring-1 ring-[#FC4C13]/30'
              : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-600'
          }`}
        >
          <div className="text-xs font-medium text-neutral-600 dark:text-neutral-400">Total Tiket</div>
          <div className="text-2xl font-semibold text-neutral-950 dark:text-white mt-1 tabular-nums">{metrics.total}</div>
          <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">Semua riwayat</div>
        </div>

        {/* OPEN */}
        <div
          onClick={() => setStatusFilter(TicketStatus.OPEN)}
          className={`cursor-pointer p-4 rounded-xl border transition-colors ${
            statusFilter === TicketStatus.OPEN
              ? 'bg-sky-100 dark:bg-sky-500/15 border-sky-500'
              : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-sky-500/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-800 dark:text-sky-300">1. Baru (Open)</span>
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500/150" />
          </div>
          <div className="text-2xl font-semibold text-sky-800 dark:text-sky-300 mt-1 tabular-nums">{metrics.open}</div>
          <div className="text-[11px] text-sky-600 dark:text-sky-400 mt-0.5">Menunggu penanganan</div>
        </div>

        {/* IN_PROGRESS */}
        <div
          onClick={() => setStatusFilter(TicketStatus.IN_PROGRESS)}
          className={`cursor-pointer p-4 rounded-xl border transition-colors ${
            statusFilter === TicketStatus.IN_PROGRESS
              ? 'bg-amber-100 dark:bg-amber-500/15 border-amber-500'
              : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-amber-500/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">2. Dikerjakan</span>
            <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-semibold text-amber-800 dark:text-amber-300 mt-1 tabular-nums">{metrics.inProgress}</div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">Sedang diinvestigasi</div>
        </div>

        {/* WAITING_RESPONSE */}
        <div
          onClick={() => setStatusFilter(TicketStatus.WAITING_RESPONSE)}
          className={`cursor-pointer p-4 rounded-xl border transition-colors ${
            statusFilter === TicketStatus.WAITING_RESPONSE
              ? 'bg-purple-100 dark:bg-violet-500/15 border-violet-500'
              : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-purple-300 dark:hover:border-violet-500/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-purple-800 dark:text-violet-300">3. Menunggu</span>
            <MessageSquare className="h-3.5 w-3.5 text-[#FC4C13]" />
          </div>
          <div className="text-2xl font-semibold text-purple-800 dark:text-violet-300 mt-1 tabular-nums">{metrics.waitingResponse}</div>
          <div className="text-[11px] text-purple-600 dark:text-violet-400 mt-0.5">Tanya pelanggan</div>
        </div>

        {/* RESOLVED */}
        <div
          onClick={() => setStatusFilter(TicketStatus.RESOLVED)}
          className={`cursor-pointer p-4 rounded-xl border transition-colors ${
            statusFilter === TicketStatus.RESOLVED
              ? 'bg-emerald-100 dark:bg-emerald-500/15 border-emerald-500'
              : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-emerald-500/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">4. Selesai</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-semibold text-emerald-800 dark:text-emerald-300 mt-1 tabular-nums">{metrics.resolved}</div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">Masalah teratasi</div>
        </div>

        {/* CRITICAL */}
        <div
          onClick={() => setPriorityFilter(priorityFilter === TicketPriority.CRITICAL ? 'ALL' : TicketPriority.CRITICAL)}
          className={`cursor-pointer p-4 rounded-xl border transition-colors ${
            priorityFilter === TicketPriority.CRITICAL
              ? 'bg-rose-100 dark:bg-rose-500/15 border-rose-500'
              : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-800 hover:border-rose-500/30'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">Prioritas Kritis</span>
            <Flame className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-semibold text-rose-700 dark:text-rose-300 mt-1 tabular-nums">{metrics.critical}</div>
          <div className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">LOS / Massal aktif</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-600 dark:text-neutral-400" />
            <input
              type="text"
              placeholder="Cari nomor tiket (#TKT-...), nama pelanggan, atau telepon..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs text-neutral-950 dark:text-white placeholder-[#808080] focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
            />
          </div>

          {/* Filter Status */}
          <div className="w-full md:w-52">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-800 rounded-lg text-xs font-medium text-neutral-950 dark:text-white focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] cursor-pointer"
            >
              <option value="ALL">Semua Status</option>
              <option value={TicketStatus.OPEN}>1. Open (Baru)</option>
              <option value={TicketStatus.IN_PROGRESS}>2. In Progress (Dikerjakan)</option>
              <option value={TicketStatus.WAITING_RESPONSE}>3. Waiting Response (Menunggu)</option>
              <option value={TicketStatus.RESOLVED}>4. Resolved (Selesai)</option>
            </select>
          </div>

          {/* Filter Priority */}
          <div className="w-full md:w-48">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-200 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] transition-all cursor-pointer"
            >
              <option value="ALL">Semua Prioritas</option>
              <option value={TicketPriority.CRITICAL}>🔥 Kritis / LOS</option>
              <option value={TicketPriority.HIGH}>⚡ Tinggi</option>
              <option value={TicketPriority.MEDIUM}>🔹 Sedang</option>
              <option value={TicketPriority.LOW}>▫️ Rendah</option>
            </select>
          </div>

          {/* Filter Category */}
          <div className="w-full md:w-56">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm font-semibold text-neutral-900 dark:text-neutral-200 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] transition-all cursor-pointer"
            >
              <option value="ALL">Semua Kategori</option>
              <option value={TicketCategory.GANGGUAN_INTERNET}>Koneksi / LOS Merah</option>
              <option value={TicketCategory.PERANGKAT_ROUTER}>Modem / ONT / Router</option>
              <option value={TicketCategory.KABEL_DROPCORE_ODP}>Kabel Dropcore / ODP</option>
              <option value={TicketCategory.TAGIHAN_BILLING}>Tagihan / Billing</option>
              <option value={TicketCategory.LAINNYA}>Bantuan Lainnya</option>
            </select>
          </div>
        </div>
      </div>

      {/* Ticket List Table (Clean Light Theme) */}
      <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-sm">
        {loadingTickets ? (
          <div className="p-16 text-center text-neutral-600 dark:text-neutral-400 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-6 w-6 animate-spin text-[#FC4C13]" />
            <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-300">Memuat data tiket bantuan...</span>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-16 text-center text-neutral-600 dark:text-neutral-400 flex flex-col items-center justify-center gap-3">
            <div className="h-14 w-14 rounded-2xl bg-sky-100 dark:bg-sky-500/15 text-[#FC4C13] flex items-center justify-center">
              <LifeBuoy className="h-8 w-8 stroke-[1.75]" />
            </div>
            <div className="text-base font-bold text-neutral-950 dark:text-neutral-100">Belum Ada Tiket Bantuan</div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-sm leading-relaxed">
              Tidak ada tiket yang sesuai dengan filter atau kata kunci pencarian. Klik tombol "+ Buka Tiket Baru" untuk mendaftarkan tiket baru.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-neutral-900 dark:text-neutral-200">
              <thead className="bg-neutral-50 dark:bg-[#242424] border-b border-neutral-200 dark:border-neutral-700 text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Nomor & Tanggal</th>
                  <th className="px-4 py-3.5">Pelanggan</th>
                  <th className="px-4 py-3.5">Kategori & Masalah</th>
                  <th className="px-4 py-3.5">Prioritas</th>
                  <th className="px-4 py-3.5">Status Tiket</th>
                  <th className="px-4 py-3.5">Teknisi PJ</th>
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {tickets.map((t) => {
                  const statusInfo = STATUS_LABELS[t.status] || STATUS_LABELS[TicketStatus.OPEN];
                  const priorityInfo = PRIORITY_LABELS[t.priority] || PRIORITY_LABELS[TicketPriority.MEDIUM];

                  return (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTicketId(t.id)}
                      className="hover:bg-neutral-50 dark:hover:bg-[#242424] cursor-pointer transition-colors"
                    >
                      {/* Ticket Number & Date */}
                      <td className="px-4 py-3.5">
                        <div className="font-mono font-bold text-[#FC4C13] dark:text-[#FF8259]">{t.ticketNumber}</div>
                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400 flex items-center gap-1 mt-0.5 font-sans">
                          <Clock className="h-3 w-3 text-neutral-600 dark:text-neutral-400" />
                          <span>{formatDateTimeFull(t.createdAt)}</span>
                        </div>
                      </td>

                      {/* Customer Info */}
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-neutral-950 dark:text-white">{t.customerName}</div>
                        <div className="text-xs text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-400">{t.customerNumber}</span>
                          <span>•</span>
                          <span>{t.customerPhone}</span>
                        </div>
                      </td>

                      {/* Title & Category */}
                      <td className="px-4 py-3.5 max-w-xs">
                        <div className="text-xs font-bold text-sky-800 dark:text-sky-300">
                          {CATEGORY_LABELS[t.category] || t.category}
                        </div>
                        <div className="text-sm font-semibold text-neutral-950 dark:text-neutral-100 truncate mt-0.5" title={t.title}>
                          {t.title}
                        </div>
                      </td>

                      {/* Priority */}
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] border ${priorityInfo.badge}`}
                        >
                          {priorityInfo.label}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${statusInfo.bg} ${statusInfo.text} ${statusInfo.border}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {statusInfo.label}
                        </span>
                      </td>

                      {/* Assigned Technician */}
                      <td className="px-4 py-3.5">
                        {t.assignedToName ? (
                          <div className="flex items-center gap-1.5 text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{t.assignedToName}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-neutral-600 dark:text-neutral-400 italic">Belum ditugaskan</span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3.5 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTicketId(t.id);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-sky-100 dark:bg-sky-500/15 hover:bg-[#FC4C13]/15 text-[#FC4C13] text-xs font-bold border border-neutral-200 dark:border-neutral-700 transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>Detail</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* TICKET DETAIL MODAL (CLEAN 2-COLUMN SPLIT ACCORDING TO USER REFERENCE) */}
      {/* ========================================================================= */}
      {selectedTicketId &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 dark:bg-black/80 backdrop-blur-md overflow-y-auto">
            <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-3xl w-full max-w-5xl h-[88vh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
              {/* Modal Header (Matching Image 2 Reference) */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between bg-white dark:bg-[#1D1D1D] flex-shrink-0">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-extrabold text-xl text-neutral-950 dark:text-white tracking-tight font-mono">
                    {activeTicket?.ticketNumber || 'Tiket'}
                  </h2>
                  {activeTicket && (
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                        activeTicket.status === TicketStatus.RESOLVED
                          ? 'bg-emerald-600 text-white'
                          : activeTicket.status === TicketStatus.IN_PROGRESS
                          ? 'bg-amber-600 text-white'
                          : activeTicket.status === TicketStatus.WAITING_RESPONSE
                          ? 'bg-violet-600 text-white'
                          : 'bg-blue-600 text-white'
                      }`}
                    >
                      {activeTicket.status === TicketStatus.RESOLVED
                        ? 'Selesai'
                        : activeTicket.status === TicketStatus.IN_PROGRESS
                        ? 'In Progress'
                        : activeTicket.status === TicketStatus.WAITING_RESPONSE
                        ? 'Menunggu'
                        : 'Open (Baru)'}
                    </span>
                  )}
                  {activeTicket && (
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-neutral-100 dark:bg-[#262626] text-neutral-950 dark:text-white flex items-center gap-1">
                      {activeTicket.priority === TicketPriority.CRITICAL && <Flame className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />}
                      {PRIORITY_LABELS[activeTicket.priority]?.label || activeTicket.priority}
                    </span>
                  )}
                </div>
                <div className="text-xs text-neutral-600 dark:text-neutral-400 font-medium mt-0.5">
                  {activeTicket ? (CATEGORY_LABELS[activeTicket.category] || activeTicket.category) : '-'}
                </div>
              </div>

              <button
                onClick={() => setSelectedTicketId(null)}
                className="p-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#262626] transition-colors cursor-pointer"
                title="Tutup Jendela"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body: 2-Column Split Layout */}
            <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
              {loadingDetail || !activeTicket ? (
                <div className="flex-1 py-20 text-center text-neutral-600 dark:text-neutral-400 flex flex-col items-center justify-center gap-2">
                  <RefreshCw className="h-6 w-6 animate-spin text-[#FC4C13]" />
                  <span className="text-xs font-semibold">Memuat detail tiket...</span>
                </div>
              ) : (
                <>
                  {/* LEFT COLUMN: Informasi Tiket, Aksi Petugas, & Riwayat Log Status */}
                  <div className="w-full md:w-[340px] lg:w-[360px] border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-700 flex flex-col md:overflow-y-auto p-4 sm:p-5 space-y-5 bg-white dark:bg-[#1D1D1D] flex-shrink-0">
                    {/* Section 1: Informasi Tiket */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-[#FC4C13] dark:text-[#FF8259] uppercase tracking-wider pb-1.5 border-b border-neutral-200 dark:border-neutral-800">
                        Informasi Tiket
                      </h4>

                      <div>
                        <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Pelapor</div>
                        <div className="text-sm font-bold text-neutral-950 dark:text-white mt-0.5">{activeTicket.customerName}</div>
                        <div className="text-xs font-mono text-[#FC4C13] dark:text-[#FF8259] font-semibold mt-0.5">
                          {activeTicket.customerNumber} • {activeTicket.customerPhone}
                        </div>
                      </div>

                      <div>
                        <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Ditangani Oleh</div>
                        <div className="text-xs font-bold text-neutral-950 dark:text-neutral-100 mt-0.5">
                          {activeTicket.assignedToName || 'Belum di-assign'}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <select
                            value={selectedAssignee || activeTicket.assignedToUserId || ''}
                            onChange={(e) => setSelectedAssignee(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs font-medium text-neutral-900 dark:text-neutral-200 focus:outline-none focus:border-[#FC4C13] cursor-pointer"
                          >
                            <option value="">Pilih Teknisi...</option>
                            {technicians.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.fullName} ({u.role})
                              </option>
                            ))}
                          </select>
                          <button
                            disabled={!selectedAssignee || selectedAssignee === activeTicket.assignedToUserId || assignMutation.isPending}
                            onClick={() => {
                              if (selectedAssignee) {
                                assignMutation.mutate({ id: activeTicket.id, staffUserId: selectedAssignee });
                              }
                            }}
                            className="px-3 py-1.5 bg-[#FC4C13] hover:bg-[#e0400d] disabled:opacity-50 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                          >
                            Tugaskan
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Kategori</div>
                          <div className="text-xs font-bold text-neutral-950 dark:text-neutral-100 mt-0.5">
                            {CATEGORY_LABELS[activeTicket.category] || activeTicket.category}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Prioritas</div>
                          <div className={`text-xs font-bold mt-0.5 ${
                            activeTicket.priority === TicketPriority.CRITICAL ? 'text-rose-600 dark:text-rose-400 font-extrabold' :
                            activeTicket.priority === TicketPriority.HIGH ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-950 dark:text-neutral-100'
                          }`}>
                            {PRIORITY_LABELS[activeTicket.priority]?.label || activeTicket.priority}
                          </div>
                        </div>
                      </div>

                      <div className="pt-1">
                        <div className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">Waktu & Lokasi Kejadian</div>
                        <div className="text-xs text-neutral-900 dark:text-neutral-200 mt-0.5 leading-snug">
                          {activeTicket.customerAddress || 'Alamat tidak terdata'}
                        </div>
                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono mt-0.5">
                          ({formatDateTimeFull(activeTicket.createdAt)})
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Aksi Petugas (Matching Image 2 Style) */}
                    <div className="space-y-2.5 pt-2">
                      <h4 className="text-xs font-bold text-[#FC4C13] dark:text-[#FF8259] uppercase tracking-wider pb-1.5 border-b border-neutral-200 dark:border-neutral-800">
                        Aksi Petugas
                      </h4>

                      {activeTicket.status === TicketStatus.OPEN && (
                        <button
                          onClick={() =>
                            setStatusChangeModal({
                              targetStatus: TicketStatus.IN_PROGRESS,
                              notes: 'Teknisi mulai menangani tiket dan investigasi kendala.'
                            })
                          }
                          className="w-full py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                        >
                          <Clock className="h-4 w-4" />
                          <span>Mulai Tangani (In Progress)</span>
                        </button>
                      )}

                      {activeTicket.status === TicketStatus.IN_PROGRESS && (
                        <>
                          <button
                            onClick={() =>
                              setStatusChangeModal({
                                targetStatus: TicketStatus.RESOLVED,
                                notes: 'Kendala teknis telah diperbaiki dan layanan berjalan normal.'
                              })
                            }
                            className="w-full py-2.5 px-3 rounded-xl bg-neutral-200 dark:bg-[#303030] hover:bg-neutral-100 dark:hover:bg-[#262626] text-neutral-950 dark:text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                          >
                            <Lock className="h-4 w-4" />
                            <span>Tutup Permanen / Selesaikan Tiket</span>
                          </button>

                          <button
                            onClick={() =>
                              setStatusChangeModal({
                                targetStatus: TicketStatus.WAITING_RESPONSE,
                                notes: 'Meminta konfirmasi atau informasi tambahan dari pelanggan.'
                              })
                            }
                            className="w-full py-2 px-3 rounded-xl bg-neutral-50 dark:bg-[#242424] hover:bg-neutral-100 dark:hover:bg-[#2F2F2F] text-neutral-950 dark:text-neutral-100 font-bold text-xs border border-neutral-200 dark:border-neutral-700 flex items-center justify-center gap-2 transition cursor-pointer"
                          >
                            <MessageSquare className="h-4 w-4" />
                            <span>Tanya Pelanggan (Waiting Response)</span>
                          </button>
                        </>
                      )}

                      {activeTicket.status === TicketStatus.WAITING_RESPONSE && (
                        <>
                          <button
                            onClick={() =>
                              setStatusChangeModal({
                                targetStatus: TicketStatus.RESOLVED,
                                notes: 'Pelanggan telah mengonfirmasi masalah selesai.'
                              })
                            }
                            className="w-full py-2.5 px-3 rounded-xl bg-neutral-200 dark:bg-[#303030] hover:bg-neutral-100 dark:hover:bg-[#262626] text-neutral-950 dark:text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                          >
                            <Lock className="h-4 w-4" />
                            <span>Tutup Permanen / Selesaikan Tiket</span>
                          </button>

                          <button
                            onClick={() =>
                              setStatusChangeModal({
                                targetStatus: TicketStatus.IN_PROGRESS,
                                notes: 'Melanjutkan investigasi pengerjaan teknis.'
                              })
                            }
                            className="w-full py-2 px-3 rounded-xl bg-amber-100 dark:bg-amber-500/15 hover:bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold text-xs border border-amber-200 dark:border-amber-500/30 flex items-center justify-center gap-2 transition cursor-pointer"
                          >
                            <RefreshCw className="h-4 w-4" />
                            <span>Lanjut Penanganan (In Progress)</span>
                          </button>
                        </>
                      )}

                      {activeTicket.status === TicketStatus.RESOLVED && (
                        <button
                          onClick={() =>
                            setStatusChangeModal({
                              targetStatus: TicketStatus.IN_PROGRESS,
                              notes: 'Membuka kembali investigasi karena kendala berulang.'
                            })
                          }
                          className="w-full py-2.5 px-3 rounded-xl bg-white dark:bg-[#1D1D1D] hover:bg-neutral-100 dark:hover:bg-[#141414] text-[#FC4C13] dark:text-[#FF8259] font-bold text-xs border border-sky-200 dark:border-sky-500/30 flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
                        >
                          <RefreshCw className="h-4 w-4" />
                          <span>Pulihkan / Buka Kembali Tiket</span>
                        </button>
                      )}
                    </div>

                    {/* Section 3: Riwayat Log Status (Matching Image 2 Vertical Timeline) */}
                    <div className="space-y-3 pt-2">
                      <h4 className="text-xs font-bold text-[#FC4C13] dark:text-[#FF8259] uppercase tracking-wider pb-1.5 border-b border-neutral-200 dark:border-neutral-800">
                        Riwayat Log Status
                      </h4>

                      <div className="relative pl-5 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-neutral-200 dark:before:bg-[#303030]">
                        {activeTicket.history && activeTicket.history.length > 0 ? (
                          activeTicket.history.map((h, i) => {
                            const isResolved = h.newStatus === TicketStatus.RESOLVED;
                            const isInProgress = h.newStatus === TicketStatus.IN_PROGRESS;
                            const isWaiting = h.newStatus === TicketStatus.WAITING_RESPONSE;
                            const dotColor = isResolved
                              ? 'bg-emerald-600'
                              : isInProgress
                              ? 'bg-amber-500/150'
                              : isWaiting
                              ? 'bg-violet-500'
                              : 'bg-blue-600';
                            const label = isResolved
                              ? 'Selesai'
                              : isInProgress
                              ? 'In Progress'
                              : isWaiting
                              ? 'Menunggu Respon'
                              : 'Dikirim';

                            return (
                              <div key={h.id || i} className="relative text-xs">
                                <div className={`absolute -left-5 top-1 h-3 w-3 rounded-full ring-4 ring-white dark:ring-[#1D1D1D] ${dotColor}`} />
                                <div className="font-bold text-neutral-950 dark:text-neutral-100">{label}</div>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5">
                                  {formatDateTimeFull(h.changedAt || h.createdAt)} • oleh {h.changedByName}
                                </div>
                                {h.notes && (
                                  <div className="text-xs text-neutral-800 dark:text-neutral-300 mt-1 italic">
                                    "{h.notes}"
                                  </div>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-xs text-neutral-600 dark:text-neutral-400 italic">Belum ada riwayat tercatat.</div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN: Deskripsi Lengkap & Feed Percakapan */}
                  <div className="flex-1 flex flex-col bg-neutral-50 dark:bg-[#161616] overflow-hidden">
                    {/* 1. Box Deskripsi Lengkap (Matching Image 2) */}
                    <div className="m-4 sm:m-5 p-4 bg-white dark:bg-[#1D1D1D] rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xs space-y-2 flex-shrink-0">
                      <div className="flex items-center justify-between text-xs font-bold text-neutral-900 dark:text-neutral-200">
                        <div className="flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-neutral-600 dark:text-neutral-400" />
                          <span>Deskripsi Lengkap</span>
                        </div>
                        <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono font-normal">
                          {formatDateTimeFull(activeTicket.createdAt)}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-neutral-950 dark:text-white">{activeTicket.title}</div>
                      <div className="text-xs sm:text-sm text-neutral-900 dark:text-neutral-200 whitespace-pre-line leading-relaxed">
                        {activeTicket.description}
                      </div>
                      {activeTicket.attachmentUrl && (
                        <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                          <a
                            href={activeTicket.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-[#FC4C13] hover:text-sky-300 font-semibold underline"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Lihat Lampiran Screenshot Kendala</span>
                          </a>
                        </div>
                      )}
                    </div>

                    {/* 2. Message Thread (Matching Image 2) */}
                    <div className="flex-1 overflow-y-auto px-4 sm:px-5 space-y-3 pb-4">
                      {activeTicket.messages && activeTicket.messages.length > 0 ? (
                        activeTicket.messages.map((m: TicketMessageItem) => {
                          const isStaff = m.senderType === 'STAFF';
                          return (
                            <div
                              key={m.id}
                              className="bg-white dark:bg-[#1D1D1D] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <User className="h-4 w-4 text-neutral-600 dark:text-neutral-400" />
                                  <span className="font-bold text-neutral-950 dark:text-white">{m.senderName}</span>
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                                      isStaff ? 'bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300' : 'bg-neutral-100 dark:bg-[#262626] text-neutral-900 dark:text-neutral-200'
                                    }`}
                                  >
                                    {isStaff ? 'Staf ISP' : 'Pelanggan'}
                                  </span>
                                </div>
                                <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono">
                                  {formatDateTimeFull(m.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm text-neutral-900 dark:text-neutral-200 whitespace-pre-line leading-relaxed font-sans">
                                {m.message}
                              </p>
                              {m.attachmentUrl && (
                                <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                                  <a
                                    href={m.attachmentUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 text-xs text-[#FC4C13] hover:text-sky-300 font-semibold underline"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>Lihat Lampiran Foto</span>
                                  </a>
                                </div>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-center py-10 text-xs text-neutral-600 dark:text-neutral-400 italic">
                          Belum ada pesan balasan. Tuliskan pesan di bawah ini untuk berkomunikasi dengan pelanggan.
                        </div>
                      )}
                    </div>

                    {/* 3. Bottom Fixed Reply Bar (Matching Image 2) */}
                    <div className="p-3.5 sm:p-4 bg-white dark:bg-[#1D1D1D] border-t border-neutral-200 dark:border-neutral-700 flex flex-col gap-2.5 flex-shrink-0 shadow-xs">
                      {/* Action helpers row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setShowAttachmentInput(!showAttachmentInput)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                              showAttachmentInput
                                ? 'bg-sky-100 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-[#FC4C13] dark:text-[#FF8259]'
                                : 'bg-neutral-50 dark:bg-[#141414] border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#262626]'
                            }`}
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            <span>Lampirkan Link Foto</span>
                          </button>

                          <label className="flex items-center gap-1.5 text-xs text-neutral-800 dark:text-neutral-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={markWaitingResponseOnReply}
                              onChange={(e) => setMarkWaitingResponseOnReply(e.target.checked)}
                              className="rounded border-neutral-200 dark:border-neutral-700 text-[#FC4C13] focus:ring-[#FC4C13]/30 h-3.5 w-3.5 cursor-pointer"
                            />
                            <span>Tanya Pelanggan (Pindah ke Waiting Response)</span>
                          </label>
                        </div>
                      </div>

                      {/* Optional attachment URL input */}
                      {showAttachmentInput && (
                        <input
                          type="url"
                          value={replyAttachmentUrl}
                          onChange={(e) => setReplyAttachmentUrl(e.target.value)}
                          placeholder="URL Link Foto / Bukti Perbaikan (misal: https://imgur.com/...)..."
                          className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-lg text-xs text-neutral-950 dark:text-neutral-100 focus:outline-none focus:border-[#FC4C13] font-mono"
                        />
                      )}

                      {/* Textarea & Send button */}
                      <div className="flex gap-2.5 items-end">
                        <textarea
                          rows={2}
                          value={replyMessage}
                          onChange={(e) => setReplyMessage(e.target.value)}
                          placeholder="Tulis balasan..."
                          className="flex-1 px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs sm:text-sm text-neutral-950 dark:text-neutral-100 placeholder-neutral-500 dark:placeholder-neutral-500 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13] transition resize-none leading-relaxed"
                        />
                        <button
                          disabled={!replyMessage.trim() || replyMutation.isPending}
                          onClick={() => {
                            if (replyMessage.trim()) {
                              replyMutation.mutate({
                                id: activeTicket.id,
                                message: replyMessage.trim(),
                                attachmentUrl: replyAttachmentUrl.trim() || undefined,
                                markWaitingResponse: markWaitingResponseOnReply
                              });
                            }
                          }}
                          className="px-5 py-3 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] disabled:opacity-50 text-white font-bold text-xs inline-flex items-center gap-2 shadow-sm transition cursor-pointer flex-shrink-0"
                        >
                          <Send className="h-4 w-4" />
                          <span>Kirim</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* STATUS TRANSITION CONFIRMATION MODAL (WITH MANDATORY NOTES) */}
      {/* ========================================================================= */}
      {statusChangeModal && activeTicket &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/60 dark:bg-black/80 backdrop-blur-md overflow-y-auto">
            <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="text-base font-bold text-neutral-950 dark:text-white flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#FC4C13]" />
                Konfirmasi Perubahan Status
              </h3>
              <button
                onClick={() => setStatusChangeModal(null)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-3 bg-neutral-50 dark:bg-[#141414] rounded-xl border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-xs font-mono">
              <div>
                <span className="text-neutral-600 dark:text-neutral-400">Dari: </span>
                <strong className="text-neutral-950 dark:text-neutral-100">{activeTicket.status}</strong>
              </div>
              <ArrowRight className="h-4 w-4 text-[#FC4C13]" />
              <div>
                <span className="text-neutral-600 dark:text-neutral-400">Menjadi: </span>
                <strong className="text-[#FC4C13] dark:text-[#FF8259]">{statusChangeModal.targetStatus}</strong>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                Catatan Penanganan / Alasan Perubahan (Wajib)
              </label>
              <textarea
                rows={3}
                required
                value={statusChangeModal.notes}
                onChange={(e) =>
                  setStatusChangeModal({ ...statusChangeModal, notes: e.target.value })
                }
                placeholder="Tuliskan tindakan teknis yang diambil, temuan redaman, kabel, dll..."
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-white placeholder-neutral-500 dark:placeholder-neutral-500 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:border-[#FC4C13] transition-colors"
              />
              <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1">
                Catatan ini akan diabadikan di timeline riwayat status lengkap dengan tanggal dan jam detik saat ini.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => setStatusChangeModal(null)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-bold text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!statusChangeModal.notes.trim() || updateStatusMutation.isPending}
                onClick={() => {
                  updateStatusMutation.mutate({
                    id: activeTicket.id,
                    status: statusChangeModal.targetStatus,
                    notes: statusChangeModal.notes.trim()
                  });
                }}
                className="px-5 py-2 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] disabled:opacity-50 text-white font-bold text-xs shadow-sm cursor-pointer"
              >
                {updateStatusMutation.isPending ? 'Menyimpan...' : 'Simpan & Perbarui Status'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* CREATE TICKET MODAL */}
      {/* ========================================================================= */}
      {showCreateModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 dark:bg-black/80 backdrop-blur-md overflow-y-auto">
            <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 rounded-3xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between flex-shrink-0 bg-white dark:bg-[#1D1D1D]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#FC4C13]/15 text-[#FC4C13]">
                  <PlusCircle className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-neutral-950 dark:text-white">Buka Tiket Bantuan Baru</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 p-1.5 rounded-lg cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {createError && (
                <div className="p-3 bg-rose-100 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <form
                id="createTicketForm"
                onSubmit={(e) => {
                  e.preventDefault();
                  createMutation.mutate(createForm);
                }}
                className="space-y-4"
              >
                {/* Select Customer */}
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                    Pilih Pelanggan *
                  </label>
                  <select
                    required
                    value={createForm.customerId}
                    onChange={(e) => setCreateForm({ ...createForm, customerId: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-950 dark:text-neutral-100 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:border-[#FC4C13]"
                  >
                    <option value="">Pilih pelanggan yang mengalami kendala...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} - {c.customerNumber} ({c.phone})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Category & Priority */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                      Kategori Gangguan *
                    </label>
                    <select
                      value={createForm.category}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, category: e.target.value as TicketCategory })
                      }
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-950 dark:text-neutral-100 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:border-[#FC4C13]"
                    >
                      <option value={TicketCategory.GANGGUAN_INTERNET}>Koneksi / LOS Merah</option>
                      <option value={TicketCategory.PERANGKAT_ROUTER}>Modem / ONT / Router</option>
                      <option value={TicketCategory.KABEL_DROPCORE_ODP}>Kabel Dropcore / ODP</option>
                      <option value={TicketCategory.TAGIHAN_BILLING}>Tagihan / Billing</option>
                      <option value={TicketCategory.LAINNYA}>Lainnya</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                      Tingkat Prioritas *
                    </label>
                    <select
                      value={createForm.priority}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, priority: e.target.value as TicketPriority })
                      }
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-950 dark:text-neutral-100 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:border-[#FC4C13]"
                    >
                      <option value={TicketPriority.LOW}>Rendah (Info)</option>
                      <option value={TicketPriority.MEDIUM}>Sedang (Normal)</option>
                      <option value={TicketPriority.HIGH}>Tinggi (Urgent)</option>
                      <option value={TicketPriority.CRITICAL}>Kritis (LOS / Mati Total)</option>
                    </select>
                  </div>
                </div>

                {/* Title */}
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                    Judul Tiket / Ringkasan Masalah *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.title}
                    onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                    placeholder="Contoh: Lampu LOS merah berkedip pada modem ONT"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-white placeholder-neutral-500 dark:placeholder-neutral-500 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:border-[#FC4C13]"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                    Uraian Detail Kendala *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={createForm.description}
                    onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                    placeholder="Jelaskan detail sejak kapan terputus, lampu indikator apa saja yang menyala, dll..."
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-white placeholder-neutral-500 dark:placeholder-neutral-500 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:border-[#FC4C13]"
                  />
                </div>

                {/* Assignment (Optional) */}
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                    Tugaskan Langsung ke Teknisi (Opsional)
                  </label>
                  <select
                    value={createForm.assignedToUserId}
                    onChange={(e) => setCreateForm({ ...createForm, assignedToUserId: e.target.value })}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-950 dark:text-neutral-100 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:border-[#FC4C13]"
                  >
                    <option value="">Belum ditugaskan (Antrean Tiket)</option>
                    {technicians.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Photo URL (Optional) */}
                <div>
                  <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 uppercase tracking-wider mb-1.5">
                    URL Foto Lampiran / Redaman (Opsional)
                  </label>
                  <input
                    type="text"
                    value={createForm.attachmentUrl}
                    onChange={(e) => setCreateForm({ ...createForm, attachmentUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-950 dark:text-white placeholder-neutral-500 dark:placeholder-neutral-500 focus:bg-white dark:focus:bg-[#1A1A1A] focus:outline-none focus:border-[#FC4C13]"
                  />
                </div>
              </form>
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end gap-2.5 bg-neutral-50 dark:bg-[#202020] flex-shrink-0">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 font-bold text-xs cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                form="createTicketForm"
                disabled={createMutation.isPending}
                className="px-5 py-2 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] disabled:opacity-50 text-white font-bold text-xs shadow-sm cursor-pointer"
              >
                {createMutation.isPending ? 'Menyimpan...' : 'Buka Tiket Sekarang'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
