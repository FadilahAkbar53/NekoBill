import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import {
  CreditCard,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Building2,
  Printer,
  Clock,
  ShieldAlert,
  FileCheck,
  Eye,
  ExternalLink,
  MessageCircle,
  CheckSquare,
  Square,
  X,
  AlertCircle
} from 'lucide-react';
import { PaymentMethodType, PaymentStatus } from '@isp/shared';
import { useAuth } from '../../contexts/AuthContext';
import { ReceiptPrintModal } from '../../components/documents/ReceiptPrintModal';

export const PaymentsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { staffUser } = useAuth();
  const isOwner =
    staffUser?.role === 'OWNER' ||
    (staffUser?.role === 'SUPER_ADMIN' && Boolean(staffUser?.isImpersonated));
  const isTechnician = staffUser?.role === 'STAFF' && staffUser?.subRole === 'TECHNICIAN';
  const canVerify = isOwner || (staffUser?.role === 'STAFF' && staffUser?.subRole === 'BILLING_ADMIN');

  // Active Main Section: 'verification' (Antrean Laporan) vs 'logs' (Riwayat Lengkap)
  const [activeSection, setActiveSection] = useState<'verification' | 'logs'>(
    isTechnician ? 'logs' : 'verification'
  );
  const [logsPage, setLogsPage] = useState(1);
  const [logsStatusFilter, setLogsStatusFilter] = useState<string>('');
  const [logsSearch, setLogsSearch] = useState<string>('');
  const [logsMethodFilter, setLogsMethodFilter] = useState<string>('');
  const [logsStartDate, setLogsStartDate] = useState<string>('');
  const [logsEndDate, setLogsEndDate] = useState<string>('');
  const [techDepositMessage, setTechDepositMessage] = useState<string>('');

  // Modals state
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [showVoidModal, setShowVoidModal] = useState(false);
  const [selectedPaymentForVoid, setSelectedPaymentForVoid] = useState<any | null>(null);
  const [selectedPaymentForPrint, setSelectedPaymentForPrint] = useState<any | null>(null);
  const [voidReason, setVoidReason] = useState('');

  // Verification & Rejection Modals state
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [selectedPaymentForConfirm, setSelectedPaymentForConfirm] = useState<any | null>(null);
  const [bankCheckConfirmed, setBankCheckConfirmed] = useState(false);
  const [confirmNotes, setConfirmNotes] = useState('');

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedPaymentForReject, setSelectedPaymentForReject] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState('Dana tidak ditemukan pada mutasi rekening bank ISP');

  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string>('');
  const [voidError, setVoidError] = useState<string>('');

  // Manual payment record form state (Kasir Loket — supports multi-invoice selection)
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string>('');
  const [paymentMethodType, setPaymentMethodType] = useState<PaymentMethodType>(PaymentMethodType.CASH);
  const [paymentMethodName, setPaymentMethodName] = useState('Tunai Kasir');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [modalCustomerSearch, setModalCustomerSearch] = useState('');
  const [modalRegionFilter, setModalRegionFilter] = useState('ALL');

  // Queries
  // 1. Pending Payments (Khusus yang Menunggu Verifikasi Bukti Transfer / Setoran Teknisi)
  const { data: pendingData, isLoading: isLoadingPending } = useQuery({
    queryKey: ['pending-payments'],
    queryFn: async () =>
      (
        await api.get('/payments/logs', {
          params: { status: PaymentStatus.PENDING_VERIFICATION, limit: 100 }
        })
      ).data,
    enabled: canVerify
  });

  // 2. All Payment Logs (Riwayat Keseluruhan / Setoran Pribadi Teknisi)
  const { data: logsData, isLoading: isLoadingLogs } = useQuery({
    queryKey: ['payment-logs', logsPage, logsStatusFilter, logsSearch, logsMethodFilter, logsStartDate, logsEndDate],
    queryFn: async () =>
      (
        await api.get('/payments/logs', {
          params: {
            page: logsPage,
            limit: 20,
            status: logsStatusFilter || undefined,
            search: logsSearch.trim() || undefined,
            methodType: logsMethodFilter || undefined,
            startDate: logsStartDate || undefined,
            endDate: logsEndDate || undefined
          }
        })
      ).data
  });

  const { data: customers } = useQuery({
    queryKey: ['customers-list-for-payment'],
    queryFn: async () => (await api.get('/customers', { params: { limit: 2000 } })).data.data
  });

  const { data: networkRegions } = useQuery({
    queryKey: ['network-regions'],
    queryFn: async () => (await api.get('/network/regions')).data.data
  });

  const getCustomerRegion = (c: any): { id: string | null; name: string } => {
    const svcWithRegion = (c?.services || []).find((s: any) => s?.odpPort?.odp?.odc?.region);
    const region = svcWithRegion?.odpPort?.odp?.odc?.region;
    if (region?.id) return { id: region.id, name: region.name };
    const fallback = c?.village || c?.district || '';
    return { id: null, name: fallback ? `${fallback} (Tanpa ODP)` : 'Belum Dipetakan' };
  };

  const selectedCustomerObj = React.useMemo(
    () => (customers || []).find((c: any) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const filteredModalCustomers = React.useMemo(() => {
    const q = modalCustomerSearch.trim().toLowerCase();
    return (customers || [])
      .filter((c: any) => {
        const reg = getCustomerRegion(c);
        if (modalRegionFilter === 'UNMAPPED') {
          if (reg.id !== null) return false;
        } else if (modalRegionFilter !== 'ALL') {
          if (reg.id !== modalRegionFilter) return false;
        }
        if (q) {
          const matchName = String(c.fullName || '').toLowerCase().includes(q);
          const matchNum = String(c.customerNumber || '').toLowerCase().includes(q);
          if (!matchName && !matchNum) return false;
        }
        return true;
      })
      .sort((a: any, b: any) =>
        String(a.fullName || '').localeCompare(String(b.fullName || ''), 'id')
      );
  }, [customers, modalCustomerSearch, modalRegionFilter]);

  const { data: paymentMethods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: async () => (await api.get('/payments/methods')).data.data,
    enabled: canVerify
  });

  // Query ALL unpaid invoices (ISSUED, PARTIALLY_PAID, OVERDUE) for selected customer
  const { data: unpaidInvoices } = useQuery({
    queryKey: ['unpaid-invoices', selectedCustomerId],
    queryFn: async () => {
      if (!selectedCustomerId) return [];
      const res = await api.get('/billing', {
        params: { customerId: selectedCustomerId, status: 'UNPAID_ALL', limit: 100 }
      });
      return res.data.data;
    },
    enabled: Boolean(selectedCustomerId)
  });

  const pendingPayments = pendingData?.data || [];
  const pendingCount = pendingPayments.length;

  const pendingInvoiceCounts = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of pendingPayments) {
      const invId = p.allocations?.[0]?.invoice?.id;
      if (invId) {
        map[invId] = (map[invId] || 0) + 1;
      }
    }
    return map;
  }, [pendingPayments]);

  // Mutations
  const invalidateFinancialCaches = () => {
    queryClient.invalidateQueries({ queryKey: ['pending-payments'] });
    queryClient.invalidateQueries({ queryKey: ['payment-logs'] });
    queryClient.invalidateQueries({ queryKey: ['invoices'] });
    queryClient.invalidateQueries({ queryKey: ['unpaid-invoices'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    queryClient.invalidateQueries({ queryKey: ['reports-regional-billing'] });
    queryClient.invalidateQueries({ queryKey: ['reports-financial'] });
    queryClient.invalidateQueries({ queryKey: ['reports-aging-ar'] });
    queryClient.invalidateQueries({ queryKey: ['reports-cashier-recap'] });
    queryClient.invalidateQueries({ queryKey: ['app-notifications'] });
  };

  const activePaymentMethods = React.useMemo(
    () => (paymentMethods || []).filter((pm: any) => pm.isActive),
    [paymentMethods]
  );

  const recordPaymentMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post('/payments/record', payload)).data,
    onSuccess: (res: any) => {
      invalidateFinancialCaches();
      setShowRecordModal(false);
      setSelectedCustomerId('');
      setSelectedInvoiceIds([]);
      setPaymentAmount(0);
      setPaymentNotes('');
      setModalCustomerSearch('');
      setModalRegionFilter('ALL');
      const data = res?.data;
      if (isTechnician) {
        setTechDepositMessage(
          res?.message ||
            'Titipan tunai berhasil dicatat dan menunggu verifikasi setoran oleh Owner/Kasir.'
        );
        setTimeout(() => setTechDepositMessage(''), 6000);
      } else if (data) {
        setSelectedPaymentForPrint(data);
      }
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Gagal mencatat pembayaran');
    }
  });

  const verifyMutation = useMutation({
    mutationFn: async ({
      id,
      action,
      rejectionReason,
      notes
    }: {
      id: string;
      action: 'CONFIRM' | 'REJECT';
      rejectionReason?: string;
      notes?: string;
    }) => api.post(`/payments/${id}/verify`, { action, rejectionReason, notes }),
    onSuccess: (res, vars) => {
      setVerifyError('');
      invalidateFinancialCaches();
      setShowConfirmModal(false);
      setShowRejectModal(false);
      setSelectedPaymentForConfirm(null);
      setSelectedPaymentForReject(null);
      setBankCheckConfirmed(false);
      setConfirmNotes('');
      setRejectionReason('Dana tidak ditemukan pada mutasi rekening bank ISP');

      if (vars.action === 'CONFIRM' && res?.data?.data) {
        setSelectedPaymentForPrint(res.data.data);
      }
    },
    onError: (err: any) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Gagal memproses verifikasi pembayaran';
      setVerifyError(msg);
      invalidateFinancialCaches();
    }
  });

  const voidPaymentMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/payments/${id}/void`, { reason }),
    onSuccess: () => {
      setVerifyError('');
      setVoidError('');
      invalidateFinancialCaches();
      setShowVoidModal(false);
      setSelectedPaymentForVoid(null);
      setVoidReason('');
    },
    onError: (err: any) => {
      setVoidError(err.response?.data?.message || err.message || 'Gagal melakukan void pembayaran');
    }
  });

  const normalizeWaPhone = (raw?: string) => {
    const digits = (raw || '').replace(/[^0-9]/g, '');
    return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  const rejectionTemplates = [
    'Dana tidak ditemukan pada mutasi rekening bank ISP',
    'Nominal transfer tidak sesuai dengan jumlah tagihan',
    'Bukti transfer buram / tidak terbaca / terindikasi hasil editan',
    'Transfer dilakukan ke rekening yang salah (bukan rekening resmi ISP)'
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#FC4C13]">
            {isTechnician ? 'Kolektor Lapangan' : 'Kasir & Transaksi'}
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-0.5">
            {isTechnician ? 'Setoran Tunai Teknisi' : 'Kasir & Verifikasi Pembayaran'}
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            {isTechnician
              ? 'Catat uang tunai yang dititipkan pelanggan. Tagihan akan lunas setelah uang fisik disetor & dikonfirmasi Owner/Kasir.'
              : 'Pemeriksaan bukti bayar pelanggan, setoran tunai teknisi, pencatatan kasir loket, dan kuitansi resmi sah.'}
          </p>
        </div>

        <button
          onClick={() => {
            if (isTechnician) {
              setPaymentMethodType(PaymentMethodType.CASH);
              setPaymentMethodName('Titipan Tunai (Teknisi)');
              setSelectedPaymentMethodId('');
            } else if (activePaymentMethods.length > 0 && !selectedPaymentMethodId) {
              const first = activePaymentMethods[0];
              setSelectedPaymentMethodId(first.id);
              setPaymentMethodType(first.type);
              setPaymentMethodName(first.name);
            }
            setShowRecordModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{isTechnician ? 'Catat Titipan Tunai' : 'Catat Pembayaran Kasir'}</span>
        </button>
      </div>

      {techDepositMessage && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          <span className="font-semibold">{techDepositMessage}</span>
        </div>
      )}

      {/* Underline Section Tabs */}
      <div className="flex items-center gap-6 border-b border-neutral-200 dark:border-neutral-800 text-[13px] font-medium">
        {canVerify && (
          <button
            onClick={() => setActiveSection('verification')}
            className={`flex items-center gap-2 pb-3 border-b-2 transition-colors cursor-pointer ${
              activeSection === 'verification'
                ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
                : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
            }`}
          >
            <span>Menunggu Verifikasi Bukti</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-amber-500/100 text-white tabular-nums">
                {pendingCount}
              </span>
            )}
          </button>
        )}

        <button
          onClick={() => setActiveSection('logs')}
          className={`flex items-center gap-2 pb-3 border-b-2 transition-colors cursor-pointer ${
            activeSection === 'logs'
              ? 'border-[#FC4C13] text-neutral-950 dark:text-white font-semibold'
              : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
          }`}
        >
          <span>{isTechnician ? 'Riwayat Setoran Saya' : 'Riwayat & Log Transaksi Lengkap'}</span>
        </button>
      </div>

      {/* =========================================================
          SECTION 1: MENUNGGU VERIFIKASI BUKTI TRANSFER (ANTI-FRAUD)
          ========================================================= */}
      {canVerify && activeSection === 'verification' && (
        <div className="space-y-4">
          {/* Security & SOP Banner */}
          <div className="p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
            <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold text-amber-900 dark:text-amber-200 text-sm block">
                SOP Verifikasi Kasir (Anti Bukti Transfer Palsu / Editan)
              </span>
              <p className="leading-relaxed text-[11px] text-amber-800 dark:text-amber-300">
                Jangan pernah mengonfirmasi tagihan hanya berdasarkan foto struk transfer. <strong>Wajib periksa mutasi rekening bank / QRIS ISP terlebih dahulu</strong>. Jika dana riil tidak ditemukan atau bukti mencurigakan, segera tekan tombol <strong>Tolak</strong> agar tagihan tetap belum lunas.
              </p>
            </div>
          </div>

          {/* Pending Verifications Table / Cards */}
          <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
            <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex justify-between items-center bg-white dark:bg-[#1D1D1D]">
              <div>
                <h3 className="font-semibold text-neutral-950 dark:text-white text-sm">
                  Daftar Laporan Pembayaran Masuk ({pendingCount})
                </h3>
                <span className="text-xs text-neutral-600 dark:text-neutral-400">
                  Laporan dari portal pelanggan yang menunggu verifikasi mutasi rekening
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              {isLoadingPending ? (
                <div className="p-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">Memuat antrean verifikasi...</div>
              ) : pendingPayments.length > 0 ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-[#242424] text-neutral-600 dark:text-neutral-400 font-medium text-xs border-b border-neutral-200 dark:border-neutral-800">
                    <tr>
                      <th className="py-3 px-4">No. Ref</th>
                      <th className="py-3 px-4">Pelanggan</th>
                      <th className="py-3 px-4">Tagihan & Rekening</th>
                      <th className="py-3 px-4 text-right">Nominal Klaim</th>
                      <th className="py-3 px-4 text-center">Bukti Transfer</th>
                      <th className="py-3 px-4">Waktu Lapor</th>
                      <th className="py-3 px-4 text-right">Aksi Kasir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {pendingPayments.map((pay: any) => {
                      const alloc = pay.allocations?.[0];
                      const invoice = alloc?.invoice;
                      const isInvoiceAlreadyPaid =
                        invoice?.status === 'PAID' || (invoice && invoice.remainingAmount <= 0);
                      const duplicatePendingCount = invoice?.id ? pendingInvoiceCounts[invoice.id] || 0 : 0;

                      return (
                        <tr key={pay.id} className="hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition-colors">
                          <td className="py-4 px-4 font-mono font-semibold text-neutral-950 dark:text-white">{pay.receiptNumber}</td>

                          <td className="py-4 px-4">
                            <div className="font-bold text-neutral-950 dark:text-white text-sm">
                              {pay.customer?.fullName || pay.customerNameSnap || 'Pelanggan Dihapus'}
                              {!pay.customer && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-neutral-200 dark:bg-[#303030] text-neutral-600 dark:text-neutral-300">
                                  Arsip
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono mt-0.5">
                              ID: {pay.customer?.customerNumber || pay.customerNumberSnap || '-'}
                            </div>
                            {pay.customer?.phone && (
                              <a
                                href={`https://wa.me/${normalizeWaPhone(pay.customer.phone)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 hover:text-emerald-300 mt-1 font-semibold"
                              >
                                <MessageCircle className="h-3 w-3" />
                                <span>{pay.customer.phone}</span>
                              </a>
                            )}
                          </td>

                          <td className="py-4 px-4 space-y-1">
                            {invoice ? (
                              <div>
                                <span className="font-semibold text-neutral-950 dark:text-neutral-100">{invoice.invoiceNumber}</span>
                                <div className="text-[11px] text-neutral-600 dark:text-neutral-400 font-mono">
                                  Periode: {invoice.billingPeriod} • Tagihan: {formatRupiah(invoice.totalAmount)}
                                </div>
                              </div>
                            ) : (
                              <span className="text-neutral-600 dark:text-neutral-400 italic">Tagihan Layanan</span>
                            )}
                            <div className="text-[11px] text-sky-800 dark:text-sky-300 font-medium">
                              Tujuan: <strong>{pay.methodName}</strong> ({pay.accountNumber || '-'})
                            </div>
                            {isInvoiceAlreadyPaid ? (
                              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-[10px] font-bold">
                                <AlertTriangle className="h-3 w-3" />
                                <span>Tagihan Sudah Lunas (Laporan Duplikat)</span>
                              </div>
                            ) : duplicatePendingCount > 1 ? (
                              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 text-[10px] font-bold">
                                <AlertTriangle className="h-3 w-3" />
                                <span>Ada {duplicatePendingCount} laporan pending untuk invoice ini</span>
                              </div>
                            ) : null}
                          </td>

                          <td className="py-4 px-4 text-right">
                            <div className="font-mono font-black text-emerald-800 dark:text-emerald-300 text-sm">
                              {formatRupiah(pay.amount)}
                            </div>
                            {pay.notes && (
                              <div className="text-[10px] text-neutral-600 dark:text-neutral-400 italic mt-0.5 truncate max-w-[150px]">
                                "{pay.notes}"
                              </div>
                            )}
                          </td>

                          <td className="py-4 px-4 text-center">
                            {pay.proofUrl ? (
                              <button
                                onClick={() => setPreviewProofUrl(pay.proofUrl)}
                                className="inline-flex flex-col items-center gap-1 p-1 hover:bg-neutral-100 dark:hover:bg-[#262626] rounded-lg group cursor-pointer"
                                title="Klik untuk memperbesar bukti transfer"
                              >
                                <div className="h-12 w-12 rounded-lg border border-neutral-200 dark:border-neutral-700 overflow-hidden bg-white dark:bg-[#1D1D1D] shadow-xs group-hover:border-[#FC4C13] transition-all">
                                  <img
                                    src={pay.proofUrl}
                                    alt="Bukti Transfer"
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                                <span className="text-[10px] text-[#FC4C13] group-hover:underline font-semibold flex items-center gap-0.5">
                                  <Eye className="h-3 w-3" />
                                  <span>Lihat Bukti</span>
                                </span>
                              </button>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400 italic text-[11px]">Tidak ada file</span>
                            )}
                          </td>

                          <td className="py-4 px-4 text-neutral-800 dark:text-neutral-300">
                            <div>{new Date(pay.paidAt).toLocaleDateString('id-ID')}</div>
                            <div className="text-[10px] text-neutral-600 dark:text-neutral-400 font-mono">
                              {new Date(pay.paidAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </td>

                          <td className="py-4 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Tombol Konfirmasi Sah */}
                              <button
                                disabled={isInvoiceAlreadyPaid}
                                onClick={() => {
                                  setVerifyError('');
                                  setSelectedPaymentForConfirm(pay);
                                  setBankCheckConfirmed(false);
                                  setConfirmNotes('');
                                  setShowConfirmModal(true);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500/100 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg font-bold shadow-xs transition-all cursor-pointer text-xs"
                                title={
                                  isInvoiceAlreadyPaid
                                    ? 'Tagihan sudah lunas — gunakan tombol Tolak untuk laporan duplikat ini'
                                    : 'Konfirmasi bahwa dana sudah masuk rekening'
                                }
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Konfirmasi</span>
                              </button>

                              {/* Tombol Tolak Bukti Palsu */}
                              <button
                                onClick={() => {
                                  setVerifyError('');
                                  setSelectedPaymentForReject(pay);
                                  setRejectionReason(
                                    isInvoiceAlreadyPaid
                                      ? 'Laporan pembayaran duplikat (tagihan sudah lunas terkonfirmasi)'
                                      : 'Dana tidak ditemukan pada mutasi rekening bank ISP'
                                  );
                                  setShowRejectModal(true);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 rounded-lg font-bold transition-all cursor-pointer text-xs"
                                title="Tolak bukti bayar (palsu / tidak valid / duplikat)"
                              >
                                <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                                <span>Tolak</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="p-12 text-center bg-white dark:bg-[#1D1D1D] space-y-2">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                  <h4 className="font-bold text-neutral-950 dark:text-neutral-100 text-sm">Tidak Ada Laporan Menunggu Verifikasi</h4>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 max-w-sm mx-auto">
                    Semua laporan pembayaran dari portal pelanggan telah selesai diverifikasi oleh kasir.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          SECTION 2: RIWAYAT & LOG PEMBAYARAN LENGKAP
          ========================================================= */}
      {activeSection === 'logs' && (
        <div className="bg-white dark:bg-[#1D1D1D] rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden">
          <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 space-y-3 bg-white dark:bg-[#1D1D1D]">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
              <div>
                <h3 className="font-semibold text-neutral-950 dark:text-white text-sm">
                  {isTechnician ? 'Riwayat Setoran Tunai Saya' : 'Riwayat & Log Transaksi Pembayaran'}
                </h3>
                <span className="text-xs text-neutral-600 dark:text-neutral-400">
                  {isTechnician
                    ? 'Daftar titipan tunai pelanggan yang Anda catat beserta status konfirmasi dari Owner/Kasir'
                    : 'Prinsip Keuangan: Append-Only (Tidak dapat di-delete)'}
                </span>
              </div>
              {(logsSearch || logsStatusFilter || logsMethodFilter || logsStartDate || logsEndDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setLogsSearch('');
                    setLogsStatusFilter('');
                    setLogsMethodFilter('');
                    setLogsStartDate('');
                    setLogsEndDate('');
                    setLogsPage(1);
                  }}
                  className="text-xs font-semibold text-[#FC4C13] hover:underline cursor-pointer self-start sm:self-auto"
                >
                  Reset Filter
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-neutral-500" />
                <input
                  type="text"
                  value={logsSearch}
                  onChange={(e) => {
                    setLogsSearch(e.target.value);
                    setLogsPage(1);
                  }}
                  placeholder="Cari no. kuitansi, nama pelanggan, metode..."
                  className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-950 dark:text-white"
                />
              </div>
              <select
                value={logsStatusFilter}
                onChange={(e) => {
                  setLogsStatusFilter(e.target.value);
                  setLogsPage(1);
                }}
                className="px-2.5 py-1.5 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-lg font-medium text-neutral-950 dark:text-white"
              >
                <option value="">Semua Status</option>
                <option value={PaymentStatus.CONFIRMED}>Terkonfirmasi</option>
                <option value={PaymentStatus.PENDING_VERIFICATION}>Menunggu Verifikasi</option>
                <option value={PaymentStatus.REJECTED}>Ditolak</option>
                <option value={PaymentStatus.VOID}>VOID (Dibatalkan)</option>
              </select>
              <select
                value={logsMethodFilter}
                onChange={(e) => {
                  setLogsMethodFilter(e.target.value);
                  setLogsPage(1);
                }}
                className="px-2.5 py-1.5 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-lg font-medium text-neutral-950 dark:text-white"
              >
                <option value="">Semua Metode</option>
                <option value={PaymentMethodType.CASH}>Tunai</option>
                <option value={PaymentMethodType.BANK_TRANSFER}>Transfer Bank</option>
                <option value={PaymentMethodType.QRIS_STATIC}>QRIS</option>
                <option value={PaymentMethodType.EWALLET}>E-Wallet</option>
              </select>
              <input
                type="date"
                value={logsStartDate}
                onChange={(e) => {
                  setLogsStartDate(e.target.value);
                  setLogsPage(1);
                }}
                title="Tanggal Mulai"
                className="px-2.5 py-1.5 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-950 dark:text-white"
              />
              <input
                type="date"
                value={logsEndDate}
                onChange={(e) => {
                  setLogsEndDate(e.target.value);
                  setLogsPage(1);
                }}
                title="Tanggal Akhir"
                className="px-2.5 py-1.5 bg-neutral-50 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-950 dark:text-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-neutral-50 dark:bg-[#242424] text-neutral-600 dark:text-neutral-400 font-medium text-xs border-b border-neutral-200 dark:border-neutral-800">
                <tr>
                  <th className="py-3 px-4">No. Kuitansi</th>
                  <th className="py-3 px-4">Pelanggan</th>
                  <th className="py-3 px-4">Metode Bayar</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4">Tanggal Bayar</th>
                  <th className="py-3 px-4">Status Transaksi</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {isLoadingLogs ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-neutral-600 dark:text-neutral-400 text-xs">Memuat log pembayaran...</td>
                  </tr>
                ) : logsData?.data && logsData.data.length > 0 ? (
                  logsData.data.map((pay: any) => (
                    <tr key={pay.id} className="hover:bg-neutral-50 dark:hover:bg-[#242424]/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-emerald-800 dark:text-emerald-300 text-xs">{pay.receiptNumber}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-neutral-950 dark:text-white text-sm">
                          {pay.customer?.fullName || pay.customerNameSnap || 'Pelanggan Dihapus'}
                          {!pay.customer && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-neutral-200 dark:bg-[#303030] text-neutral-600 dark:text-neutral-300">
                              Arsip
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-neutral-600 dark:text-neutral-400 font-mono mt-0.5">
                          {pay.customer?.customerNumber || pay.customerNumberSnap || '-'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-neutral-950 dark:text-white text-sm">{pay.methodName}</div>
                        <span className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">{pay.methodType}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-neutral-950 dark:text-white text-sm tabular-nums">{formatRupiah(pay.amount)}</td>
                      <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-400 text-xs tabular-nums">{new Date(pay.paidAt).toLocaleString('id-ID')}</td>
                      <td className="py-4 px-4">
                        {pay.status === 'PENDING_VERIFICATION' ? (
                          <span className="px-3 py-1 bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 rounded-full text-xs font-semibold flex items-center gap-1 w-fit">
                            <Clock className="h-3 w-3" />
                            <span>Menunggu Verifikasi</span>
                          </span>
                        ) : pay.status === 'REJECTED' ? (
                          <span className="px-3 py-1 bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 rounded-full text-xs font-semibold flex items-center gap-1 w-fit">
                            <XCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
                            <span>Ditolak Kasir</span>
                          </span>
                        ) : pay.isVoided || pay.status === 'VOID' ? (
                          <span className="px-3 py-1 bg-neutral-100 dark:bg-[#262626] text-neutral-800 dark:text-neutral-300 rounded-full text-xs font-semibold">
                            VOID (Dibatalkan)
                          </span>
                        ) : (
                          <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 rounded-full text-xs font-semibold flex items-center gap-1 w-fit">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            <span>Terkonfirmasi</span>
                          </span>
                        )}
                        {(pay.confirmedByUser?.fullName || pay.confirmedByNameSnap) && (
                          <div className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1">
                            Oleh: {pay.confirmedByUser?.fullName || pay.confirmedByNameSnap}
                            {pay.confirmedByUser?.isDeleted && ' (Arsip)'}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {pay.status === 'CONFIRMED' && (
                            <button
                              onClick={() => setSelectedPaymentForPrint(pay)}
                              className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                              title="Cetak Kuitansi Resmi / Struk Thermal"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>Kuitansi</span>
                            </button>
                          )}

                          {isOwner && pay.status === 'CONFIRMED' && !pay.isVoided && (
                            <button
                              onClick={() => {
                                setVoidError('');
                                setVoidReason('');
                                setSelectedPaymentForVoid(pay);
                                setShowVoidModal(true);
                              }}
                              className="px-2.5 py-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                            >
                              Void
                            </button>
                          )}

                          {canVerify && pay.status === 'PENDING_VERIFICATION' && (
                            <button
                              onClick={() => setActiveSection('verification')}
                              className="px-2.5 py-1.5 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              Periksa
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-neutral-600 dark:text-neutral-400">Belum ada transaksi pembayaran.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {logsData?.pagination && logsData.pagination.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-600 dark:text-neutral-400">
              <span className="tabular-nums">
                Total <strong className="text-neutral-950 dark:text-white">{logsData.pagination.total}</strong> transaksi · Hal{' '}
                <strong className="text-neutral-950 dark:text-white">{logsData.pagination.page}</strong> / {logsData.pagination.totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={logsPage <= 1}
                  onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#242424] text-neutral-800 dark:text-neutral-200 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={logsPage >= logsData.pagination.totalPages}
                  onClick={() => setLogsPage((p) => Math.min(logsData.pagination.totalPages, p + 1))}
                  className="px-3 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#242424] text-neutral-800 dark:text-neutral-200 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          MODAL 1: KONFIRMASI VERIFIKASI PEMBAYARAN (DENGAN CHECKLIST BANK)
          ========================================================= */}
      {showConfirmModal && selectedPaymentForConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-extrabold text-emerald-800 dark:text-emerald-300 text-base flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <span>Konfirmasi Validitas Pembayaran</span>
              </h3>
              <button onClick={() => setShowConfirmModal(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>

            <div className="p-3.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Pelanggan:</span>
                <span className="font-bold text-neutral-950 dark:text-white">
                  {selectedPaymentForConfirm.customer?.fullName || selectedPaymentForConfirm.customerNameSnap || 'Pelanggan Dihapus'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Nominal Laporan:</span>
                <span className="font-mono font-black text-emerald-800 dark:text-emerald-300 text-sm">
                  {formatRupiah(selectedPaymentForConfirm.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Tujuan Transfer:</span>
                <span className="font-semibold text-neutral-950 dark:text-neutral-100">{selectedPaymentForConfirm.methodName}</span>
              </div>
            </div>

            {/* Mandatory Checkbox to prevent careless clicks */}
            <div className="p-4 bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/40 rounded-xl space-y-2">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={bankCheckConfirmed}
                  onChange={(e) => setBankCheckConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-emerald-400 dark:border-emerald-500/50 text-emerald-600 dark:text-emerald-400 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 leading-relaxed">
                  Saya menyatakan telah memeriksa mutasi rekening bank / QRIS ISP, dan memastikan dana riil sebesar {formatRupiah(selectedPaymentForConfirm.amount)} benar-benar telah masuk ke rekening.
                </span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 mb-1">Catatan Tambahan Kasir (Opsional)</label>
              <input
                type="text"
                placeholder="misal: Mutasi BCA atas nama Bpk Budi terverifikasi..."
                value={confirmNotes}
                onChange={(e) => setConfirmNotes(e.target.value)}
                className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs"
              />
            </div>

            {verifyError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-medium">
                {verifyError}
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!bankCheckConfirmed || verifyMutation.isPending}
                onClick={() =>
                  verifyMutation.mutate({
                    id: selectedPaymentForConfirm.id,
                    action: 'CONFIRM',
                    notes: confirmNotes
                  })
                }
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500/100 text-white rounded-xl font-bold shadow-md shadow-emerald-600/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all"
              >
                {verifyMutation.isPending ? 'Memproses...' : 'Konfirmasi & Lunaskan Tagihan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 2: TOLAK BUKTI PEMBAYARAN PALSU / TIDAK VALID
          ========================================================= */}
      {showRejectModal && selectedPaymentForReject && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-extrabold text-rose-700 dark:text-rose-300 text-base flex items-center gap-2">
                <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                <span>Tolak Laporan Pembayaran (Bukti Tidak Sah)</span>
              </h3>
              <button onClick={() => setShowRejectModal(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>

            <div className="p-3.5 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl text-xs space-y-1.5 text-rose-900 dark:text-rose-200">
              <div className="flex justify-between">
                <span>Pelanggan:</span>
                <strong className="text-neutral-950 dark:text-white">
                  {selectedPaymentForReject.customer?.fullName || selectedPaymentForReject.customerNameSnap || 'Pelanggan Dihapus'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Nominal yang Diklaim:</span>
                <strong className="font-mono">{formatRupiah(selectedPaymentForReject.amount)}</strong>
              </div>
              <p className="text-[11px] text-rose-700 dark:text-rose-300 pt-1 border-t border-rose-200 dark:border-rose-500/30">
                Tagihan invoice pelanggan akan <strong>tetap belum lunas</strong>. Alasan penolakan akan dikirimkan dan ditampilkan pada Portal Pelanggan.
              </p>
            </div>

            {/* Quick Templates */}
            <div>
              <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 mb-1.5">Pilih Template Alasan Penolakan Cepat:</label>
              <div className="grid grid-cols-1 gap-1.5">
                {rejectionTemplates.map((tpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setRejectionReason(tpl)}
                    className={`text-left p-2 rounded-lg text-xs border transition-all cursor-pointer ${
                      rejectionReason === tpl
                        ? 'bg-rose-100 dark:bg-rose-500/15 border-rose-400 dark:border-rose-500/50 text-rose-900 dark:text-rose-200 font-bold'
                        : 'bg-neutral-50 dark:bg-[#141414] border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-[#262626]'
                    }`}
                  >
                    • {tpl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Detail Alasan Penolakan (Wajib diisi) <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Tuliskan alasan penolakan secara jelas agar pelanggan memahami..."
                className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            {verifyError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-medium">
                {verifyError}
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={verifyMutation.isPending || rejectionReason.trim().length < 3}
                onClick={() =>
                  verifyMutation.mutate({
                    id: selectedPaymentForReject.id,
                    action: 'REJECT',
                    rejectionReason
                  })
                }
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold shadow-md shadow-rose-600/20 disabled:opacity-40 cursor-pointer transition-all"
              >
                {verifyMutation.isPending ? 'Menolak...' : 'Tolak Bukti Pembayaran'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 3: PRATINJAU BUKTI TRANSFER (FULLSCREEN ZOOM)
          ========================================================= */}
      {previewProofUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-2xl w-full p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b pb-2.5 border-neutral-200 dark:border-neutral-800">
              <span className="font-bold text-neutral-950 dark:text-neutral-100 text-sm flex items-center gap-2">
                <Eye className="h-4 w-4 text-[#FC4C13]" />
                <span>Pemeriksaan Bukti Transfer Pelanggan</span>
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={previewProofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-[#FC4C13] hover:underline flex items-center gap-1 font-semibold"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka Gambar Asli</span>
                </a>
                <button
                  onClick={() => setPreviewProofUrl(null)}
                  className="p-1 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 rounded-lg font-bold"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="max-h-[75vh] overflow-auto flex justify-center bg-neutral-50 dark:bg-[#242424] rounded-xl p-2">
              <img
                src={previewProofUrl}
                alt="Bukti Transfer Pelanggan"
                className="max-h-[70vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal Catat Pembayaran Kasir (Loket Manual) */}
      {showRecordModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-neutral-950 dark:text-neutral-100 text-base">
                {isTechnician ? 'Catat Titipan Tunai Pelanggan' : 'Catat Pembayaran Kasir (Jalur Langsung)'}
              </h3>
              <button onClick={() => setShowRecordModal(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>

            {isTechnician && (
              <div className="p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl text-[11px] text-amber-900 dark:text-amber-200">
                Pembayaran yang dicatat teknisi otomatis berstatus <strong>Menunggu Verifikasi</strong>. Tagihan baru lunas setelah uang fisik diserahkan ke kantor dan dikonfirmasi oleh Owner/Kasir.
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (selectedInvoiceIds.length === 0) return;
                const chosenMethod = activePaymentMethods.find((pm: any) => pm.id === selectedPaymentMethodId);
                recordPaymentMutation.mutate({
                  customerId: selectedCustomerId,
                  invoiceIds: selectedInvoiceIds,
                  amount: Number(paymentAmount),
                  paymentMethodId: !isTechnician ? selectedPaymentMethodId || undefined : undefined,
                  methodType: isTechnician
                    ? PaymentMethodType.CASH
                    : chosenMethod?.type || paymentMethodType,
                  methodName: isTechnician
                    ? 'Titipan Tunai (Teknisi)'
                    : chosenMethod?.name || paymentMethodName,
                  accountNumber: !isTechnician ? chosenMethod?.accountNumber || undefined : undefined,
                  accountHolder: !isTechnician ? chosenMethod?.accountHolder || undefined : undefined,
                  notes: paymentNotes,
                  settlementMode: 'PARTIAL'
                });
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200">
                    Pilih Pelanggan <span className="text-rose-500">*</span>
                  </label>
                  {!selectedCustomerObj && (
                    <span className="text-[10px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                      {filteredModalCustomers.length} dari {(customers || []).length} pelanggan
                    </span>
                  )}
                </div>

                {selectedCustomerObj ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-[#FC4C13]/50">
                    <div className="min-w-0">
                      <div className="font-bold text-neutral-950 dark:text-white truncate">
                        {selectedCustomerObj.fullName}{' '}
                        <span className="font-mono font-normal text-neutral-500 dark:text-neutral-400">
                          ({selectedCustomerObj.customerNumber})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-neutral-600 dark:text-neutral-400">
                        <span>{getCustomerRegion(selectedCustomerObj).name}</span>
                        <span>•</span>
                        <span
                          className={`font-semibold ${
                            selectedCustomerObj.status === 'ACTIVE'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : selectedCustomerObj.status === 'ISOLATED'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {selectedCustomerObj.status}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomerId('');
                        setSelectedInvoiceIds([]);
                        setPaymentAmount(0);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1D1D1D] hover:border-[#FC4C13] text-[11px] font-semibold text-neutral-800 dark:text-neutral-200 cursor-pointer shrink-0"
                    >
                      Ganti
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      <div className="relative sm:col-span-3">
                        <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={modalCustomerSearch}
                          onChange={(e) => setModalCustomerSearch(e.target.value)}
                          placeholder="Cari nama atau ID pelanggan..."
                          className="w-full h-9 pl-8 pr-7 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#FC4C13]/30 focus:border-[#FC4C13]"
                        />
                        {modalCustomerSearch && (
                          <button
                            type="button"
                            onClick={() => setModalCustomerSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                            title="Hapus pencarian"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <select
                        value={modalRegionFilter}
                        onChange={(e) => setModalRegionFilter(e.target.value)}
                        className="sm:col-span-2 h-9 px-2.5 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate"
                      >
                        <option value="ALL">Semua Wilayah</option>
                        {(networkRegions || []).map((reg: any) => (
                          <option key={reg.id} value={reg.id}>
                            {reg.name}
                          </option>
                        ))}
                        <option value="UNMAPPED">Tanpa ODP</option>
                      </select>
                    </div>

                    <div className="max-h-44 overflow-y-auto border border-neutral-200 dark:border-neutral-700 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800 bg-neutral-50 dark:bg-[#141414]">
                      {filteredModalCustomers.length > 0 ? (
                        filteredModalCustomers.map((c: any) => {
                          const reg = getCustomerRegion(c);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSelectedCustomerId(c.id);
                                setSelectedInvoiceIds([]);
                                setPaymentAmount(0);
                              }}
                              className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 hover:bg-neutral-100 dark:hover:bg-[#1F1F1F] transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-950 dark:text-white truncate">
                                  {c.fullName}{' '}
                                  <span className="font-mono font-normal text-neutral-500 dark:text-neutral-400">
                                    ({c.customerNumber})
                                  </span>
                                </div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate">
                                  {reg.name}
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                  c.status === 'ACTIVE'
                                    ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : c.status === 'ISOLATED'
                                    ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                    : 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                }`}
                              >
                                {c.status}
                              </span>
                            </button>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-neutral-500 dark:text-neutral-400 text-[11px]">
                          Pelanggan tidak ditemukan untuk filter ini.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {selectedCustomerId && (
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                    Pilih Tagihan / Invoice Belum Lunas (bisa lebih dari 1)
                  </label>
                  {unpaidInvoices && unpaidInvoices.length > 0 ? (
                    <div className="max-h-40 overflow-y-auto border border-neutral-200 dark:border-neutral-700 rounded-xl divide-y divide-neutral-200 dark:divide-neutral-800 bg-neutral-50 dark:bg-[#141414]">
                      {unpaidInvoices.map((inv: any) => {
                        const checked = selectedInvoiceIds.includes(inv.id);
                        return (
                          <label
                            key={inv.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer hover:bg-neutral-100 dark:hover:bg-[#1F1F1F]"
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const nextIds = checked
                                    ? selectedInvoiceIds.filter((id) => id !== inv.id)
                                    : [...selectedInvoiceIds, inv.id];
                                  setSelectedInvoiceIds(nextIds);
                                  const sumRemaining = unpaidInvoices
                                    .filter((i: any) => nextIds.includes(i.id))
                                    .reduce((s: number, i: any) => s + Number(i.remainingAmount || 0), 0);
                                  setPaymentAmount(sumRemaining);
                                }}
                                className="rounded border-neutral-300 dark:border-neutral-600 accent-[#FC4C13]"
                              />
                              <div className="font-mono">
                                <div className="font-semibold text-neutral-950 dark:text-white">
                                  {inv.invoiceNumber}
                                </div>
                                <div className="text-[10px] text-neutral-500">
                                  {inv.billingPeriod} · {inv.status}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                              Rp {Number(inv.remainingAmount || 0).toLocaleString('id-ID')}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-neutral-500">
                      Tidak ada tagihan belum lunas untuk pelanggan ini.
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Nominal Pembayaran (Rp)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-sm font-bold text-emerald-800 dark:text-emerald-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">Metode Pembayaran</label>
                  {isTechnician ? (
                    <div className="w-full px-3 py-2 bg-neutral-100 dark:bg-[#242424] border border-neutral-200 dark:border-neutral-700 rounded-xl font-semibold text-neutral-900 dark:text-neutral-100">
                      Titipan Tunai (CASH)
                    </div>
                  ) : activePaymentMethods.length > 0 ? (
                    <select
                      required
                      value={selectedPaymentMethodId}
                      onChange={(e) => {
                        const pm = activePaymentMethods.find((m: any) => m.id === e.target.value);
                        setSelectedPaymentMethodId(e.target.value);
                        if (pm) {
                          setPaymentMethodType(pm.type);
                          setPaymentMethodName(pm.name);
                        }
                      }}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                    >
                      <option value="">-- Pilih Metode Resmi ISP --</option>
                      {activePaymentMethods.map((pm: any) => (
                        <option key={pm.id} value={pm.id}>
                          {pm.name} ({pm.type}{pm.accountNumber ? ` · ${pm.accountNumber}` : ''})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={paymentMethodType}
                      onChange={(e) => {
                        const type = e.target.value as PaymentMethodType;
                        setPaymentMethodType(type);
                        setPaymentMethodName(type === 'CASH' ? 'Tunai Kasir' : type);
                      }}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                    >
                      <option value={PaymentMethodType.CASH}>Tunai Kasir</option>
                      <option value={PaymentMethodType.BANK_TRANSFER}>Transfer Bank</option>
                      <option value={PaymentMethodType.QRIS_STATIC}>QRIS</option>
                      <option value={PaymentMethodType.EWALLET}>E-Wallet</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                  Catatan Transaksi
                  {!isTechnician &&
                    selectedInvoiceIds.length > 0 &&
                    Number(paymentAmount) > 0 &&
                    Number(paymentAmount) <
                      (unpaidInvoices || [])
                        .filter((i: any) => selectedInvoiceIds.includes(i.id))
                        .reduce((s: number, i: any) => s + Number(i.remainingAmount || 0), 0) && (
                      <span className="font-normal text-amber-700 dark:text-amber-300 ml-1">
                        (wajib min. 5 karakter bila pilih Bayar Khusus & Lunas)
                      </span>
                    )}
                </label>
                <input
                  type="text"
                  placeholder="misal: Diterima lunas di loket kantor / kesepakatan diskon..."
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              {(() => {
                const totalRemainingSelected = (unpaidInvoices || [])
                  .filter((i: any) => selectedInvoiceIds.includes(i.id))
                  .reduce((s: number, i: any) => s + Number(i.remainingAmount || 0), 0);
                const amt = Number(paymentAmount) || 0;
                const isUnderpaid =
                  !isTechnician &&
                  selectedInvoiceIds.length > 0 &&
                  amt > 0 &&
                  amt < totalRemainingSelected;
                const shortfall = Math.max(0, totalRemainingSelected - amt);

                const handleDiscountFull = () => {
                  if (selectedInvoiceIds.length === 0) return;
                  if (paymentNotes.trim().length < 5) {
                    alert('Isi Catatan Transaksi minimal 5 karakter sebagai alasan potongan / pelunasan khusus.');
                    return;
                  }
                  const ok = window.confirm(
                    `Konfirmasi BAYAR KHUSUS & LUNAS?\n\n• Uang diterima (masuk laporan): Rp ${amt.toLocaleString('id-ID')}\n• Sisa tagihan dihapuskan sebagai diskon: Rp ${shortfall.toLocaleString('id-ID')}\n• Status tagihan langsung: LUNAS\n• Alasan: ${paymentNotes.trim()}\n\nLanjutkan?`
                  );
                  if (!ok) return;
                  const chosenMethod = activePaymentMethods.find((pm: any) => pm.id === selectedPaymentMethodId);
                  recordPaymentMutation.mutate({
                    customerId: selectedCustomerId,
                    invoiceIds: selectedInvoiceIds,
                    amount: amt,
                    paymentMethodId: selectedPaymentMethodId || undefined,
                    methodType: chosenMethod?.type || paymentMethodType,
                    methodName: chosenMethod?.name || paymentMethodName,
                    accountNumber: chosenMethod?.accountNumber || undefined,
                    accountHolder: chosenMethod?.accountHolder || undefined,
                    notes: paymentNotes.trim(),
                    settlementMode: 'DISCOUNT_FULL'
                  });
                };

                return (
                  <>
                    {isUnderpaid && (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 text-[11px] space-y-1">
                        <div className="font-bold">
                          Nominal kurang Rp {shortfall.toLocaleString('id-ID')} dari sisa tagihan Rp{' '}
                          {totalRemainingSelected.toLocaleString('id-ID')}.
                        </div>
                        <div>
                          • <strong>Bayar Sebagian</strong>: sisa Rp {shortfall.toLocaleString('id-ID')} tetap menjadi tunggakan (status <em>Sebagian</em>).
                        </div>
                        <div>
                          • <strong>Bayar Khusus & Lunas</strong>: sisa Rp {shortfall.toLocaleString('id-ID')} dicatat sebagai potongan/diskon dan tagihan langsung <strong>Lunas</strong>.
                        </div>
                      </div>
                    )}

                    <div className="pt-2 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRecordModal(false)}
                        className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 border border-neutral-200 dark:border-neutral-300 font-semibold rounded-xl cursor-pointer transition-colors"
                      >
                        Batal
                      </button>

                      {isUnderpaid ? (
                        <>
                          <button
                            type="submit"
                            disabled={recordPaymentMutation.isPending || selectedInvoiceIds.length === 0}
                            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-semibold shadow-sm disabled:opacity-50 cursor-pointer transition-colors"
                          >
                            {recordPaymentMutation.isPending ? 'Menyimpan...' : 'Bayar Sebagian'}
                          </button>
                          <button
                            type="button"
                            onClick={handleDiscountFull}
                            disabled={recordPaymentMutation.isPending || selectedInvoiceIds.length === 0}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-sm disabled:opacity-50 cursor-pointer transition-colors"
                          >
                            {recordPaymentMutation.isPending ? 'Menyimpan...' : 'Bayar Khusus & Lunas'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="submit"
                          disabled={recordPaymentMutation.isPending || selectedInvoiceIds.length === 0}
                          className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-md disabled:opacity-50 cursor-pointer transition-colors"
                        >
                          {recordPaymentMutation.isPending
                            ? 'Menyimpan...'
                            : isTechnician
                            ? 'Kirim Catatan Titipan Tunai'
                            : 'Konfirmasi & Terbitkan Kuitansi'}
                        </button>
                      )}
                    </div>
                  </>
                );
              })()}
            </form>
          </div>
        </div>
      )}

      {/* Modal Void Payment */}
      {showVoidModal && selectedPaymentForVoid && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1D1D1D] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-neutral-200 dark:border-neutral-800">
              <h3 className="font-bold text-rose-700 dark:text-rose-300 text-base flex items-center gap-2">
                <RotateCcw className="h-4 w-4" />
                <span>Batalkan Pembayaran (VOID)</span>
              </h3>
              <button onClick={() => setShowVoidModal(false)} className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-200 font-bold">✕</button>
            </div>

            <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-xs space-y-1">
              <p className="font-semibold">Perhatian:</p>
              <p className="text-[11px] leading-relaxed">
                Pembayaran tidak akan dihapus dari database. Status akan diubah menjadi VOID dan seluruh saldo invoice akan dikembalikan ke status belum lunas.
              </p>
            </div>

            <div className="text-xs bg-neutral-50 dark:bg-[#141414] p-3 rounded-xl border font-mono">
              <div>Kuitansi: <strong>{selectedPaymentForVoid.receiptNumber}</strong></div>
              <div>Nominal: <strong>{formatRupiah(selectedPaymentForVoid.amount)}</strong></div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-900 dark:text-neutral-200 mb-1">
                Alasan Pembatalan (Wajib diisi) <span className="text-rose-600 dark:text-rose-400">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="misal: Salah input nominal pembayaran kasir atau terindikasi bukti bayar palsu..."
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="w-full px-3 py-2 bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            {voidError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-medium">
                {voidError}
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setVoidError('');
                  setVoidReason('');
                  setShowVoidModal(false);
                }}
                className="px-4 py-2 bg-white hover:bg-neutral-50 dark:hover:bg-neutral-200 text-neutral-950 rounded-xl font-semibold cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={voidPaymentMutation.isPending || voidReason.length < 5}
                onClick={() => voidPaymentMutation.mutate({ id: selectedPaymentForVoid.id, reason: voidReason })}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-semibold disabled:opacity-50"
              >
                {voidPaymentMutation.isPending ? 'Membatalkan...' : 'Eksekusi VOID'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cetak Kuitansi Resmi */}
      {selectedPaymentForPrint && (
        <ReceiptPrintModal
          payment={selectedPaymentForPrint}
          onClose={() => setSelectedPaymentForPrint(null)}
        />
      )}
    </div>
  );
};
