import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { UPLOAD_RULES, validateSelectedFile } from '../../lib/uploadValidation';
import { useAuth } from '../../contexts/AuthContext';
import { HybridQrisPreview } from '../../components/common/QrisCard';
import {
  Wifi,
  Receipt,
  CreditCard,
  Upload,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Building2,
  Calendar,
  FileText,
  Phone,
  Mail,
  MessageCircle,
  Download,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Info,
  ShieldCheck,
  Package,
  Wrench,
  Zap,
  Home,
  Smartphone,
  Printer,
  X,
  XCircle,
  Clock,
  ArrowRight,
  ArrowLeft,
  Megaphone,
  LifeBuoy,
  MessageSquare,
  Send,
  History,
  Check,
  ExternalLink,
  Inbox,
  User,
  MapPin,
  CheckCheck,
  Network
} from 'lucide-react';
import { TicketStatus, TicketPriority, TicketCategory } from '@isp/shared';
import { InvoicePrintModal } from '../../components/documents/InvoicePrintModal';
import { ReceiptPrintModal } from '../../components/documents/ReceiptPrintModal';

export const CustomerPortalPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { customerUser, logout } = useAuth();

  // Navigation: 'home' | 'packages' | 'inbox' | 'history' | 'account'
  const [currentNav, setCurrentNav] = useState<'home' | 'packages' | 'inbox' | 'history' | 'account'>('home');
  const [accountSubView, setAccountSubView] = useState<'menu' | 'profile' | 'tickets' | 'methods'>('menu');
  const [inboxFilter, setInboxFilter] = useState<'ALL' | 'PAYMENT' | 'INVOICE' | 'TICKET' | 'ANNOUNCEMENT'>('ALL');

  const openAccountSubView = (sub: 'menu' | 'profile' | 'tickets' | 'methods') => {
    setCurrentNav('account');
    setAccountSubView(sub);
  };

  // Sub-tabs in History: 'invoices' | 'payments'
  const [historySubTab, setHistorySubTab] = useState<'invoices' | 'payments'>('invoices');
  const [invoiceFilterStatus, setInvoiceFilterStatus] = useState<string>('ALL');
  const [paymentFilterStatus, setPaymentFilterStatus] = useState<string>('ALL');

  // Customer Tickets State
  const [selectedCustomerTicketId, setSelectedCustomerTicketId] = useState<string | null>(null);
  const [showTicketHistoryTimeline, setShowTicketHistoryTimeline] = useState(false);
  const [showCreateTroubleTicketModal, setShowCreateTroubleTicketModal] = useState(false);
  const [troubleForm, setTroubleForm] = useState({
    title: '',
    description: '',
    category: TicketCategory.GANGGUAN_INTERNET,
    priority: TicketPriority.MEDIUM,
    attachmentUrl: ''
  });
  const [troubleError, setTroubleError] = useState('');
  const [customerReplyText, setCustomerReplyText] = useState('');

  // Modals state
  const [showPackageDetailModal, setShowPackageDetailModal] = useState(false);
  const [selectedPackageForDetail, setSelectedPackageForDetail] = useState<any | null>(null);

  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<any | null>(null);
  const [selectedPaymentForPrint, setSelectedPaymentForPrint] = useState<any | null>(null);

  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedInvoiceForReport, setSelectedInvoiceForReport] = useState<any | null>(null);

  // Announcement Carousel State
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isCarouselHovered, setIsCarouselHovered] = useState(false);
  const [showAllAnnouncementsModal, setShowAllAnnouncementsModal] = useState(false);

  // Payment confirmation form state
  const [reportAmount, setReportAmount] = useState<number>(0);
  const [reportMethodId, setReportMethodId] = useState('');
  const [reportProofUrl, setReportProofUrl] = useState('');
  const [reportNotes, setReportNotes] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState('');

  // Portal mobile-friendly Toast & Inline Confirm Modal state
  const [portalToast, setPortalToast] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [copiedMethodId, setCopiedMethodId] = useState<string | null>(null);
  const [confirmResolveTicket, setConfirmResolveTicket] = useState<{
    id: string;
    title?: string;
  } | null>(null);

  const showPortalToast = (type: 'success' | 'error' | 'info', message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setPortalToast({ type, message });
    toastTimerRef.current = window.setTimeout(() => {
      setPortalToast(null);
      toastTimerRef.current = null;
    }, 4000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Queries
  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['portal-dashboard'],
    queryFn: async () => (await api.get('/portal/dashboard')).data.data
  });

  const { data: availablePackages } = useQuery({
    queryKey: ['portal-packages'],
    queryFn: async () => (await api.get('/portal/packages')).data.data
  });

  const { data: paymentMethods } = useQuery({
    queryKey: ['portal-methods'],
    queryFn: async () => (await api.get('/portal/payment-methods')).data.data
  });

  const { data: invoicesHistory } = useQuery({
    queryKey: ['portal-invoices'],
    queryFn: async () => (await api.get('/portal/invoices')).data.data
  });

  const { data: paymentsHistory } = useQuery({
    queryKey: ['portal-payments'],
    queryFn: async () => (await api.get('/portal/payments')).data.data
  });

  // Helper to determine accurate effective invoice status
  const getInvoiceEffectiveStatus = (inv: any): 'PENDING_REVIEW' | 'PAID' | 'OVERDUE' | 'UNPAID' | 'VOID' => {
    const hasPendingReview = inv?.allocations?.some(
      (a: any) => a?.payment?.status === 'PENDING_VERIFICATION'
    );
    if (hasPendingReview) return 'PENDING_REVIEW';
    if (inv?.status === 'PAID') return 'PAID';
    if (inv?.status === 'VOID') return 'VOID';
    const isPastDue = inv?.dueDate && new Date(inv.dueDate) < new Date();
    if (inv?.status === 'OVERDUE' || isPastDue) return 'OVERDUE';
    return 'UNPAID';
  };

  // Status counts for Invoices
  const invoiceCounts = React.useMemo(() => {
    const list = invoicesHistory || [];
    const counts = {
      ALL: list.length,
      OVERDUE: 0,
      PENDING_REVIEW: 0,
      UNPAID: 0,
      PAID: 0
    };
    list.forEach((inv: any) => {
      const st = getInvoiceEffectiveStatus(inv);
      if (st === 'OVERDUE') counts.OVERDUE++;
      else if (st === 'PENDING_REVIEW') counts.PENDING_REVIEW++;
      else if (st === 'PAID') counts.PAID++;
      else if (st === 'UNPAID') counts.UNPAID++;
    });
    return counts;
  }, [invoicesHistory]);

  // Filtered invoices according to selected status chip
  const filteredInvoices = React.useMemo(() => {
    if (!invoicesHistory) return [];
    if (invoiceFilterStatus === 'ALL') return invoicesHistory;
    return invoicesHistory.filter((inv: any) => getInvoiceEffectiveStatus(inv) === invoiceFilterStatus);
  }, [invoicesHistory, invoiceFilterStatus]);

  // Status counts for Payments
  const paymentCounts = React.useMemo(() => {
    const list = paymentsHistory || [];
    const counts = {
      ALL: list.length,
      CONFIRMED: 0,
      PENDING_VERIFICATION: 0,
      REJECTED: 0
    };
    list.forEach((p: any) => {
      if (p.status === 'CONFIRMED') counts.CONFIRMED++;
      else if (p.status === 'PENDING_VERIFICATION') counts.PENDING_VERIFICATION++;
      else if (p.status === 'REJECTED') counts.REJECTED++;
    });
    return counts;
  }, [paymentsHistory]);

  // Filtered payments according to selected status chip
  const filteredPayments = React.useMemo(() => {
    if (!paymentsHistory) return [];
    if (paymentFilterStatus === 'ALL') return paymentsHistory;
    return paymentsHistory.filter((p: any) => p.status === paymentFilterStatus);
  }, [paymentsHistory, paymentFilterStatus]);

  // Query: Portal Customer Announcements
  const { data: announcementsData } = useQuery<any[]>({
    queryKey: ['portal-announcements'],
    queryFn: async () => (await api.get('/portal/announcements')).data.data
  });
  const portalAnnouncements = announcementsData || [];

  // Filter active announcements according to active period (expiresAt > now or null)
  // and sort by: 1) Urgency / Priority (URGENT/EMERGENCY > HIGH/MAINTENANCE > NORMAL/INFO)
  //              2) Recency / Keterbaruan (createdAt DESC)
  const now = new Date();
  const activeDbAnnouncements = portalAnnouncements
    .filter((a) => !a.expiresAt || new Date(a.expiresAt) > now)
    .sort((a, b) => {
      const pMap: Record<string, number> = {
        URGENT: 1,
        EMERGENCY: 1,
        HIGH: 2,
        MAINTENANCE: 2,
        NORMAL: 3,
        INFO: 4
      };
      const pA = pMap[a.priority] || pMap[a.category] || 3;
      const pB = pMap[b.priority] || pMap[b.category] || 3;
      if (pA !== pB) return pA - pB;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // Default fallback informative announcements if none active from DB
  const defaultAnnouncements = [
    {
      id: 'default-1',
      title: 'Perapihan Jalur Fiber Dago · 16 Nov',
      content: 'Perapihan tiang kabel fiber optik pada Kamis dini hari. Koneksi bisa terputus sebentar.',
      category: 'MAINTENANCE',
      priority: 'HIGH',
      createdAt: '2026-11-16T00:00:00.000Z'
    },
    {
      id: 'default-2',
      title: 'Optimasi Jangkauan Wi-Fi Rumah',
      content: 'Posisikan router di area terbuka tanpa halangan dinding tebal untuk jangkauan sinyal internet yang lebih luas.',
      category: 'INFO',
      priority: 'NORMAL',
      createdAt: '2026-11-15T00:00:00.000Z'
    },
    {
      id: 'default-3',
      title: 'Bayar Tagihan Tepat Waktu',
      content: 'Lakukan pembayaran sebelum tanggal jatuh tempo agar internet keluarga Anda tetap aktif tanpa jeda isolir.',
      category: 'INFO',
      priority: 'NORMAL',
      createdAt: '2026-11-14T00:00:00.000Z'
    }
  ];

  const announcementsToUse = activeDbAnnouncements.length > 0 ? activeDbAnnouncements : defaultAnnouncements;
  const carouselItems = announcementsToUse.slice(0, 3);
  const hasMoreThanThreeAnnouncements = announcementsToUse.length > 3;

  // Auto-advancing Carousel Timer (every 4.5 seconds)
  useEffect(() => {
    if (carouselItems.length <= 1 || isCarouselHovered) return;
    const interval = setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % carouselItems.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [carouselItems.length, isCarouselHovered]);

  const markPortalAnnouncementReadMutation = useMutation({
    mutationFn: async (id: string) => api.post(`/portal/announcements/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal-announcements'] });
    }
  });

  const portalTenantForPrint = dashboardData?.isp
    ? {
      ...dashboardData.isp,
      paymentMethods: paymentMethods || []
    }
    : undefined;

  const portalCustomerForPrint = dashboardData
    ? {
      fullName: dashboardData.fullName || customerUser?.fullName || 'Pelanggan',
      customerNumber: dashboardData.customerNumber || customerUser?.customerNumber || '-',
      phone: dashboardData.phone,
      installationAddress: dashboardData.installationAddress,
      village: dashboardData.village,
      district: dashboardData.district,
      activeService: dashboardData.activePackage
        ? { packageName: dashboardData.activePackage.name }
        : undefined
    }
    : undefined;

  const openPrintableInvoice = (inv: any) => {
    setSelectedInvoiceForPrint({
      ...inv,
      tenant: portalTenantForPrint,
      customer: portalCustomerForPrint
    });
  };

  const openPrintablePayment = (pay: any) => {
    setSelectedPaymentForPrint({
      ...pay,
      tenant: portalTenantForPrint,
      customer: portalCustomerForPrint
    });
  };

  // Query: Customer Portal Inbox (Payments, Invoices, Tickets, ISP Broadcasts)
  const { data: inboxData, refetch: refetchInbox } = useQuery<{
    items: any[];
    unreadCount: number;
  }>({
    queryKey: ['portal-inbox'],
    queryFn: async () => (await api.get('/portal/inbox')).data.data,
    refetchInterval: 20000
  });

  const inboxItems = inboxData?.items || [];
  const inboxUnreadCount = inboxData?.unreadCount || 0;

  const filteredInboxItems = React.useMemo(() => {
    if (inboxFilter === 'ALL') return inboxItems;
    return inboxItems.filter((item) => item.category === inboxFilter);
  }, [inboxItems, inboxFilter]);

  const markInboxReadMutation = useMutation({
    mutationFn: async (id: string) => (await api.post('/portal/inbox/read', { id })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal-inbox'] });
      queryClient.invalidateQueries({ queryKey: ['portal-announcements'] });
    }
  });

  const markAllInboxReadMutation = useMutation({
    mutationFn: async () => (await api.post('/portal/inbox/read-all')).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal-inbox'] });
      queryClient.invalidateQueries({ queryKey: ['portal-announcements'] });
    }
  });

  const openPaymentReportModal = (inv: any) => {
    if (!inv) return;
    const alreadyPending = inv?.allocations?.some(
      (a: any) => a?.payment?.status === 'PENDING_VERIFICATION'
    );
    if (alreadyPending) {
      setCurrentNav('history');
      setHistorySubTab('payments');
      return;
    }
    setSelectedInvoiceForReport(inv);
    setReportAmount(inv.remainingAmount || 0);
    setReportMethodId('');
    setReportProofUrl('');
    setReportNotes('');
    setReportError('');
    setReportSuccess(false);
    setShowReportModal(true);
  };

  const reportPaymentMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/portal/report-payment', payload),
    onSuccess: () => {
      setReportError('');
      queryClient.invalidateQueries({ queryKey: ['portal-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['portal-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['portal-payments'] });
      queryClient.invalidateQueries({ queryKey: ['portal-inbox'] });
      setReportSuccess(true);
      setTimeout(() => {
        setReportSuccess(false);
        setShowReportModal(false);
      }, 2200);
    },
    onError: (err: any) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Gagal mengirim laporan pembayaran';
      setReportError(msg);
      queryClient.invalidateQueries({ queryKey: ['portal-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['portal-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['portal-payments'] });
      queryClient.invalidateQueries({ queryKey: ['portal-inbox'] });
    }
  });

  // Customer Tickets Queries & Mutations
  const { data: customerTicketsData, refetch: refetchCustomerTickets } = useQuery<any[]>({
    queryKey: ['portal-customer-tickets'],
    queryFn: async () => (await api.get('/portal/tickets')).data.data
  });
  const customerTickets = customerTicketsData || [];

  const { data: customerActiveTicket, isLoading: loadingActiveTicket } = useQuery<any>({
    queryKey: ['portal-ticket-detail', selectedCustomerTicketId],
    queryFn: async () => {
      if (!selectedCustomerTicketId) return null;
      return (await api.get(`/portal/tickets/${selectedCustomerTicketId}`)).data.data;
    },
    enabled: !!selectedCustomerTicketId
  });

  const createTroubleTicketMutation = useMutation({
    mutationFn: async (payload: typeof troubleForm) => {
      return (await api.post('/portal/tickets', payload)).data;
    },
    onSuccess: (res) => {
      setShowCreateTroubleTicketModal(false);
      setTroubleForm({
        title: '',
        description: '',
        category: TicketCategory.GANGGUAN_INTERNET,
        priority: TicketPriority.MEDIUM,
        attachmentUrl: ''
      });
      setTroubleError('');
      queryClient.invalidateQueries({ queryKey: ['portal-customer-tickets'] });
      showPortalToast('success', 'Laporan kendala berhasil dikirim ke tim teknis.');
      if (res?.data?.id) {
        setShowTicketHistoryTimeline(false);
        setSelectedCustomerTicketId(res.data.id);
      }
    },
    onError: (err: any) => {
      setTroubleError(err.response?.data?.error || err.message || 'Gagal mengirim tiket');
    }
  });

  const confirmTicketResolvedMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      return (await api.post(`/portal/tickets/${id}/confirm-resolved`, { notes })).data;
    },
    onSuccess: () => {
      setConfirmResolveTicket(null);
      queryClient.invalidateQueries({ queryKey: ['portal-ticket-detail', selectedCustomerTicketId] });
      queryClient.invalidateQueries({ queryKey: ['portal-customer-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['portal-inbox'] });
      showPortalToast('success', 'Terima kasih! Tiket kendala telah ditandai selesai.');
    },
    onError: (err: any) => {
      setConfirmResolveTicket(null);
      showPortalToast(
        'error',
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Gagal mengonfirmasi tiket selesai'
      );
    }
  });

  const sendCustomerTicketReplyMutation = useMutation({
    mutationFn: async ({ id, message }: { id: string; message: string }) => {
      return (await api.post(`/portal/tickets/${id}/messages`, { message })).data;
    },
    onSuccess: () => {
      setCustomerReplyText('');
      queryClient.invalidateQueries({ queryKey: ['portal-ticket-detail', selectedCustomerTicketId] });
    },
    onError: (err: any) => {
      showPortalToast('error', err.response?.data?.error || err.message || 'Gagal mengirim pesan');
    }
  });
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateSelectedFile('CUSTOMER_PAYMENT_PROOF', file);
    if (validationError) {
      setReportError(validationError);
      showPortalToast('error', validationError);
      e.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('category', 'CUSTOMER_PAYMENT_PROOF');
    if (selectedInvoiceForReport?.invoiceNumber) {
      formData.append('invoiceNumber', String(selectedInvoiceForReport.invoiceNumber));
    }
    formData.append('file', file);
    setUploadingFile(true);
    setReportError('');

    try {
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setReportProofUrl(res.data.data.url);
      showPortalToast('success', 'Bukti pembayaran berhasil diunggah.');
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Gagal mengunggah bukti bayar';
      setReportError(errMsg);
      showPortalToast('error', errMsg);
    } finally {
      e.target.value = '';
      setUploadingFile(false);
    }
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  const formatDateIndo = (dateStr?: string | Date) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatPeriodIndo = (periodStr?: string) => {
    if (!periodStr) return '-';
    const parts = periodStr.split('-');
    if (parts.length === 2) {
      const year = parts[0];
      const monthIndex = parseInt(parts[1], 10) - 1;
      const months = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      if (months[monthIndex]) {
        return `${months[monthIndex]} ${year}`;
      }
    }
    return periodStr;
  };

  const getOverdueStatus = (dueDateStr?: string | Date) => {
    if (!dueDateStr) return null;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const due = new Date(dueDateStr);
    due.setHours(0, 0, 0, 0);
    const diffTime = now.getTime() - due.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays > 0) {
      return { text: `Lewat ${diffDays} hari`, isOverdue: true };
    } else if (diffDays === 0) {
      return { text: `Jatuh tempo hari ini`, isDueToday: true };
    } else {
      return { text: `${Math.abs(diffDays)} hari lagi`, isUpcoming: true };
    }
  };

  const sanitizeWhatsAppNumber = (phone?: string) => {
    if (!phone) return '';
    let cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('0')) {
      cleaned = '62' + cleaned.slice(1);
    }
    return cleaned;
  };

  const ispName = dashboardData?.isp?.name || customerUser?.tenant?.name || 'Penyedia Layanan Internet';
  const ispPhone = dashboardData?.isp?.phone || '';
  const ispEmail = dashboardData?.isp?.email || '';
  const customerName = dashboardData?.fullName || customerUser?.fullName || 'Pelanggan';
  const customerId = dashboardData?.customerNumber || customerUser?.customerNumber || '';

  // WhatsApp Customer Care Link
  const waCustomerCareUrl = `https://wa.me/${sanitizeWhatsAppNumber(ispPhone)}?text=${encodeURIComponent(
    `Halo Layanan Pelanggan ${ispName}, saya ${customerName} (ID Pelanggan: ${customerId}) ingin berkonsultasi mengenai layanan internet.`
  )}`;

  // Email Customer Care Link
  const mailCustomerCareUrl = `mailto:${ispEmail}?subject=${encodeURIComponent(
    `Permintaan Bantuan Layanan - ${customerId} - ${customerName}`
  )}&body=${encodeURIComponent(
    `Yth. Tim Layanan Pelanggan ${ispName},\n\nNama: ${customerName}\nID Pelanggan: ${customerId}\n\nPertanyaan / Kendala:\n`
  )}`;

  return (
    <div className="min-h-screen bg-[#f4f7fa] pb-24 font-sans text-slate-800">
      {/* Top Navbar Header */}
      <header className="bg-[#0c3755] text-white px-4 py-3 sticky top-0 z-30 shadow-md">
        <div className="max-w-[390px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-[#14476b] flex items-center justify-center font-bold text-sky-300 shadow-xs">
              <Wifi className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-base leading-tight truncate max-w-[210px] sm:max-w-xs text-white">
                {ispName}
              </h1>
              <p className="text-xs text-slate-300 font-medium">
                ID Pelanggan · <span className="font-mono">{customerId}</span>
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            title="Keluar"
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-[390px] mx-auto p-3.5 space-y-3.5">
        {/* ============================================================ */}
        {/* TAB 1: BERANDA (HOME) */}
        {/* ============================================================ */}
        {currentNav === 'home' && (
          <>
            {/* 1. Welcome & Status Section */}
            <div className="flex items-center justify-between pt-1 pb-1">
              <div>
                <span className="text-xs text-slate-500 block">Selamat datang,</span>
                <h2 className="text-xl font-black text-slate-900 tracking-tight">
                  {customerName}
                </h2>
              </div>
              {dashboardData?.status === 'ACTIVE' ? (
                <span className="px-3 py-1 bg-[#ecfdf5] border border-[#a7f3d0] text-[#15803d] rounded-full text-xs font-bold flex items-center gap-1.5 shadow-xs">
                  <span className="h-2 w-2 rounded-full bg-[#22c55e]" />
                  <span>Layanan Aktif</span>
                </span>
              ) : dashboardData?.status === 'ISOLATED' ? (
                <span className="px-3 py-1 bg-rose-50 border border-rose-200 text-rose-700 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-xs">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  <span>Layanan Terisolir</span>
                </span>
              ) : (
                <span className="px-3 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-full text-xs font-bold flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span>{dashboardData?.status || 'Menunggu Konfirmasi'}</span>
                </span>
              )}
            </div>

            {/* 2. Main Hero Card (Navy Blue #0c3755) */}
            {(() => {
              const primaryInvoice = dashboardData?.unpaidInvoices?.[0] || null;
              const hasPendingReview = primaryInvoice?.allocations?.some(
                (a: any) => a?.payment?.status === 'PENDING_VERIFICATION'
              );
              const overdueInfo = primaryInvoice ? getOverdueStatus(primaryInvoice.dueDate) : null;
              const displayAmount = primaryInvoice
                ? primaryInvoice.remainingAmount
                : (dashboardData?.totalOutstanding || 0);

              return (
                <div className="bg-[#0c3755] text-white rounded-2xl p-4 shadow-lg border border-[#14476b] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-300 font-medium">
                      {hasPendingReview
                        ? 'Laporan Pembayaran Ditinjau'
                        : primaryInvoice
                          ? 'Tagihan belum dibayar'
                          : 'Status Tagihan'}
                    </span>
                    {hasPendingReview ? (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-500/25 text-amber-300 border border-amber-400/40 flex items-center gap-1">
                        <Clock className="h-3 w-3 animate-pulse" />
                        <span>Dalam Tinjauan</span>
                      </span>
                    ) : primaryInvoice && overdueInfo ? (
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${overdueInfo.isOverdue
                          ? 'bg-[#fee2e2] text-[#dc2626]'
                          : overdueInfo.isDueToday
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-[#14476b] text-sky-200 border border-sky-400/30'
                          }`}
                      >
                        {overdueInfo.text}
                      </span>
                    ) : (
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#14476b] text-emerald-300 border border-emerald-400/30">
                        Lunas
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="text-2xl font-black text-white tracking-tight">
                      {formatRupiah(displayAmount)}
                    </div>
                    <div className="text-[11px] text-slate-300 font-medium mt-0.5">
                      {primaryInvoice ? (
                        <>
                          Jatuh tempo {formatDateIndo(primaryInvoice.dueDate)} ·{' '}
                          <span className="font-mono">{primaryInvoice.invoiceNumber}</span>
                        </>
                      ) : (
                        'Semua tagihan telah lunas dibayar'
                      )}
                    </div>
                  </div>

                  {/* Primary Action Button */}
                  {primaryInvoice && hasPendingReview ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentNav('history');
                        setHistorySubTab('payments');
                      }}
                      className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-2 text-xs shadow-md transition-all active:scale-[0.99] cursor-pointer"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      <span>Lihat Status Verifikasi Kasir</span>
                    </button>
                  ) : primaryInvoice ? (
                    <button
                      type="button"
                      onClick={() => openPaymentReportModal(primaryInvoice)}
                      className="w-full bg-[#22c55e] hover:bg-[#16a34a] text-slate-950 font-black py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-2 text-xs shadow-md transition-all active:scale-[0.99] cursor-pointer"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Bayar &amp; Konfirmasi Pembayaran</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCurrentNav('history')}
                      className="w-full bg-[#22c55e] hover:bg-[#16a34a] text-slate-950 font-black py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-2 text-xs shadow-md transition-all active:scale-[0.99] cursor-pointer"
                    >
                      <History className="h-3.5 w-3.5" />
                      <span>Lihat Riwayat Pembayaran</span>
                    </button>
                  )}

                  {/* Secondary Grid Buttons (Distinct non-duplicate actions) */}
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (primaryInvoice) {
                          openPrintableInvoice(primaryInvoice);
                        } else {
                          setCurrentNav('history');
                          setHistorySubTab('invoices');
                        }
                      }}
                      className="bg-[#14476b] hover:bg-[#185882] text-white text-[11px] font-semibold py-2 px-2.5 rounded-xl border border-white/10 text-center transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <FileText className="h-3.5 w-3.5 opacity-90" />
                      <span>{primaryInvoice ? 'Lihat Invoice' : 'Riwayat Tagihan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAccountSubView('methods')}
                      className="bg-[#14476b] hover:bg-[#185882] text-white text-[11px] font-semibold py-2 px-2.5 rounded-xl border border-white/10 text-center transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <CreditCard className="h-3.5 w-3.5 opacity-90" />
                      <span>Rekening &amp; Cara Bayar</span>
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* 3. Automatic Announcement Carousel */}
            {(() => {
              const currentSlide = carouselItems[activeSlideIndex] || carouselItems[0];
              if (!currentSlide) return null;

              const isUrgent =
                currentSlide.priority === 'URGENT' ||
                currentSlide.priority === 'EMERGENCY' ||
                currentSlide.category === 'EMERGENCY' ||
                currentSlide.category === 'MAINTENANCE';

              return (
                <div
                  onMouseEnter={() => setIsCarouselHovered(true)}
                  onMouseLeave={() => setIsCarouselHovered(false)}
                  className={`rounded-2xl p-4 border shadow-xs transition-all duration-300 relative overflow-hidden ${isUrgent
                    ? 'bg-[#fef6e9] border-[#fed7aa] text-amber-950'
                    : 'bg-sky-50/80 border-sky-200 text-slate-800'
                    }`}
                >
                  <div className="flex items-start gap-3">
                    {isUrgent ? (
                      <AlertCircle className="h-5 w-5 text-amber-700 flex-shrink-0 mt-0.5" />
                    ) : (
                      <Megaphone className="h-5 w-5 text-sky-700 flex-shrink-0 mt-0.5" />
                    )}

                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isUrgent && (
                            <span className="px-1.5 py-0.5 bg-amber-200/90 text-amber-900 rounded text-[9px] font-extrabold uppercase">
                              {currentSlide.category || 'PENTING'}
                            </span>
                          )}
                          <h4 className="font-bold text-xs truncate">
                            {currentSlide.title}
                          </h4>
                        </div>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap font-medium">
                          {new Date(currentSlide.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short'
                          })}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-700/90 line-clamp-2">
                        {currentSlide.content}
                      </p>

                      {/* Carousel Footer: Max 3 Dots & "Lihat Semua" */}
                      <div className="flex items-center justify-between pt-2">
                        {/* Max 3 Dots Indicator */}
                        <div className="flex items-center gap-1.5">
                          {carouselItems.map((_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setActiveSlideIndex(idx)}
                              className={`rounded-full transition-all duration-300 cursor-pointer ${activeSlideIndex === idx
                                ? 'w-5 h-1.5 bg-amber-600'
                                : 'w-1.5 h-1.5 bg-slate-300 hover:bg-slate-400'
                                }`}
                              title={`Slide ${idx + 1}`}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          {/* Prev / Next controls */}
                          {carouselItems.length > 1 && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveSlideIndex((prev) =>
                                    prev === 0 ? carouselItems.length - 1 : prev - 1
                                  )
                                }
                                className="p-1 rounded-lg hover:bg-black/5 text-slate-500 cursor-pointer"
                                title="Sebelumnya"
                              >
                                <ChevronLeft className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveSlideIndex((prev) => (prev + 1) % carouselItems.length)
                                }
                                className="p-1 rounded-lg hover:bg-black/5 text-slate-500 cursor-pointer"
                                title="Selanjutnya"
                              >
                                <ChevronRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          {hasMoreThanThreeAnnouncements && (
                            <button
                              type="button"
                              onClick={() => setShowAllAnnouncementsModal(true)}
                              className="text-[11px] font-bold text-amber-900 hover:underline flex items-center gap-0.5 cursor-pointer ml-1"
                            >
                              <span>Lihat Semua ({announcementsToUse.length})</span>
                              <ChevronRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 4. Active Package Card */}
            <div
              onClick={() => {
                if (dashboardData?.activePackage) {
                  setSelectedPackageForDetail(dashboardData.activePackage);
                  setShowPackageDetailModal(true);
                } else {
                  setCurrentNav('packages');
                }
              }}
              className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between cursor-pointer hover:border-slate-200 transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-[#e0f2fe] flex items-center justify-center text-[#0284c7] flex-shrink-0 shadow-xs">
                  <Wifi className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Paket aktif</span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                    {dashboardData?.activePackage?.name || 'Paket Layanan'}
                  </h3>
                </div>
              </div>
              <div className="text-right">
                <span className="text-sm sm:text-base font-extrabold text-slate-900 block">
                  {formatRupiah(dashboardData?.activePackage?.monthlyFee || 0)}
                </span>
                <span className="text-[11px] text-slate-400 block">per bulan</span>
              </div>
            </div>

            {/* 5. Rincian Tagihan Card (Hanya tampil jika ada tagihan berjalan agar tidak duplikat dengan kartu status Lunas) */}
            {(() => {
              const primaryInvoice = dashboardData?.unpaidInvoices?.[0] || null;
              if (!primaryInvoice) return null;

              const invoiceItems =
                primaryInvoice.items && primaryInvoice.items.length > 0
                  ? primaryInvoice.items
                  : [
                    {
                      id: 'fallback-item',
                      description: dashboardData?.activePackage?.name || 'Layanan Internet Fiber Optic',
                      amount:
                        primaryInvoice.amount ||
                        primaryInvoice.remainingAmount ||
                        dashboardData?.activePackage?.monthlyFee ||
                        0
                    }
                  ];

              return (
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Rincian Tagihan Aktif</h3>
                    <span className="text-[11px] font-mono text-slate-500">
                      {primaryInvoice.invoiceNumber}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400">Periode Tagihan</span>
                    <span className="font-semibold text-slate-700">
                      {formatPeriodIndo(primaryInvoice.billingPeriod)}
                    </span>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {invoiceItems.map((item: any, idx: number) => (
                      <div key={item.id || idx} className="flex justify-between items-center text-xs">
                        <span className="text-slate-700">{item.description}</span>
                        <span className="font-semibold text-slate-900">
                          {formatRupiah(item.amount)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-b border-dashed border-slate-200 my-2" />

                  <div className="flex justify-between items-center text-xs pt-0.5">
                    <span className="font-bold text-slate-800">Sisa tagihan</span>
                    <span className="text-sm font-extrabold text-[#dc2626]">
                      {formatRupiah(primaryInvoice.remainingAmount)}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* 6. Real-Time Jadwal Tagihan & Pembayaran */}
            {(() => {
              const primaryInvoice = dashboardData?.unpaidInvoices?.[0] || null;
              const schedule = dashboardData?.billingSchedule;
              const lastPayment = dashboardData?.lastPayment;
              const overdueInfo = primaryInvoice ? getOverdueStatus(primaryInvoice.dueDate) : null;
              const nextDueInfo =
                !primaryInvoice && schedule?.nextDueDate
                  ? getOverdueStatus(schedule.nextDueDate)
                  : null;

              return (
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
                        <Calendar className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 leading-tight">
                          Jadwal Tagihan &amp; Pembayaran
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Informasi tanggal siklus tagihan secara real-time
                        </p>
                      </div>
                    </div>
                  </div>

                  {primaryInvoice ? (
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5">
                        <span className="text-[11px] text-slate-400 block">Tanggal Terbit</span>
                        <span className="font-bold text-slate-800 block">
                          {formatDateIndo(primaryInvoice.issueDate)}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          Periode {formatPeriodIndo(primaryInvoice.billingPeriod)}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70 space-y-0.5">
                        <span className="text-[11px] text-amber-800 font-medium block">
                          Tanggal Jatuh Tempo
                        </span>
                        <span className="font-bold text-slate-900 block">
                          {formatDateIndo(primaryInvoice.dueDate)}
                        </span>
                        {overdueInfo && (
                          <span
                            className={`text-[10px] font-bold block ${overdueInfo.isOverdue ? 'text-rose-600' : 'text-amber-700'
                              }`}
                          >
                            {overdueInfo.text}
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-200/60 space-y-0.5">
                        <span className="text-[11px] text-rose-700 font-medium block">
                          Batas Sebelum Isolir
                        </span>
                        <span className="font-bold text-slate-900 block">
                          {schedule?.currentIsolationDate
                            ? formatDateIndo(schedule.currentIsolationDate)
                            : '-'}
                        </span>
                        <span className="text-[10px] text-rose-600 block">
                          +{schedule?.gracePeriodDays ?? 3} hari masa tenggang
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/60 space-y-0.5">
                        <span className="text-[11px] text-emerald-800 font-medium block">
                          Pembayaran Terakhir
                        </span>
                        <span className="font-bold text-slate-900 block">
                          {lastPayment ? formatDateIndo(lastPayment.paidAt) : 'Belum ada'}
                        </span>
                        <span className="text-[10px] text-emerald-700 block truncate">
                          {lastPayment
                            ? `${formatRupiah(lastPayment.amount)} · ${lastPayment.methodName}`
                            : 'Belum ada riwayat lunas'}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 space-y-0.5">
                        <span className="text-[11px] text-emerald-800 font-medium block">
                          Pembayaran Terakhir
                        </span>
                        <span className="font-bold text-slate-900 block">
                          {lastPayment ? formatDateIndo(lastPayment.paidAt) : 'Belum ada'}
                        </span>
                        <span className="text-[10px] text-emerald-700 block truncate">
                          {lastPayment
                            ? `${formatRupiah(lastPayment.amount)} · ${lastPayment.methodName}`
                            : 'Belum ada riwayat pembayaran'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5">
                        <span className="text-[11px] text-slate-400 block">
                          Tagihan Berikutnya Terbit
                        </span>
                        <span className="font-bold text-slate-800 block">
                          {schedule?.nextIssueDate ? formatDateIndo(schedule.nextIssueDate) : '-'}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          Periode {formatPeriodIndo(schedule?.nextPeriod)}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200/70 space-y-0.5">
                        <span className="text-[11px] text-sky-800 font-medium block">
                          Jatuh Tempo Berikutnya
                        </span>
                        <span className="font-bold text-slate-900 block">
                          {schedule?.nextDueDate ? formatDateIndo(schedule.nextDueDate) : '-'}
                        </span>
                        <span className="text-[10px] text-sky-700 block">
                          {nextDueInfo?.text || `${schedule?.dueDaysOffset ?? 10} hari sejak terbit`}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5">
                        <span className="text-[11px] text-slate-400 block">
                          Batas Isolir Berikutnya
                        </span>
                        <span className="font-bold text-slate-800 block">
                          {schedule?.nextIsolationDate
                            ? formatDateIndo(schedule.nextIsolationDate)
                            : '-'}
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          +{schedule?.gracePeriodDays ?? 3} hari masa tenggang
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 7. Ketentuan layanan (Timeline Minimalist Layout) */}
            {(() => {
              const schedule = dashboardData?.billingSchedule;
              const issueDay = schedule?.issueDay ?? 1;
              const dueDaysOffset = schedule?.dueDaysOffset ?? 10;
              const gracePeriodDays = schedule?.gracePeriodDays ?? 3;
              const penaltyAmount = schedule?.penaltyAmount ?? 0;
              const minSubscriptionMonths = schedule?.minSubscriptionMonths ?? 6;
              const isAnniversary = schedule?.mode === 'ANNIVERSARY';

              const rules = [
                {
                  title: `Tanggal ${issueDay} setiap bulan${isAnniversary ? ' (tgl pasang)' : ''}`,
                  description: 'Tagihan baru terbit otomatis dan muncul di beranda.',
                  dotColor: 'bg-[#0c3755]'
                },
                {
                  title: 'Bayar sebelum jatuh tempo',
                  description: `Jatuh tempo ${dueDaysOffset} hari setelah tanggal terbit. Layanan tetap aktif.`,
                  dotColor: 'bg-[#0c3755]'
                },
                {
                  title: `Lewat jatuh tempo (${gracePeriodDays} hari)`,
                  description: `Tidak ada denda keterlambatan bulanan. Internet tetap aktif selama ${gracePeriodDays} hari masa tenggang sebelum isolir.`,
                  dotColor: 'bg-[#0c3755]'
                },
                {
                  title: 'Lewat masa tenggang',
                  description:
                    penaltyAmount > 0 && minSubscriptionMonths > 0
                      ? `Layanan diisolir sementara / dapat diberhentikan hingga tagihan dilunasi. (Denda berhenti dini ${formatRupiah(penaltyAmount)} hanya berlaku bila berhenti ≤ ${minSubscriptionMonths} bulan berlangganan.)`
                      : 'Layanan diisolir sementara hingga tagihan dilunasi.',
                  dotColor: 'bg-[#c2590a]'
                },
                {
                  title: 'Sudah transfer',
                  description:
                    'Unggah bukti pembayaran. Status menjadi Dalam Tinjauan sampai kasir memeriksa mutasi, lalu layanan aktif kembali setelah dikonfirmasi lunas.',
                  dotColor: 'bg-[#16a34a]'
                }
              ];

              return (
                <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-100 space-y-4">
                  <h3 className="text-sm font-bold text-slate-900">Ketentuan layanan</h3>

                  <div className="space-y-0">
                    {rules.map((r, idx) => {
                      const isLast = idx === rules.length - 1;
                      return (
                        <div key={idx} className="flex items-stretch gap-3.5">
                          {/* Timeline Dot + Vertical Connector */}
                          <div className="flex flex-col items-center pt-1.5 w-3 shrink-0">
                            <span className={`h-2.5 w-2.5 rounded-full ${r.dotColor} shrink-0`} />
                            <div
                              className={`w-px flex-1 mt-1.5 ${isLast ? 'bg-slate-200/70' : 'bg-slate-200'
                                }`}
                            />
                          </div>

                          {/* Content */}
                          <div className={isLast ? 'pb-0.5 flex-1 min-w-0' : 'pb-4 flex-1 min-w-0'}>
                            <div className="text-[13px] font-bold text-slate-900 leading-snug">
                              {r.title}
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed mt-0.5">
                              {r.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* 7. Butuh Bantuan? Card */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Butuh bantuan?</h3>
                <p className="text-xs text-slate-500 leading-relaxed mt-0.5">
                  Tim customer care {ispName} siap membantu pertanyaan produk dan layanan Anda.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                {/* Email (Left) */}
                <a
                  href={mailCustomerCareUrl}
                  className="bg-[#eff6ff] border border-[#bfdbfe] hover:bg-[#dbeafe] rounded-2xl p-3 flex items-center gap-2.5 transition-all cursor-pointer group min-w-0 shadow-xs"
                >
                  <div className="h-9 w-9 rounded-xl bg-[#3b82f6] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold text-[#1e40af] block">Email</span>
                    <span className="text-[11px] text-[#1d4ed8] font-medium block truncate" title={ispEmail || 'admin@nekonet.id'}>
                      {ispEmail || 'admin@nekonet.id'}
                    </span>
                  </div>
                </a>

                {/* WhatsApp (Right) */}
                <a
                  href={waCustomerCareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#ecfdf5] border border-[#a7f3d0] hover:bg-[#d1fae5] rounded-2xl p-3 flex items-center gap-2.5 transition-all cursor-pointer group min-w-0 shadow-xs"
                >
                  <div className="h-9 w-9 rounded-xl bg-[#10b981] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                    <MessageCircle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-bold text-[#065f46] block">WhatsApp</span>
                    <span className="text-[11px] text-[#047857] font-medium block truncate" title={ispPhone || '081234567890'}>
                      {ispPhone || '081234567890'}
                    </span>
                  </div>
                </a>
              </div>
            </div>
          </>
        )}

        {/* ============================================================ */}
        {/* TAB 2: MENU PAKET LAYANAN TERSEDIA (KATALOG PAKET) */}
        {/* ============================================================ */}
        {currentNav === 'packages' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setCurrentNav('home')}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-3.5 py-2 rounded-xl shadow-xs border border-slate-200 cursor-pointer transition-all"
            >
              <ArrowLeft className="h-4 w-4 text-[#0c3755]" />
              <span>Kembali ke Beranda</span>
            </button>

            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Paket Layanan Tersedia</h2>
                <p className="text-xs text-slate-500">
                  Pilihan paket internet fiber optic resmi dari {ispName}
                </p>
              </div>
            </div>

            <div className="space-y-5 pt-2">
              {availablePackages && availablePackages.length > 0 ? (
                availablePackages.map((pkg: any) => {
                  const isCurrent = dashboardData?.activePackage?.name === pkg.name;

                  return (
                    <div
                      key={pkg.id}
                      className={`bg-white rounded-2xl p-5 border-2 transition-all space-y-4 shadow-sm relative ${isCurrent ? 'border-sky-500 bg-sky-50/30' : 'border-slate-200 hover:border-slate-300'
                        }`}
                    >
                      {isCurrent && (
                        <span className="absolute -top-3 left-5 px-3 py-0.5 bg-sky-500 text-white rounded-full text-[10px] font-bold tracking-wide uppercase shadow-xs">
                          Paket Aktif
                        </span>
                      )}

                      {/* Artistic Top Bar Header */}
                      <div className="flex items-center gap-3">
                        <div className="w-16 min-w-[64px] shrink-0 px-2 py-2 bg-pink-100 text-pink-700 rounded-xl flex flex-col items-center justify-center text-center leading-tight">
                          <span className="text-base font-black tabular-nums">{pkg.speedMbps}</span>
                          <span className="text-[10px] font-bold">Mbps</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-tight">
                            {pkg.name}
                          </h3>
                          <span className="text-[11px] text-slate-400 font-medium block mt-0.5">
                            Kategori: {pkg.serviceType === 'BUSINESS' ? 'Internet Bisnis' : 'Internet Rumah'}
                          </span>
                        </div>
                      </div>

                      {/* Detail Spesifikasi */}
                      <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
                        <div className="flex items-center gap-2.5 text-slate-700">
                          <Zap className="h-4 w-4 text-pink-600 flex-shrink-0" />
                          <span>Internet unlimited hingga {pkg.speedMbps} Mbps (Simetris)</span>
                        </div>
                        <div className="flex items-center gap-2.5 text-slate-700">
                          <Wifi className="h-4 w-4 text-pink-600 flex-shrink-0" />
                          <span>Termasuk Router Wi-Fi & Modem ONT Fiber Optic</span>
                        </div>
                        <div className="flex items-center gap-2.5 text-slate-700">
                          <Wrench className="h-4 w-4 text-pink-600 flex-shrink-0" />
                          <span>Instalasi & aktivasi jaringan resmi ISP</span>
                        </div>
                        <div className="flex items-center gap-2.5 text-slate-700">
                          <Smartphone className="h-4 w-4 text-pink-600 flex-shrink-0" />
                          <span>Rekomendasi hingga {Math.max(5, Math.round(pkg.speedMbps / 3))} devices</span>
                        </div>
                        <div className="flex items-center gap-2.5 text-slate-700">
                          <Home className="h-4 w-4 text-pink-600 flex-shrink-0" />
                          <span className="line-clamp-2">
                            {pkg.description || 'Ideal untuk keluarga dengan pemakaian streaming 4K, video call, download & game online'}
                          </span>
                        </div>
                      </div>

                      {/* Footer & Action */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <div className="shrink-0">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                            Biaya Langganan:
                          </span>
                          <span className="text-base font-black text-slate-900 whitespace-nowrap">
                            {formatRupiah(pkg.monthlyFee)}
                            <span className="text-xs font-normal text-slate-500">/bln</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => {
                              setSelectedPackageForDetail(pkg);
                              setShowPackageDetailModal(true);
                            }}
                            className="px-3 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-xl font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Rincian
                          </button>
                          {!isCurrent && (
                            <a
                              href={`https://wa.me/${sanitizeWhatsAppNumber(ispPhone)}?text=${encodeURIComponent(
                                `Halo Layanan Pelanggan ${ispName}, saya ${customerName} (ID Pelanggan: ${customerId}) ingin mengajukan informasi perubahan/upgrade ke paket ${pkg.name} (${pkg.speedMbps} Mbps) dengan tarif ${formatRupiah(pkg.monthlyFee)}/bulan.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>Upgrade</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
                  Memuat daftar paket layanan...
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: RIWAYAT TAGIHAN & PEMBAYARAN (MATCHING IMAGE 3) */}
        {/* ============================================================ */}
        {currentNav === 'history' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setCurrentNav('home')}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-3.5 py-2 rounded-xl shadow-xs border border-slate-200 cursor-pointer transition-all"
            >
              <ArrowLeft className="h-4 w-4 text-[#0c3755]" />
              <span>Kembali ke Beranda</span>
            </button>

            {/* Header & Segmented Pill Controls matching Image 3 */}
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">Riwayat</h2>

              {/* Segmented control pills matching Image 3 */}
              <div className="flex items-center gap-2 text-xs font-semibold">
                <button
                  onClick={() => setHistorySubTab('invoices')}
                  className={`px-4 py-1.5 rounded-full border transition-all cursor-pointer ${historySubTab === 'invoices'
                    ? 'border-pink-600 text-pink-700 bg-pink-50/60 shadow-xs'
                    : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                >
                  Riwayat Tagihan
                </button>
                <button
                  onClick={() => setHistorySubTab('payments')}
                  className={`px-4 py-1.5 rounded-full border transition-all cursor-pointer ${historySubTab === 'payments'
                    ? 'border-pink-600 text-pink-700 bg-pink-50/60 shadow-xs'
                    : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                >
                  Riwayat Pembayaran
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Kamu bisa lihat riwayat dan status tagihan di sini
              </p>
            </div>

            {/* Sub-Tab 1: Riwayat Tagihan (Cards matching Image 3 with Status Filters) */}
            {historySubTab === 'invoices' && (
              <div className="space-y-3">
                {/* Status Filter Chips: Semua, Jatuh Tempo, Dalam Tinjauan, Belum Bayar, Lunas */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar text-xs">
                  {[
                    { key: 'ALL', label: 'Semua', count: invoiceCounts.ALL, activeClass: 'bg-[#0c3755] text-white border-[#0c3755]' },
                    { key: 'OVERDUE', label: 'Jatuh Tempo', count: invoiceCounts.OVERDUE, activeClass: 'bg-rose-600 text-white border-rose-600' },
                    { key: 'PENDING_REVIEW', label: 'Dalam Tinjauan', count: invoiceCounts.PENDING_REVIEW, activeClass: 'bg-amber-600 text-white border-amber-600' },
                    { key: 'UNPAID', label: 'Belum Bayar', count: invoiceCounts.UNPAID, activeClass: 'bg-orange-600 text-white border-orange-600' },
                    { key: 'PAID', label: 'Lunas', count: invoiceCounts.PAID, activeClass: 'bg-emerald-600 text-white border-emerald-600' }
                  ].map((pill) => {
                    const isActive = invoiceFilterStatus === pill.key;
                    return (
                      <button
                        key={pill.key}
                        type="button"
                        onClick={() => setInvoiceFilterStatus(pill.key)}
                        className={`whitespace-nowrap px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${isActive
                          ? `${pill.activeClass} shadow-xs`
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                      >
                        <span>{pill.label}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${isActive ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                            }`}
                        >
                          {pill.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {filteredInvoices && filteredInvoices.length > 0 ? (
                  filteredInvoices.map((inv: any) => {
                    const effectiveStatus = getInvoiceEffectiveStatus(inv);
                    const isPaid = effectiveStatus === 'PAID';
                    const isPendingReview = effectiveStatus === 'PENDING_REVIEW';
                    const isOverdue = effectiveStatus === 'OVERDUE';
                    const isUnpaid = effectiveStatus === 'UNPAID';

                    return (
                      <div
                        key={inv.id}
                        className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3 text-xs transition-all"
                      >
                        {/* Header: Package Name & "Simpan Tagihan [Download Icon]" */}
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 text-sm">
                            {inv.packageNameSnap || dashboardData?.activePackage?.name || 'Paket Internet FTTH'}
                          </span>
                          <button
                            onClick={() => openPrintableInvoice(inv)}
                            className="text-pink-600 hover:text-pink-700 font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <span>Simpan Tagihan</span>
                            <Download className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Divider */}
                        <div className="border-t border-slate-100" />

                        {/* 2-Columns Grid: Jumlah & Tanggal */}
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <span className="text-slate-400 text-[11px] block">Jumlah</span>
                            <span className="font-bold text-slate-900 text-sm">
                              {formatRupiah(inv.totalAmount)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[11px] block">Tanggal Jatuh Tempo</span>
                            <span className={`font-medium text-xs ${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-700'}`}>
                              {new Date(inv.dueDate).toLocaleDateString('id-ID')}
                              {isOverdue && <span className="block text-[10px] text-rose-500 font-normal">Lewat jatuh tempo</span>}
                            </span>
                          </div>
                        </div>

                        {/* Status Badge below matching Requirements */}
                        <div className="pt-1 flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            {isPaid && (
                              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-full text-xs font-semibold flex items-center gap-1">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                <span>Sudah Bayar</span>
                              </span>
                            )}

                            {isPendingReview && (
                              <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-xs font-semibold flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5 text-amber-600 animate-pulse" />
                                <span>Dalam Tinjauan</span>
                              </span>
                            )}

                            {isOverdue && (
                              <div className="flex items-center gap-2">
                                <span className="px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200/60 rounded-full text-xs font-bold flex items-center gap-1">
                                  <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                                  <span>Jatuh Tempo</span>
                                </span>
                                <button
                                  onClick={() => openPaymentReportModal(inv)}
                                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs font-semibold cursor-pointer shadow-xs active:scale-95 transition-all"
                                >
                                  Bayar
                                </button>
                              </div>
                            )}

                            {isUnpaid && (
                              <div className="flex items-center gap-2">
                                <span className="px-3 py-1 bg-orange-50 text-orange-700 border border-orange-200/60 rounded-full text-xs font-bold">
                                  Belum Bayar
                                </span>
                                <button
                                  onClick={() => openPaymentReportModal(inv)}
                                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs font-semibold cursor-pointer shadow-xs active:scale-95 transition-all"
                                >
                                  Bayar
                                </button>
                              </div>
                            )}

                            {effectiveStatus === 'VOID' && (
                              <span className="px-3 py-1 bg-slate-100 text-slate-500 border border-slate-200 rounded-full text-xs font-medium">
                                Dibatalkan (VOID)
                              </span>
                            )}

                            <button
                              onClick={() => openPrintableInvoice(inv)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-all"
                              title="Cetak / Simpan PDF Invoice"
                            >
                              <Printer className="h-3 w-3" />
                              <span>Cetak</span>
                            </button>
                          </div>

                          <span className="text-[11px] font-mono text-slate-400">
                            {inv.invoiceNumber}
                          </span>
                        </div>

                        {/* Notice if invoice has pending payment verification */}
                        {isPendingReview && (
                          <div className="mt-2 p-2 bg-amber-50/80 border border-amber-200/70 rounded-xl flex items-center justify-between text-[11px] text-amber-800">
                            <span className="flex items-center gap-1.5">
                              <Info className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                              <span>Bukti transfer sedang diverifikasi kasir ISP.</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setHistorySubTab('payments')}
                              className="text-amber-900 font-bold hover:underline shrink-0 ml-2 cursor-pointer"
                            >
                              Cek Pembayaran &rarr;
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-2">
                    <FileText className="h-8 w-8 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-600">
                      {invoiceFilterStatus === 'ALL'
                        ? 'Belum ada riwayat tagihan.'
                        : `Tidak ada tagihan dengan status "${invoiceFilterStatus === 'OVERDUE'
                          ? 'Jatuh Tempo'
                          : invoiceFilterStatus === 'PENDING_REVIEW'
                            ? 'Dalam Tinjauan'
                            : invoiceFilterStatus === 'UNPAID'
                              ? 'Belum Bayar'
                              : 'Lunas'
                        }".`}
                    </p>
                    {invoiceFilterStatus !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setInvoiceFilterStatus('ALL')}
                        className="text-xs font-bold text-sky-600 hover:text-sky-700 underline cursor-pointer"
                      >
                        Tampilkan Semua Tagihan
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Sub-Tab 2: Riwayat Pembayaran (Receipts) */}
            {historySubTab === 'payments' && (
              <div className="space-y-3">
                {/* Status Filter Chips for Payments */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar text-xs">
                  {[
                    { key: 'ALL', label: 'Semua', count: paymentCounts.ALL, activeClass: 'bg-[#0c3755] text-white border-[#0c3755]' },
                    { key: 'CONFIRMED', label: 'Terkonfirmasi Lunas', count: paymentCounts.CONFIRMED, activeClass: 'bg-emerald-600 text-white border-emerald-600' },
                    { key: 'PENDING_VERIFICATION', label: 'Dalam Tinjauan', count: paymentCounts.PENDING_VERIFICATION, activeClass: 'bg-amber-600 text-white border-amber-600' },
                    { key: 'REJECTED', label: 'Ditolak', count: paymentCounts.REJECTED, activeClass: 'bg-rose-600 text-white border-rose-600' }
                  ].map((pill) => {
                    const isActive = paymentFilterStatus === pill.key;
                    return (
                      <button
                        key={pill.key}
                        type="button"
                        onClick={() => setPaymentFilterStatus(pill.key)}
                        className={`whitespace-nowrap px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${isActive
                          ? `${pill.activeClass} shadow-xs`
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                      >
                        <span>{pill.label}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${isActive ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                            }`}
                        >
                          {pill.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {filteredPayments && filteredPayments.length > 0 ? (
                  filteredPayments.map((p: any) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-2.5 text-xs"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-mono font-bold text-emerald-700 text-sm">
                          {p.receiptNumber}
                        </span>
                        <span className="text-slate-400 text-[11px]">
                          {new Date(p.paidAt).toLocaleDateString('id-ID')}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-2">
                        <div>
                          <span className="text-slate-400 text-[11px] block">Jumlah Dibayar</span>
                          <span className="font-bold text-slate-900 text-sm">
                            {formatRupiah(p.amount)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 text-[11px] block">Metode Pembayaran</span>
                          <span className="font-medium text-slate-700 text-xs">
                            {p.methodName}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          {p.status === 'PENDING_VERIFICATION' && (
                            <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-[11px] font-semibold flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 text-amber-600 animate-pulse" />
                              <span>Menunggu Verifikasi Kasir</span>
                            </span>
                          )}

                          {p.status === 'REJECTED' && (
                            <span className="px-3 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-full text-[11px] font-bold flex items-center gap-1.5">
                              <XCircle className="h-3.5 w-3.5 text-rose-600" />
                              <span>Laporan Ditolak</span>
                            </span>
                          )}

                          {p.status === 'CONFIRMED' && (
                            <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-[11px] font-semibold flex items-center gap-1.5">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Terkonfirmasi Lunas</span>
                            </span>
                          )}

                          {(p.status === 'VOID' || p.isVoided) && (
                            <span className="px-3 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-[11px] font-semibold">
                              Dibatalkan (VOID)
                            </span>
                          )}

                          {p.status === 'CONFIRMED' && (
                            <button
                              onClick={() => openPrintablePayment(p)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-all"
                              title="Cetak Kuitansi Resmi"
                            >
                              <Printer className="h-3 w-3" />
                              <span>Kuitansi</span>
                            </button>
                          )}
                        </div>

                        {/* If Rejected: Show Warning Box with Rejection Reason */}
                        {p.status === 'REJECTED' && (
                          <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl text-xs space-y-1">
                            <span className="font-bold text-rose-900 flex items-center gap-1">
                              <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                              <span>Alasan Penolakan Kasir:</span>
                            </span>
                            <p className="text-[11px] text-rose-700 italic">
                              "{p.rejectionReason || 'Bukti transfer tidak valid atau dana tidak ditemukan di mutasi bank.'}"
                            </p>
                            <div className="pt-1 text-[11px] text-slate-500">
                              Silakan periksa kembali mutasi rekening Anda atau lakukan pembayaran ulang.
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-2">
                    <CreditCard className="h-8 w-8 text-slate-300 mx-auto" />
                    <p className="text-xs font-semibold text-slate-600">
                      {paymentFilterStatus === 'ALL'
                        ? 'Belum ada riwayat pembayaran yang terverifikasi.'
                        : `Tidak ada pembayaran dengan status "${paymentFilterStatus === 'CONFIRMED'
                          ? 'Terkonfirmasi Lunas'
                          : paymentFilterStatus === 'PENDING_VERIFICATION'
                            ? 'Dalam Tinjauan'
                            : 'Ditolak'
                        }".`}
                    </p>
                    {paymentFilterStatus !== 'ALL' && (
                      <button
                        type="button"
                        onClick={() => setPaymentFilterStatus('ALL')}
                        className="text-xs font-bold text-sky-600 hover:text-sky-700 underline cursor-pointer"
                      >
                        Tampilkan Semua Pembayaran
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: INBOX NOTIFIKASI PELANGGAN */}
        {/* ============================================================ */}
        {currentNav === 'inbox' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>Inbox &amp; Notifikasi</span>
                  {inboxUnreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FC4C13] text-white text-[10px] font-extrabold">
                      {inboxUnreadCount} Baru
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-500">
                  Update verifikasi bayar, tagihan, tiket bantuan, dan pengumuman ISP
                </p>
              </div>

              {inboxUnreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllInboxReadMutation.mutate()}
                  disabled={markAllInboxReadMutation.isPending}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700 flex items-center gap-1 shadow-xs cursor-pointer shrink-0"
                >
                  <CheckCheck className="h-3.5 w-3.5 text-[#0c3755]" />
                  <span>Tandai Dibaca</span>
                </button>
              )}
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
              {[
                { key: 'ALL', label: 'Semua', count: inboxItems.length },
                { key: 'PAYMENT', label: 'Pembayaran', count: inboxItems.filter((i) => i.category === 'PAYMENT').length },
                { key: 'INVOICE', label: 'Tagihan', count: inboxItems.filter((i) => i.category === 'INVOICE').length },
                { key: 'TICKET', label: 'Tiket', count: inboxItems.filter((i) => i.category === 'TICKET').length },
                { key: 'ANNOUNCEMENT', label: 'Info ISP', count: inboxItems.filter((i) => i.category === 'ANNOUNCEMENT').length }
              ].map((pill) => {
                const active = inboxFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setInboxFilter(pill.key as any)}
                    className={`whitespace-nowrap px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${active
                      ? 'bg-[#0c3755] text-white border-[#0c3755] shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`px-1.5 rounded-full text-[10px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Inbox Message List */}
            {filteredInboxItems.length === 0 ? (
              <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-2">
                <Inbox className="h-8 w-8 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-600">Inbox masih kosong</p>
                <p className="text-[11px] text-slate-400">
                  Belum ada pesan baru pada kategori ini.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredInboxItems.map((item) => {
                  const isUrgent = item.priority === 'URGENT';
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (!item.isRead) {
                          markInboxReadMutation.mutate(item.id);
                        }
                        if (item.meta?.targetNav === 'history') {
                          setCurrentNav('history');
                          if (item.meta.historySubTab) {
                            setHistorySubTab(item.meta.historySubTab);
                          }
                        } else if (item.meta?.targetNav === 'home') {
                          setCurrentNav('home');
                        } else if (item.meta?.targetNav === 'account') {
                          openAccountSubView(item.meta.accountSubView || 'menu');
                          if (item.meta.ticketId) {
                            setSelectedCustomerTicketId(item.meta.ticketId);
                          }
                        }
                      }}
                      className={`rounded-2xl p-4 border shadow-xs transition-all cursor-pointer space-y-1.5 ${!item.isRead
                        ? 'bg-white border-[#0c3755]/30 ring-1 ring-[#0c3755]/10'
                        : 'bg-white border-slate-200/80 hover:border-slate-300'
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${!item.isRead
                              ? 'bg-[#FC4C13]'
                              : isUrgent
                                ? 'bg-rose-400'
                                : 'bg-slate-300'
                              }`}
                          />
                          <h4 className="font-bold text-xs text-slate-900 leading-snug">
                            {item.title}
                          </h4>
                        </div>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                          {new Date(item.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short'
                          })}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 leading-relaxed pl-4">
                        {item.message}
                      </p>

                      {item.meta?.targetNav && (
                        <div className="pl-4 pt-1 flex items-center gap-1 text-[11px] font-semibold text-[#0c3755]">
                          <span>
                            {item.category === 'PAYMENT'
                              ? 'Lihat Riwayat Pembayaran'
                              : item.category === 'INVOICE'
                                ? 'Bayar di Beranda'
                                : item.category === 'TICKET'
                                  ? 'Buka Tiket Bantuan'
                                  : 'Lihat Detail'}
                          </span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => refetchInbox()}
                className="text-[11px] text-slate-500 hover:text-slate-700 font-medium cursor-pointer"
              >
                Ketuk untuk menyegarkan Inbox
              </button>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 5: AKUN (HUB PROFIL SAYA, BANTUAN, CARA BAYAR) */}
        {/* ============================================================ */}
        {currentNav === 'account' && accountSubView === 'menu' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900">Akun</h2>

            {/* Profile Summary Header */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3.5">
              <div className="flex items-center gap-3.5">
                <div className="h-12 w-12 rounded-full bg-[#0c3755] text-white flex items-center justify-center font-bold text-base shrink-0">
                  {customerName
                    .split(' ')
                    .map((w: string) => w[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || 'PL'}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-extrabold text-slate-900 truncate uppercase">
                    {customerName}
                  </h3>
                  <div className="text-xs font-mono text-slate-500 mt-0.5">{customerId}</div>
                </div>
                {dashboardData?.status === 'ACTIVE' ? (
                  <span className="px-2.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full text-[10px] font-bold shrink-0">
                    Aktif
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-full text-[10px] font-bold shrink-0">
                    {dashboardData?.status || '-'}
                  </span>
                )}
              </div>

              {/* Active Package Speed Banner (Matching clean mobile account hub) */}
              {dashboardData?.activePackage && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPackageForDetail(dashboardData.activePackage);
                    setShowPackageDetailModal(true);
                  }}
                  className="w-full p-3 rounded-xl bg-gradient-to-r from-[#0c3755] to-[#17517a] text-white flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-95 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="px-2.5 py-1.5 rounded-lg bg-white text-[#0c3755] text-center leading-tight shrink-0">
                      <span className="text-sm font-black block">
                        {dashboardData.activePackage.speedMbps}
                      </span>
                      <span className="text-[9px] font-bold uppercase block">Mbps</span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-sky-200 block">
                        {formatRupiah(dashboardData.activePackage.monthlyFee)} / bulan
                      </span>
                      <span className="text-xs font-bold text-white block truncate">
                        {dashboardData.activePackage.name}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-sky-200 shrink-0" />
                </button>
              )}
            </div>

            {/* Section: Akun saya */}
            <div className="space-y-1.5">
              <div className="px-1 text-xs font-bold text-slate-700">Akun saya</div>
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAccountSubView('profile')}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <User className="h-4 w-4 text-slate-600 shrink-0" />
                    <span className="text-xs font-semibold text-slate-800">Profil Saya</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>

            {/* Section: Layanan & Pembayaran */}
            <div className="space-y-1.5">
              <div className="px-1 text-xs font-bold text-slate-700">Layanan &amp; Pembayaran</div>
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setAccountSubView('tickets')}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <LifeBuoy className="h-4 w-4 text-slate-600 shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-slate-800 block">Bantuan</span>
                      <span className="text-[10px] text-slate-400 block">
                        Tiket gangguan teknis &amp; hubungi customer care
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {customerTickets.filter((t: any) => t.status !== TicketStatus.RESOLVED).length > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-bold">
                        {customerTickets.filter((t: any) => t.status !== TicketStatus.RESOLVED).length}
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setAccountSubView('methods')}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="h-4 w-4 text-slate-600 shrink-0" />
                    <div>
                      <span className="text-xs font-semibold text-slate-800 block">Cara Bayar</span>
                      <span className="text-[10px] text-slate-400 block">
                        Rekening bank transfer, QRIS, &amp; loket pembayaran
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>

            {/* Section: Lainnya */}
            <div className="space-y-1.5">
              <div className="px-1 text-xs font-bold text-slate-700">Lainnya</div>
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <button
                  type="button"
                  onClick={logout}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-rose-50/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <LogOut className="h-4 w-4 text-rose-600 shrink-0" />
                    <span className="text-xs font-semibold text-rose-600">Keluar Akun</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-rose-300 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SUB-VIEW AKUN: PROFIL SAYA */}
        {/* ============================================================ */}
        {currentNav === 'account' && accountSubView === 'profile' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setAccountSubView('menu')}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-3.5 py-2 rounded-xl shadow-xs border border-slate-200 cursor-pointer transition-all"
            >
              <ArrowLeft className="h-4 w-4 text-[#0c3755]" />
              <span>Kembali ke Akun</span>
            </button>

            <div>
              <h2 className="text-base font-bold text-slate-900">Profil Saya</h2>
              <p className="text-xs text-slate-500">
                Informasi akun pelanggan dan detail sambungan layanan FTTH
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs divide-y divide-slate-100 text-xs overflow-hidden">
              <div className="p-3.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  <span>Nama Lengkap</span>
                </span>
                <span className="font-bold text-slate-900 text-right">{customerName}</span>
              </div>

              <div className="p-3.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5 text-slate-400" />
                  <span>ID Pelanggan</span>
                </span>
                <span className="font-mono font-bold text-[#0c3755]">{customerId}</span>
              </div>

              <div className="p-3.5 flex items-center justify-between gap-3">
                <span className="text-slate-500 flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span>WhatsApp / Telp</span>
                </span>
                <span className="font-mono font-semibold text-slate-800">
                  {dashboardData?.phone || '-'}
                </span>
              </div>

              <div className="p-3.5 flex items-start justify-between gap-3">
                <span className="text-slate-500 flex items-center gap-2 shrink-0">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>Alamat Pasang</span>
                </span>
                <span className="text-slate-800 text-right leading-relaxed">
                  {[
                    dashboardData?.installationAddress,
                    dashboardData?.village ? `Ds. ${dashboardData.village}` : '',
                    dashboardData?.district ? `Kec. ${dashboardData.district}` : ''
                  ]
                    .filter(Boolean)
                    .join(', ') || '-'}
                </span>
              </div>

              {dashboardData?.activePackage && (
                <>
                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <span className="text-slate-500 flex items-center gap-2">
                      <Wifi className="h-3.5 w-3.5 text-slate-400" />
                      <span>Paket Internet</span>
                    </span>
                    <span className="font-bold text-slate-900 text-right">
                      {dashboardData.activePackage.name} ({dashboardData.activePackage.speedMbps} Mbps)
                    </span>
                  </div>

                  <div className="p-3.5 flex items-center justify-between gap-3">
                    <span className="text-slate-500 flex items-center gap-2">
                      <Network className="h-3.5 w-3.5 text-slate-400" />
                      <span>ODP / PPPoE</span>
                    </span>
                    <span className="font-mono text-slate-700 text-right">
                      {dashboardData.activePackage.odpCode
                        ? `${dashboardData.activePackage.odpCode} (Port ${dashboardData.activePackage.portNumber || '-'})`
                        : '-'}
                      {dashboardData.activePackage.pppoeUsername
                        ? ` · ${dashboardData.activePackage.pppoeUsername}`
                        : ''}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SUB-VIEW AKUN: CARA BAYAR (REKENING ISP) */}
        {/* ============================================================ */}
        {currentNav === 'account' && accountSubView === 'methods' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setAccountSubView('menu')}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-3.5 py-2 rounded-xl shadow-xs border border-slate-200 cursor-pointer transition-all"
            >
              <ArrowLeft className="h-4 w-4 text-[#0c3755]" />
              <span>Kembali ke Akun</span>
            </button>

            <div>
              <h2 className="text-base font-bold text-slate-900">Rekening Resmi Pembayaran</h2>
              <p className="text-xs text-slate-500">
                Pilih salah satu nomor rekening ISP di bawah untuk transfer tagihan
              </p>
            </div>

            <div className="space-y-3">
              {paymentMethods?.map((pm: any) => (
                <div key={pm.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 text-sm">{pm.name}</span>
                    <span className="px-2 py-0.5 bg-sky-50 text-sky-700 rounded text-[10px] font-mono font-bold">
                      {pm.type}
                    </span>
                  </div>
                  {pm.accountNumber && (
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 font-mono flex justify-between items-center">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Nomor Rekening / Pembayaran:</span>
                        <span className="text-base font-black text-sky-800">{pm.accountNumber}</span>
                        {pm.accountHolder && (
                          <span className="text-[11px] text-slate-600 block">a.n. {pm.accountHolder}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(pm.accountNumber);
                            setCopiedMethodId(pm.id);
                            showPortalToast('success', 'Nomor rekening berhasil disalin!');
                            window.setTimeout(() => {
                              setCopiedMethodId((curr) => (curr === pm.id ? null : curr));
                            }, 2000);
                          } catch {
                            showPortalToast('error', 'Gagal menyalin nomor rekening ke clipboard.');
                          }
                        }}
                        className={`px-3 py-1.5 border rounded-lg text-xs font-semibold shadow-xs cursor-pointer flex items-center gap-1 transition-all ${copiedMethodId === pm.id
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                          }`}
                      >
                        {copiedMethodId === pm.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <span>Salin</span>
                        )}
                      </button>
                    </div>
                  )}
                  {(pm.type === 'QRIS_STATIC' || pm.type === 'QRIS' || pm.qrImageUrl) && (
                    <HybridQrisPreview
                      staticQrUrl={pm.qrImageUrl}
                      dynamicQrUrl={dashboardData?.activePackage?.qrisImageUrl}
                      packageName={dashboardData?.activePackage?.name}
                      methodName={pm.name}
                      variant="portal-light"
                    />
                  )}
                  {pm.instructions && (
                    <p className="text-[11px] text-slate-500 pt-1 leading-relaxed">{pm.instructions}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* SUB-VIEW AKUN: PUSAT BANTUAN & TIKET TEKNIS */}
        {/* ============================================================ */}
        {currentNav === 'account' && accountSubView === 'tickets' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setAccountSubView('menu')}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 px-3.5 py-2 rounded-xl shadow-xs border border-slate-200 cursor-pointer transition-all"
            >
              <ArrowLeft className="h-4 w-4 text-[#0c3755]" />
              <span>Kembali ke Akun</span>
            </button>

            {/* Header Card */}
            <div className="bg-gradient-to-br from-sky-600 to-blue-700 rounded-3xl p-5 text-white shadow-md space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 bg-white/10 backdrop-blur-xs rounded-2xl border border-white/20">
                    <LifeBuoy className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold leading-tight">Pusat Bantuan Teknik</h2>
                    <p className="text-xs text-sky-100">Bantuan koneksi internet, router & jaringan FTTH</p>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <span className="text-xs text-sky-100">Ada kendala koneksi?</span>
                <button
                  type="button"
                  onClick={() => setShowCreateTroubleTicketModal(true)}
                  className="px-3.5 py-1.5 bg-white text-sky-700 hover:bg-sky-50 rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <span>+ Lapor Kendala</span>
                </button>
              </div>
            </div>

            {/* Ticket List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Daftar Tiket Anda ({customerTickets.length})
                </span>
                <button
                  type="button"
                  onClick={() => refetchCustomerTickets()}
                  className="text-xs text-sky-600 hover:text-sky-700 flex items-center gap-1 cursor-pointer"
                >
                  <Clock className="h-3 w-3" />
                  <span>Segarkan</span>
                </button>
              </div>

              {customerTickets.length > 0 ? (
                customerTickets.map((t: any) => {
                  const isResolved = t.status === TicketStatus.RESOLVED;
                  const isWaiting = t.status === TicketStatus.WAITING_RESPONSE;
                  const isInProgress = t.status === TicketStatus.IN_PROGRESS;

                  return (
                    <div
                      key={t.id}
                      onClick={() => {
                        setShowTicketHistoryTimeline(false);
                        setSelectedCustomerTicketId(t.id);
                      }}
                      className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs hover:border-sky-300 hover:shadow-md cursor-pointer transition-all space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-xs text-sky-700">
                          {t.ticketNumber}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${isResolved
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : isWaiting
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : isInProgress
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}
                        >
                          {t.status === TicketStatus.OPEN && '1. Baru (Open)'}
                          {t.status === TicketStatus.IN_PROGRESS && '2. Sedang Dikerjakan'}
                          {t.status === TicketStatus.WAITING_RESPONSE && '3. Menunggu Respon Anda'}
                          {t.status === TicketStatus.RESOLVED && '4. Selesai (Resolved)'}
                        </span>
                      </div>

                      <div>
                        <h4 className="font-bold text-sm text-slate-900 leading-snug line-clamp-1">
                          {t.title}
                        </h4>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                          {t.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span>
                            {new Date(t.createdAt).toLocaleString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit'
                            })} WIB
                          </span>
                        </span>
                        <span className="text-sky-600 font-semibold flex items-center gap-0.5">
                          <span>Detail & Balasan</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-2">
                  <LifeBuoy className="h-8 w-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">Tidak ada tiket kendala</p>
                  <p className="text-[11px] text-slate-400">
                    Koneksi internet Anda berjalan normal. Jika mengalami kendala, klik tombol Lapor Kendala.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ============================================================ */}
      {/* MODAL 1: DETAIL PAKET LENGKAP (MATCHING GAMBAR 2) */}
      {/* ============================================================ */}
      {showPackageDetailModal && selectedPackageForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-5 text-xs max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Detail Paket Internet
              </span>
              <button
                onClick={() => setShowPackageDetailModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Card Content Matching Image 2 */}
            <div className="bg-pink-50/40 rounded-2xl p-4 border border-pink-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-3.5 py-1.5 bg-pink-100 text-pink-700 rounded-xl text-base font-black tracking-wide">
                  {selectedPackageForDetail.speedMbps} Mbps
                </span>
                <span className="text-xs font-extrabold text-pink-700 bg-white px-2.5 py-1 rounded-full shadow-xs">
                  {selectedPackageForDetail.serviceType === 'BUSINESS' ? 'Dedicated Bisnis' : 'Fiber Rumah'}
                </span>
              </div>
              <h3 className="font-extrabold text-slate-900 text-base leading-tight">
                {selectedPackageForDetail.name}
              </h3>
            </div>

            {/* Detail Spesifikasi List matching Image 2 */}
            <div className="space-y-3.5">
              <span className="text-xs font-bold text-slate-900 block">Detail Paket</span>

              <div className="space-y-3 text-slate-700">
                <div className="flex items-start gap-3">
                  <div className="h-7 w-7 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold block text-slate-800">Kecepatan Internet</span>
                    <span className="text-[11px] text-slate-500">
                      Unlimited tanpa FUP hingga {selectedPackageForDetail.speedMbps} Mbps (Simetris 1:1)
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="h-7 w-7 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Wifi className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold block text-slate-800">Perangkat Wi-Fi</span>
                    <span className="text-[11px] text-slate-500">
                      Termasuk Optical Network Terminal (ONT) & Wi-Fi Dual Band
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="h-7 w-7 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Wrench className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold block text-slate-800">Biaya Instalasi</span>
                    <span className="text-[11px] text-slate-500">
                      Penarikan kabel drop core &amp; konfigurasi awal teknisi sesuai tarif instalasi ISP
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="h-7 w-7 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Smartphone className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold block text-slate-800">Kapasitas Perangkat</span>
                    <span className="text-[11px] text-slate-500">
                      Optimal untuk {Math.max(5, Math.round(selectedPackageForDetail.speedMbps / 3))} devices bersamaan
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="h-7 w-7 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Home className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="font-semibold block text-slate-800">Rekomendasi Pemakaian</span>
                    <span className="text-[11px] text-slate-500">
                      {selectedPackageForDetail.description || 'Ideal untuk streaming film 4K, video call, download & game online tanpa jeda'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Additional info if connected */}
            {selectedPackageForDetail.odpCode && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] space-y-1 font-mono text-slate-600">
                <div className="font-bold text-slate-800">Info Sambungan Pelanggan:</div>
                <div>Titik ODP: {selectedPackageForDetail.odpCode} (Port {selectedPackageForDetail.portNumber})</div>
                <div>PPPoE ID: {selectedPackageForDetail.pppoeUsername || '-'}</div>
              </div>
            )}

            {/* Modal Bottom Price & Close */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 block">Tarif Bulanan:</span>
                <span className="text-base font-black text-slate-900">
                  {formatRupiah(selectedPackageForDetail.monthlyFee)}
                  <span className="text-xs font-normal text-slate-500">/bln</span>
                </span>
              </div>
              <button
                onClick={() => setShowPackageDetailModal(false)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 3: LAPOR PEMBAYARAN KASIR (UPLOAD BUKTI) */}
      {/* ============================================================ */}
      {showReportModal && selectedInvoiceForReport && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-bold text-slate-800 text-base">Lapor Pembayaran Tagihan</h3>
              <button onClick={() => setShowReportModal(false)} className="text-slate-400 font-bold cursor-pointer">✕</button>
            </div>

            {reportSuccess ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                <p className="font-bold">Laporan Pembayaran Diterima!</p>
                <p className="text-[11px]">Kasir ISP akan segera memverifikasi mutasi rekening Anda.</p>
              </div>
            ) : selectedInvoiceForReport?.allocations?.some(
              (a: any) => a?.payment?.status === 'PENDING_VERIFICATION'
            ) ? (
              <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-center space-y-2.5">
                <Clock className="h-8 w-8 text-amber-600 mx-auto" />
                <p className="font-bold">Laporan Sudah Dikirim</p>
                <p className="text-[11px] leading-relaxed">
                  Bukti transfer untuk tagihan{' '}
                  <span className="font-mono font-bold">{selectedInvoiceForReport.invoiceNumber}</span>{' '}
                  sedang dalam antrean verifikasi kasir. Mohon tunggu hasil pengecekan terlebih dahulu.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowReportModal(false);
                    setCurrentNav('history');
                    setHistorySubTab('payments');
                  }}
                  className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-bold text-xs cursor-pointer"
                >
                  Cek Status Pembayaran
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setReportError('');
                  if (!reportMethodId) {
                    setReportError('Pilih rekening tujuan transfer terlebih dahulu.');
                    return;
                  }
                  if (!reportProofUrl) {
                    setReportError('Unggah foto bukti transfer terlebih dahulu.');
                    return;
                  }
                  reportPaymentMutation.mutate({
                    invoiceId: selectedInvoiceForReport.id,
                    paymentMethodId: reportMethodId,
                    amount: Number(reportAmount),
                    proofUrl: reportProofUrl,
                    notes: reportNotes
                  });
                }}
                className="space-y-3"
              >
                {reportError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-[11px] font-medium">
                    {reportError}
                  </div>
                )}
                <div className="bg-slate-50 p-2.5 rounded-xl border font-mono">
                  <div>Invoice: <strong>{selectedInvoiceForReport.invoiceNumber}</strong></div>
                  <div>Total Tagihan: <strong>{formatRupiah(selectedInvoiceForReport.remainingAmount)}</strong></div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Rekening Tujuan Transfer</label>
                  <select
                    required
                    value={reportMethodId}
                    onChange={(e) => setReportMethodId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">-- Pilih Rekening ISP --</option>
                    {paymentMethods?.map((pm: any) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.name} ({pm.accountNumber || pm.type})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selected Payment Method Details / Hybrid QRIS Preview + Download */}
                {(() => {
                  const selectedPm = paymentMethods?.find((pm: any) => pm.id === reportMethodId);
                  if (!selectedPm) return null;
                  const isQrisMethod =
                    selectedPm.type === 'QRIS_STATIC' ||
                    selectedPm.type === 'QRIS' ||
                    Boolean(selectedPm.qrImageUrl);
                  if (isQrisMethod) {
                    return (
                      <HybridQrisPreview
                        staticQrUrl={selectedPm.qrImageUrl}
                        dynamicQrUrl={dashboardData?.activePackage?.qrisImageUrl}
                        packageName={dashboardData?.activePackage?.name}
                        methodName={selectedPm.name}
                        variant="portal-light"
                      />
                    );
                  }
                  if (selectedPm.accountNumber) {
                    return (
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0 font-mono">
                          <span className="text-[10px] text-slate-400 block uppercase">Nomor Rekening:</span>
                          <span className="text-sm font-black text-sky-800 select-all">
                            {selectedPm.accountNumber}
                          </span>
                          {selectedPm.accountHolder && (
                            <span className="text-[11px] text-slate-600 block font-sans">
                              a.n. {selectedPm.accountHolder}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => navigator.clipboard.writeText(selectedPm.accountNumber)}
                          className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 cursor-pointer flex-shrink-0"
                        >
                          Salin
                        </button>
                      </div>
                    );
                  }
                  return null;
                })()}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nominal yang Ditransfer (Rp)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={reportAmount}
                    onChange={(e) => setReportAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Unggah Foto Bukti Transfer</label>
                  <input
                    type="file"
                    accept={UPLOAD_RULES.CUSTOMER_PAYMENT_PROOF.acceptAttr}
                    required
                    onChange={handleFileUpload}
                    className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100"
                  />
                  <span className="text-[10px] text-slate-500 block mt-1">
                    {UPLOAD_RULES.CUSTOMER_PAYMENT_PROOF.hintText}
                  </span>
                  {uploadingFile && <span className="text-[10px] text-sky-600 block mt-1">Mengunggah bukti...</span>}
                  {reportProofUrl && (
                    <span className="text-[10px] text-emerald-600 block mt-1 font-semibold">
                      ✓ Bukti berhasil diunggah
                    </span>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Catatan Tambahan</label>
                  <input
                    type="text"
                    placeholder="misal: Transfer via BCA Mobile..."
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setShowReportModal(false)} className="px-3 py-2 bg-slate-100 rounded-xl font-semibold cursor-pointer">Batal</button>
                  <button
                    type="submit"
                    disabled={reportPaymentMutation.isPending || uploadingFile || !reportProofUrl}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow disabled:opacity-50 cursor-pointer"
                  >
                    {reportPaymentMutation.isPending ? 'Mengirim...' : 'Kirim Laporan'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}


      {/* ============================================================ */}
      {/* BOTTOM APP NAVIGATION BAR (Beranda, Paket, Inbox, Riwayat, Akun) */}
      {/* ============================================================ */}
      <nav className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200/90 z-30 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] py-2">
        <div className="max-w-[390px] mx-auto grid grid-cols-5 text-center px-1">
          {/* 1. Beranda */}
          <button
            type="button"
            onClick={() => setCurrentNav('home')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-all py-1 px-1.5 rounded-xl active:scale-95 ${currentNav === 'home'
              ? 'text-[#0c3755] font-black'
              : 'text-slate-400 hover:text-slate-600 font-medium'
              }`}
          >
            <Home className="h-5 w-5" />
            <span className="text-[10px]">Beranda</span>
          </button>

          {/* 2. Paket */}
          <button
            type="button"
            onClick={() => setCurrentNav('packages')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-all py-1 px-1.5 rounded-xl active:scale-95 ${currentNav === 'packages'
              ? 'text-[#0c3755] font-black'
              : 'text-slate-400 hover:text-slate-600 font-medium'
              }`}
          >
            <Package className="h-5 w-5" />
            <span className="text-[10px]">Paket</span>
          </button>

          {/* 3. Inbox */}
          <button
            type="button"
            onClick={() => {
              setCurrentNav('inbox');
              refetchInbox();
            }}
            className={`relative flex flex-col items-center gap-1 cursor-pointer transition-all py-1 px-1.5 rounded-xl active:scale-95 ${currentNav === 'inbox'
              ? 'text-[#0c3755] font-black'
              : 'text-slate-400 hover:text-slate-600 font-medium'
              }`}
          >
            <div className="relative">
              <Inbox className="h-5 w-5" />
              {inboxUnreadCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FC4C13] text-white text-[9px] font-extrabold flex items-center justify-center ring-2 ring-white">
                  {inboxUnreadCount > 9 ? '9+' : inboxUnreadCount}
                </span>
              )}
            </div>
            <span className="text-[10px]">Inbox</span>
          </button>

          {/* 4. Riwayat */}
          <button
            type="button"
            onClick={() => setCurrentNav('history')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-all py-1 px-1.5 rounded-xl active:scale-95 ${currentNav === 'history'
              ? 'text-[#0c3755] font-black'
              : 'text-slate-400 hover:text-slate-600 font-medium'
              }`}
          >
            <Clock className="h-5 w-5" />
            <span className="text-[10px]">Riwayat</span>
          </button>

          {/* 5. Akun */}
          <button
            type="button"
            onClick={() => openAccountSubView('menu')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-all py-1 px-1.5 rounded-xl active:scale-95 ${currentNav === 'account'
              ? 'text-[#0c3755] font-black'
              : 'text-slate-400 hover:text-slate-600 font-medium'
              }`}
          >
            <User className="h-5 w-5" />
            <span className="text-[10px]">Akun</span>
          </button>
        </div>
      </nav>

      {/* Modal Cetak Invoice Pelanggan */}
      {selectedInvoiceForPrint && (
        <InvoicePrintModal
          invoice={selectedInvoiceForPrint}
          onClose={() => setSelectedInvoiceForPrint(null)}
        />
      )}

      {/* Modal Cetak Kuitansi Pembayaran */}
      {selectedPaymentForPrint && (
        <ReceiptPrintModal
          payment={selectedPaymentForPrint}
          onClose={() => setSelectedPaymentForPrint(null)}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL: DETAIL TIKET BANTUAN PELANGGAN */}
      {/* ============================================================ */}
      {selectedCustomerTicketId && customerActiveTicket &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 text-xs max-h-[92vh] flex flex-col my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono font-bold text-sm text-sky-700">
                    {customerActiveTicket.ticketNumber}
                  </span>
                  <span className="text-[11px] text-slate-400 block mt-0.5">
                    Dibuat: {new Date(customerActiveTicket.createdAt).toLocaleString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit'
                    })} WIB
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerTicketId(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                {/* Status Badge & Stepper */}
                <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500 uppercase">Status Penanganan:</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-800">
                      {customerActiveTicket.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1 text-[10px] font-bold text-center">
                    <div className={`p-1.5 rounded-lg border ${customerActiveTicket.status === TicketStatus.OPEN ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-400 border-slate-200'}`}>
                      1. Open
                    </div>
                    <div className={`p-1.5 rounded-lg border ${customerActiveTicket.status === TicketStatus.IN_PROGRESS ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-400 border-slate-200'}`}>
                      2. Diproses
                    </div>
                    <div className={`p-1.5 rounded-lg border ${customerActiveTicket.status === TicketStatus.WAITING_RESPONSE ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-400 border-slate-200'}`}>
                      3. Menunggu
                    </div>
                    <div className={`p-1.5 rounded-lg border ${customerActiveTicket.status === TicketStatus.RESOLVED ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-400 border-slate-200'}`}>
                      4. Selesai
                    </div>
                  </div>

                  {customerActiveTicket.assignedToName && (
                    <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200 flex items-center justify-between">
                      <span>Teknisi Bertugas:</span>
                      <strong className="text-slate-800">{customerActiveTicket.assignedToName}</strong>
                    </div>
                  )}
                </div>

                {/* Problem Title & Description */}
                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-1.5">
                  <h3 className="font-bold text-sm text-slate-900 leading-snug">
                    {customerActiveTicket.title}
                  </h3>
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                    {customerActiveTicket.description}
                  </p>
                  {customerActiveTicket.attachmentUrl && (
                    <div className="pt-2 mt-2 border-t border-slate-200">
                      <a
                        href={customerActiveTicket.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-sky-600 font-semibold hover:underline inline-flex items-center gap-1"
                      >
                        <span>Lihat Foto Lampiran Masalah</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Confirm Resolved Action for Customer */}
                {customerActiveTicket.status !== TicketStatus.RESOLVED && (
                  <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-200 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      <span>Internet Sudah Kembali Normal?</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 leading-relaxed">
                      Jika teknisi telah selesai memperbaiki dan koneksi internet Anda sudah lancar, Anda dapat mengonfirmasi tiket ini selesai.
                    </p>
                    <button
                      type="button"
                      disabled={confirmTicketResolvedMutation.isPending}
                      onClick={() =>
                        setConfirmResolveTicket({
                          id: customerActiveTicket.id,
                          title: customerActiveTicket.title
                        })
                      }
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer transition-all flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {confirmTicketResolvedMutation.isPending
                          ? 'Memproses...'
                          : 'Konfirmasi Masalah Selesai (Resolved)'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Discussion Thread */}
                <div className="space-y-2.5">
                  <span className="text-xs font-bold text-slate-700 block uppercase tracking-wider">
                    Pesan & Diskusi ({customerActiveTicket.messages?.length || 0})
                  </span>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {customerActiveTicket.messages && customerActiveTicket.messages.length > 0 ? (
                      customerActiveTicket.messages.map((m: any) => {
                        const isCustomer = m.senderType === 'CUSTOMER';
                        return (
                          <div
                            key={m.id}
                            className={`p-3 rounded-2xl border text-xs space-y-1 ${isCustomer
                              ? 'bg-sky-50 border-sky-200 ml-6 text-sky-950'
                              : 'bg-slate-100 border-slate-200 mr-6 text-slate-800'
                              }`}
                          >
                            <div className="flex justify-between items-center text-[10px]">
                              <strong className={isCustomer ? 'text-sky-700' : 'text-amber-700'}>
                                {m.senderName} {isCustomer ? '(Anda)' : '(Teknisi)'}
                              </strong>
                              <span className="text-slate-400">
                                {new Date(m.createdAt).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                            </div>
                            <p className="whitespace-pre-line leading-relaxed">{m.message}</p>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-center py-3 text-slate-400 text-xs italic">
                        Belum ada pesan balasan.
                      </div>
                    )}
                  </div>

                  {/* Reply Form */}
                  <div className="pt-2 flex gap-2">
                    <input
                      type="text"
                      value={customerReplyText}
                      onChange={(e) => setCustomerReplyText(e.target.value)}
                      placeholder="Tulis pesan atau jawaban untuk teknisi..."
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      disabled={!customerReplyText.trim() || sendCustomerTicketReplyMutation.isPending}
                      onClick={() => {
                        if (customerReplyText.trim()) {
                          sendCustomerTicketReplyMutation.mutate({
                            id: customerActiveTicket.id,
                            message: customerReplyText.trim()
                          });
                        }
                      }}
                      className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
                    >
                      Kirim
                    </button>
                  </div>
                </div>

                {/* Collapsible Status History Timeline (Hidden by default, click to expand) */}
                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowTicketHistoryTimeline(!showTicketHistoryTimeline)}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-sky-600" />
                      <span className="text-xs font-bold text-slate-700">
                        Riwayat Lengkap Status Tiket
                      </span>
                      {customerActiveTicket.history && customerActiveTicket.history.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-sky-100 text-sky-700">
                          {customerActiveTicket.history.length}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-sky-600">
                      <span>{showTicketHistoryTimeline ? 'Sembunyikan' : 'Lihat Detail'}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${showTicketHistoryTimeline ? 'rotate-180' : ''
                          }`}
                      />
                    </div>
                  </button>

                  {showTicketHistoryTimeline && (
                    <div className="mt-3 space-y-2 relative pl-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 animate-in fade-in duration-200">
                      {customerActiveTicket.history && customerActiveTicket.history.length > 0 ? (
                        customerActiveTicket.history.map((h: any, i: number) => (
                          <div key={h.id || i} className="relative">
                            <div className="absolute -left-4 top-1 h-2.5 w-2.5 rounded-full bg-sky-600 border border-white" />
                            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-[11px] space-y-1">
                              <div className="flex items-center justify-between font-mono">
                                <span className="font-bold text-slate-800">
                                  {h.previousStatus} ➔ {h.newStatus}
                                </span>
                                <span className="text-emerald-700 font-semibold">
                                  {new Date(h.changedAt).toLocaleString('id-ID', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit'
                                  })} WIB
                                </span>
                              </div>
                              <div className="text-slate-500 text-[10px]">
                                Oleh: <strong className="text-slate-700">{h.changedByName}</strong> ({h.changedByRole})
                              </div>
                              {h.notes && (
                                <p className="text-slate-700 italic bg-white p-1.5 rounded border border-slate-100">
                                  "{h.notes}"
                                </p>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-slate-400 text-xs italic">Belum ada riwayat.</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerTicketId(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer text-xs"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ============================================================ */}
      {/* MODAL: BUKA TIKET KENDALA BARU DARI PELANGGAN */}
      {/* ============================================================ */}
      {showCreateTroubleTicketModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl space-y-4 text-xs my-auto animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <LifeBuoy className="h-5 w-5 text-sky-600" />
                  <h3 className="font-bold text-sm text-slate-900">Lapor Kendala Internet</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateTroubleTicketModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {troubleError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
                  {troubleError}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createTroubleTicketMutation.mutate(troubleForm);
                }}
                className="space-y-3"
              >
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Kategori Gangguan *
                  </label>
                  <select
                    value={troubleForm.category}
                    onChange={(e) =>
                      setTroubleForm({ ...troubleForm, category: e.target.value as TicketCategory })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-sky-500"
                  >
                    <option value={TicketCategory.GANGGUAN_INTERNET}>Koneksi Putus / LOS Merah</option>
                    <option value={TicketCategory.PERANGKAT_ROUTER}>Modem / Wi-Fi Rusak</option>
                    <option value={TicketCategory.KABEL_DROPCORE_ODP}>Kabel Putus / Rusak</option>
                    <option value={TicketCategory.TAGIHAN_BILLING}>Tagihan / Pembayaran</option>
                    <option value={TicketCategory.LAINNYA}>Bantuan Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Judul Kendala *
                  </label>
                  <input
                    type="text"
                    required
                    value={troubleForm.title}
                    onChange={(e) => setTroubleForm({ ...troubleForm, title: e.target.value })}
                    placeholder="Misal: Lampu LOS modem berkedip merah"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Keterangan Lengkap *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={troubleForm.description}
                    onChange={(e) => setTroubleForm({ ...troubleForm, description: e.target.value })}
                    placeholder="Jelaskan sejak kapan terjadi, apakah sudah coba restart modem, dsb..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    URL Foto Lampiran (Opsional)
                  </label>
                  <input
                    type="text"
                    value={troubleForm.attachmentUrl}
                    onChange={(e) => setTroubleForm({ ...troubleForm, attachmentUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateTroubleTicketModal(false)}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={createTroubleTicketMutation.isPending}
                    className="px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-xl font-bold cursor-pointer transition-all"
                  >
                    {createTroubleTicketMutation.isPending ? 'Mengirim...' : 'Kirim Laporan'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* ============================================================ */}
      {/* MODAL: LIHAT SEMUA PEMBERITAHUAN & PENGUMUMAN */}
      {/* ============================================================ */}
      {showAllAnnouncementsModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 text-xs my-auto animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-sky-600" />
                  <h3 className="font-bold text-sm text-slate-900">Semua Pemberitahuan & Informasi</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllAnnouncementsModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="max-h-[60vh] overflow-y-auto space-y-3 pr-1">
                {announcementsToUse.map((announcement) => {
                  const isUrgent =
                    announcement.priority === 'URGENT' ||
                    announcement.priority === 'EMERGENCY' ||
                    announcement.category === 'EMERGENCY' ||
                    announcement.category === 'MAINTENANCE';

                  return (
                    <div
                      key={announcement.id}
                      className={`p-3.5 rounded-2xl border transition-all space-y-2 ${isUrgent
                        ? 'bg-[#fef6e9] border-[#fed7aa] text-amber-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${isUrgent ? 'bg-amber-200 text-amber-900' : 'bg-slate-200 text-slate-700'
                            }`}
                        >
                          {announcement.category || 'INFO'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(announcement.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                      </div>

                      <div>
                        <h4 className="font-bold text-xs text-slate-900">
                          {announcement.title}
                        </h4>
                        <p className="text-xs text-slate-600 mt-1 whitespace-pre-line leading-relaxed">
                          {announcement.content}
                        </p>
                      </div>

                      {announcement.id && !announcement.id.startsWith('default-') && !announcement.isRead && (
                        <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                          <span className="text-[10px] font-bold text-amber-600">• Belum dibaca</span>
                          <button
                            type="button"
                            onClick={() => markPortalAnnouncementReadMutation.mutate(announcement.id)}
                            className="text-xs font-semibold text-sky-600 hover:text-sky-700 hover:underline cursor-pointer"
                          >
                            Tandai Sudah Dibaca
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAllAnnouncementsModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer text-xs"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ============================================================ */}
      {/* MODAL: KONFIRMASI INLINE TIKET KENDALA SELESAI */}
      {/* ============================================================ */}
      {confirmResolveTicket &&
        createPortal(
          <div className="fixed inset-0 z-[10010] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl space-y-4 text-xs animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-sm text-slate-900">
                    Konfirmasi Tiket Selesai?
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Pastikan koneksi internet Anda sudah kembali normal sebelum menutup laporan
                    {confirmResolveTicket.title ? (
                      <span className="font-semibold text-slate-700">
                        {' '}
                        &ldquo;{confirmResolveTicket.title}&rdquo;
                      </span>
                    ) : (
                      ' ini'
                    )}
                    .
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={confirmTicketResolvedMutation.isPending}
                  onClick={() => setConfirmResolveTicket(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 rounded-xl font-bold cursor-pointer transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={confirmTicketResolvedMutation.isPending}
                  onClick={() =>
                    confirmTicketResolvedMutation.mutate({
                      id: confirmResolveTicket.id,
                      notes:
                        'Pelanggan telah mengonfirmasi bahwa kendala telah selesai ditangani dan internet kembali normal.'
                    })
                  }
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold cursor-pointer transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {confirmTicketResolvedMutation.isPending ? 'Memproses...' : 'Ya, Sudah Selesai'}
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ============================================================ */}
      {/* TOAST BANNER NOTIFIKASI PORTAL PELANGGAN */}
      {/* ============================================================ */}
      {portalToast &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[10050] w-[calc(100%-1.5rem)] max-w-[380px] pointer-events-auto animate-in fade-in slide-in-from-top-2 duration-200"
          >
            <div
              className={`rounded-2xl px-3.5 py-3 shadow-xl border flex items-start gap-2.5 text-xs ${portalToast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : portalToast.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
                }`}
            >
              <span className="shrink-0 mt-0.5">
                {portalToast.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : portalToast.type === 'error' ? (
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                ) : (
                  <Info className="h-4 w-4 text-sky-600" />
                )}
              </span>
              <p className="flex-1 font-semibold leading-snug">{portalToast.message}</p>
              <button
                type="button"
                onClick={() => setPortalToast(null)}
                aria-label="Tutup notifikasi"
                className="shrink-0 p-0.5 rounded-lg opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};


