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
import { ReceiptPrintModal } from '../../components/documents/ReceiptPrintModal';

export const PaymentsPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Active Main Section: 'verification' (Antrean Laporan) vs 'logs' (Riwayat Lengkap)
  const [activeSection, setActiveSection] = useState<'verification' | 'logs'>('verification');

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

  // Manual payment record form state (Kasir Loket)
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethodType, setPaymentMethodType] = useState<PaymentMethodType>(PaymentMethodType.CASH);
  const [paymentMethodName, setPaymentMethodName] = useState('Tunai Kasir');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Queries
  // 1. Pending Payments (Khusus yang Menunggu Verifikasi Bukti Transfer)
  const { data: pendingData, isLoading: isLoadingPending } = useQuery({
    queryKey: ['pending-payments'],
    queryFn: async () =>
      (await api.get('/payments/logs', { params: { status: PaymentStatus.PENDING_VERIFICATION } })).data
  });

  // 2. All Payment Logs (Riwayat Keseluruhan)
  const { data: logsData, isLoading: isLoadingLogs } = useQuery({
    queryKey: ['payment-logs'],
    queryFn: async () => (await api.get('/payments/logs')).data
  });

  const { data: customers } = useQuery({
    queryKey: ['customers-list-for-payment'],
    queryFn: async () => (await api.get('/customers')).data.data
  });

  const { data: paymentMethods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: async () => (await api.get('/payments/methods')).data.data
  });

  // Query unpaid invoices for selected customer
  const { data: unpaidInvoices } = useQuery({
    queryKey: ['unpaid-invoices', selectedCustomerId],
    queryFn: async () => {
      if (!selectedCustomerId) return [];
      const res = await api.get('/billing', {
        params: { customerId: selectedCustomerId, status: 'ISSUED' }
      });
      return res.data.data;
    },
    enabled: Boolean(selectedCustomerId)
  });

  const pendingPayments = pendingData?.data || [];
  const pendingCount = pendingPayments.length;

  // Mutations
  const recordPaymentMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post('/payments/record', payload)).data.data,
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['payment-logs'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setShowRecordModal(false);
      setSelectedCustomerId('');
      setSelectedInvoiceId('');
      setPaymentAmount(0);
      setPaymentNotes('');
      if (data) {
        setSelectedPaymentForPrint(data);
      }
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
      queryClient.invalidateQueries({ queryKey: ['pending-payments'] });
      queryClient.invalidateQueries({ queryKey: ['payment-logs'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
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
    }
  });

  const voidPaymentMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/payments/${id}/void`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-logs'] });
      queryClient.invalidateQueries({ queryKey: ['pending-payments'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setShowVoidModal(false);
      setSelectedPaymentForVoid(null);
      setVoidReason('');
    }
  });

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-emerald-600" />
            <span>Kasir & Verifikasi Pembayaran</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pemeriksaan bukti bayar pelanggan, pencatatan kasir loket, dan penerbitan kuitansi resmi sah.
          </p>
        </div>

        <button
          onClick={() => setShowRecordModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Catat Pembayaran Kasir (Loket)</span>
        </button>
      </div>

      {/* Segmented Section Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 text-xs font-semibold">
        <button
          onClick={() => setActiveSection('verification')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeSection === 'verification'
              ? 'bg-sky-600 text-white font-bold shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Clock className="h-4 w-4" />
          <span>Menunggu Verifikasi Bukti</span>
          {pendingCount > 0 && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeSection === 'verification'
                  ? 'bg-white text-sky-700'
                  : 'bg-amber-500 text-white animate-pulse'
              }`}
            >
              {pendingCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveSection('logs')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeSection === 'logs'
              ? 'bg-sky-600 text-white font-bold shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Receipt className="h-4 w-4" />
          <span>Riwayat & Log Transaksi Lengkap</span>
        </button>
      </div>

      {/* =========================================================
          SECTION 1: MENUNGGU VERIFIKASI BUKTI TRANSFER (ANTI-FRAUD)
          ========================================================= */}
      {activeSection === 'verification' && (
        <div className="space-y-4">
          {/* Security & SOP Banner */}
          <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-2xl flex items-start gap-3.5 text-xs text-amber-900 shadow-xs">
            <ShieldAlert className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-extrabold text-amber-950 text-sm block">
                SOP Verifikasi Kasir (Anti Bukti Transfer Palsu / Editan)
              </span>
              <p className="leading-relaxed text-[11px] text-amber-800">
                Jangan pernah mengonfirmasi tagihan hanya berdasarkan foto struk transfer. <strong>Wajib periksa mutasi rekening bank / QRIS ISP terlebih dahulu</strong>. Jika dana riil tidak ditemukan atau bukti mencurigakan, segera tekan tombol <strong>Tolak</strong> agar tagihan tetap belum lunas.
              </p>
            </div>
          </div>

          {/* Pending Verifications Table / Cards */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-white">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  Daftar Laporan Pembayaran Masuk ({pendingCount})
                </h3>
                <span className="text-xs text-slate-500">
                  Laporan dari portal pelanggan yang menunggu verifikasi mutasi rekening
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              {isLoadingPending ? (
                <div className="p-8 text-center text-slate-400 text-xs">Memuat antrean verifikasi...</div>
              ) : pendingPayments.length > 0 ? (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/80 text-slate-700 uppercase font-bold text-[11px] tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3.5 px-4">No. Ref</th>
                      <th className="py-3.5 px-4">Pelanggan</th>
                      <th className="py-3.5 px-4">Tagihan & Rekening</th>
                      <th className="py-3.5 px-4 text-right">Nominal Klaim</th>
                      <th className="py-3.5 px-4 text-center">Bukti Transfer</th>
                      <th className="py-3.5 px-4">Waktu Lapor</th>
                      <th className="py-3.5 px-4 text-right">Aksi Kasir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pendingPayments.map((pay: any) => {
                      const alloc = pay.allocations?.[0];
                      const invoice = alloc?.invoice;

                      return (
                        <tr key={pay.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-4 px-4 font-mono font-bold text-sky-800">{pay.receiptNumber}</td>

                          <td className="py-4 px-4">
                            <div className="font-bold text-slate-900 text-sm">{pay.customer?.fullName}</div>
                            <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                              ID: {pay.customer?.customerNumber}
                            </div>
                            {pay.customer?.phone && (
                              <a
                                href={`https://wa.me/${pay.customer.phone.replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-emerald-600 hover:text-emerald-700 mt-1 font-semibold"
                              >
                                <MessageCircle className="h-3 w-3" />
                                <span>{pay.customer.phone}</span>
                              </a>
                            )}
                          </td>

                          <td className="py-4 px-4 space-y-1">
                            {invoice ? (
                              <div>
                                <span className="font-semibold text-slate-800">{invoice.invoiceNumber}</span>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  Periode: {invoice.billingPeriod} • Tagihan: {formatRupiah(invoice.totalAmount)}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Tagihan Layanan</span>
                            )}
                            <div className="text-[11px] text-sky-700 font-medium">
                              Tujuan: <strong>{pay.methodName}</strong> ({pay.accountNumber || '-'})
                            </div>
                          </td>

                          <td className="py-4 px-4 text-right">
                            <div className="font-mono font-black text-emerald-700 text-sm">
                              {formatRupiah(pay.amount)}
                            </div>
                            {pay.notes && (
                              <div className="text-[10px] text-slate-500 italic mt-0.5 truncate max-w-[150px]">
                                "{pay.notes}"
                              </div>
                            )}
                          </td>

                          <td className="py-4 px-4 text-center">
                            {pay.proofUrl ? (
                              <button
                                onClick={() => setPreviewProofUrl(pay.proofUrl)}
                                className="inline-flex flex-col items-center gap-1 p-1 hover:bg-slate-100 rounded-lg group cursor-pointer"
                                title="Klik untuk memperbesar bukti transfer"
                              >
                                <div className="h-12 w-12 rounded-lg border border-slate-300 overflow-hidden bg-white shadow-xs group-hover:border-sky-500 transition-all">
                                  <img
                                    src={pay.proofUrl}
                                    alt="Bukti Transfer"
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                                <span className="text-[10px] text-sky-600 group-hover:underline font-semibold flex items-center gap-0.5">
                                  <Eye className="h-3 w-3" />
                                  <span>Lihat Bukti</span>
                                </span>
                              </button>
                            ) : (
                              <span className="text-rose-500 italic text-[11px]">Tidak ada file</span>
                            )}
                          </td>

                          <td className="py-4 px-4 text-slate-600">
                            <div>{new Date(pay.paidAt).toLocaleDateString('id-ID')}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {new Date(pay.paidAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </td>

                          <td className="py-4 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Tombol Konfirmasi Sah */}
                              <button
                                onClick={() => {
                                  setSelectedPaymentForConfirm(pay);
                                  setBankCheckConfirmed(false);
                                  setConfirmNotes('');
                                  setShowConfirmModal(true);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold shadow-xs transition-all cursor-pointer text-xs"
                                title="Konfirmasi bahwa dana sudah masuk rekening"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Konfirmasi</span>
                              </button>

                              {/* Tombol Tolak Bukti Palsu */}
                              <button
                                onClick={() => {
                                  setSelectedPaymentForReject(pay);
                                  setRejectionReason('Dana tidak ditemukan pada mutasi rekening bank ISP');
                                  setShowRejectModal(true);
                                }}
                                className="flex items-center gap-1 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-bold transition-all cursor-pointer text-xs"
                                title="Tolak bukti bayar (palsu / tidak valid)"
                              >
                                <XCircle className="h-3.5 w-3.5 text-rose-600" />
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
                <div className="p-12 text-center bg-white space-y-2">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                  <h4 className="font-bold text-slate-800 text-sm">Tidak Ada Laporan Menunggu Verifikasi</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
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
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-white">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Riwayat & Log Transaksi Pembayaran</h3>
              <span className="text-xs text-slate-500">Prinsip Keuangan: Append-Only (Tidak dapat di-delete)</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100/80 text-slate-700 uppercase font-bold text-xs tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">No. Kuitansi</th>
                  <th className="py-3.5 px-4">Pelanggan</th>
                  <th className="py-3.5 px-4">Metode Bayar</th>
                  <th className="py-3.5 px-4 text-right">Nominal</th>
                  <th className="py-3.5 px-4">Tanggal Bayar</th>
                  <th className="py-3.5 px-4">Status Transaksi</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {isLoadingLogs ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">Memuat log pembayaran...</td>
                  </tr>
                ) : logsData?.data && logsData.data.length > 0 ? (
                  logsData.data.map((pay: any) => (
                    <tr key={pay.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-4 font-mono font-semibold text-emerald-700 text-sm">{pay.receiptNumber}</td>
                      <td className="py-4 px-4">
                        <div className="font-semibold text-slate-900 text-sm">{pay.customer?.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono mt-0.5">{pay.customer?.customerNumber}</div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-semibold text-slate-800 text-sm">{pay.methodName}</div>
                        <span className="text-xs text-slate-500 font-mono">{pay.methodType}</span>
                      </td>
                      <td className="py-4 px-4 text-right font-bold text-slate-900 text-sm">{formatRupiah(pay.amount)}</td>
                      <td className="py-4 px-4 text-slate-600 text-sm">{new Date(pay.paidAt).toLocaleString('id-ID')}</td>
                      <td className="py-4 px-4">
                        {pay.status === 'PENDING_VERIFICATION' ? (
                          <span className="px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-semibold flex items-center gap-1 w-fit">
                            <Clock className="h-3 w-3" />
                            <span>Menunggu Verifikasi</span>
                          </span>
                        ) : pay.status === 'REJECTED' ? (
                          <span className="px-3 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-semibold flex items-center gap-1 w-fit">
                            <XCircle className="h-3 w-3 text-rose-600" />
                            <span>Ditolak Kasir</span>
                          </span>
                        ) : pay.isVoided || pay.status === 'VOID' ? (
                          <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-semibold">
                            VOID (Dibatalkan)
                          </span>
                        ) : (
                          <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-semibold flex items-center gap-1 w-fit">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            <span>Terkonfirmasi</span>
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {pay.status === 'CONFIRMED' && (
                            <button
                              onClick={() => setSelectedPaymentForPrint(pay)}
                              className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                              title="Cetak Kuitansi Resmi / Struk Thermal"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>Kuitansi</span>
                            </button>
                          )}

                          {pay.status === 'CONFIRMED' && !pay.isVoided && (
                            <button
                              onClick={() => {
                                setSelectedPaymentForVoid(pay);
                                setShowVoidModal(true);
                              }}
                              className="px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                            >
                              Void
                            </button>
                          )}

                          {pay.status === 'PENDING_VERIFICATION' && (
                            <button
                              onClick={() => setActiveSection('verification')}
                              className="px-2.5 py-1.5 bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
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
                    <td colSpan={7} className="py-8 text-center text-slate-400">Belum ada transaksi pembayaran.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL 1: KONFIRMASI VERIFIKASI PEMBAYARAN (DENGAN CHECKLIST BANK)
          ========================================================= */}
      {showConfirmModal && selectedPaymentForConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-extrabold text-emerald-800 text-base flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span>Konfirmasi Validitas Pembayaran</span>
              </h3>
              <button onClick={() => setShowConfirmModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Pelanggan:</span>
                <span className="font-bold text-slate-900">{selectedPaymentForConfirm.customer?.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Nominal Laporan:</span>
                <span className="font-mono font-black text-emerald-700 text-sm">
                  {formatRupiah(selectedPaymentForConfirm.amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tujuan Transfer:</span>
                <span className="font-semibold text-slate-800">{selectedPaymentForConfirm.methodName}</span>
              </div>
            </div>

            {/* Mandatory Checkbox to prevent careless clicks */}
            <div className="p-4 bg-emerald-50/70 border border-emerald-300 rounded-xl space-y-2">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={bankCheckConfirmed}
                  onChange={(e) => setBankCheckConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="text-xs font-bold text-emerald-950 leading-relaxed">
                  Saya menyatakan telah memeriksa mutasi rekening bank / QRIS ISP, dan memastikan dana riil sebesar {formatRupiah(selectedPaymentForConfirm.amount)} benar-benar telah masuk ke rekening.
                </span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Catatan Tambahan Kasir (Opsional)</label>
              <input
                type="text"
                placeholder="misal: Mutasi BCA atas nama Bpk Budi terverifikasi..."
                value={confirmNotes}
                onChange={(e) => setConfirmNotes(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-semibold cursor-pointer"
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
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold shadow-md shadow-emerald-600/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-all"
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-extrabold text-rose-700 text-base flex items-center gap-2">
                <XCircle className="h-5 w-5 text-rose-600" />
                <span>Tolak Laporan Pembayaran (Bukti Tidak Sah)</span>
              </h3>
              <button onClick={() => setShowRejectModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs space-y-1.5 text-rose-900">
              <div className="flex justify-between">
                <span>Pelanggan:</span>
                <strong className="text-slate-900">{selectedPaymentForReject.customer?.fullName}</strong>
              </div>
              <div className="flex justify-between">
                <span>Nominal yang Diklaim:</span>
                <strong className="font-mono">{formatRupiah(selectedPaymentForReject.amount)}</strong>
              </div>
              <p className="text-[11px] text-rose-700 pt-1 border-t border-rose-200">
                Tagihan invoice pelanggan akan <strong>tetap belum lunas</strong>. Alasan penolakan akan dikirimkan dan ditampilkan pada Portal Pelanggan.
              </p>
            </div>

            {/* Quick Templates */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Pilih Template Alasan Penolakan Cepat:</label>
              <div className="grid grid-cols-1 gap-1.5">
                {rejectionTemplates.map((tpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setRejectionReason(tpl)}
                    className={`text-left p-2 rounded-lg text-xs border transition-all cursor-pointer ${
                      rejectionReason === tpl
                        ? 'bg-rose-100 border-rose-400 text-rose-900 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    • {tpl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Detail Alasan Penolakan (Wajib diisi) <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Tuliskan alasan penolakan secara jelas agar pelanggan memahami..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-semibold cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b pb-2.5 border-slate-100">
              <span className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Eye className="h-4 w-4 text-sky-600" />
                <span>Pemeriksaan Bukti Transfer Pelanggan</span>
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={previewProofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-sky-600 hover:underline flex items-center gap-1 font-semibold"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka Gambar Asli</span>
                </a>
                <button
                  onClick={() => setPreviewProofUrl(null)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg font-bold"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="max-h-[75vh] overflow-auto flex justify-center bg-slate-900 rounded-xl p-2">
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-bold text-slate-800 text-base">Catat Pembayaran Kasir (Jalur Langsung)</h3>
              <button onClick={() => setShowRecordModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                recordPaymentMutation.mutate({
                  customerId: selectedCustomerId,
                  invoiceIds: [selectedInvoiceId],
                  amount: Number(paymentAmount),
                  methodType: paymentMethodType,
                  methodName: paymentMethodName,
                  notes: paymentNotes
                });
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Pilih Pelanggan</label>
                <select
                  required
                  value={selectedCustomerId}
                  onChange={(e) => {
                    setSelectedCustomerId(e.target.value);
                    setSelectedInvoiceId('');
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="">-- Pilih Pelanggan --</option>
                  {customers?.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.customerNumber}) - {c.status}
                    </option>
                  ))}
                </select>
              </div>

              {selectedCustomerId && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Pilih Tagihan / Invoice Belum Lunas</label>
                  <select
                    required
                    value={selectedInvoiceId}
                    onChange={(e) => {
                      setSelectedInvoiceId(e.target.value);
                      const inv = unpaidInvoices?.find((i: any) => i.id === e.target.value);
                      if (inv) setPaymentAmount(inv.remainingAmount);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  >
                    <option value="">-- Pilih Invoice --</option>
                    {unpaidInvoices?.map((inv: any) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} ({inv.billingPeriod}) - Sisa: Rp {inv.remainingAmount.toLocaleString('id-ID')}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nominal Pembayaran (Rp)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-emerald-700"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Metode Pembayaran</label>
                  <select
                    value={paymentMethodType}
                    onChange={(e) => {
                      const type = e.target.value as PaymentMethodType;
                      setPaymentMethodType(type);
                      setPaymentMethodName(type === 'CASH' ? 'Tunai Kasir' : type);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value={PaymentMethodType.CASH}>Tunai (Cash)</option>
                    <option value={PaymentMethodType.BANK_TRANSFER}>Transfer Bank</option>
                    <option value={PaymentMethodType.QRIS_STATIC}>QRIS</option>
                    <option value={PaymentMethodType.EWALLET}>E-Wallet</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Catatan Transaksi</label>
                <input
                  type="text"
                  placeholder="misal: Diterima lunas di loket kantor..."
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowRecordModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl">Batal</button>
                <button
                  type="submit"
                  disabled={recordPaymentMutation.isPending || !selectedInvoiceId}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold shadow-md disabled:opacity-50"
                >
                  {recordPaymentMutation.isPending ? 'Menyimpan...' : 'Konfirmasi & Terbitkan Kuitansi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Void Payment */}
      {showVoidModal && selectedPaymentForVoid && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-bold text-rose-700 text-base flex items-center gap-2">
                <RotateCcw className="h-4 w-4" />
                <span>Batalkan Pembayaran (VOID)</span>
              </h3>
              <button onClick={() => setShowVoidModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs space-y-1">
              <p className="font-semibold">Perhatian:</p>
              <p className="text-[11px] leading-relaxed">
                Pembayaran tidak akan dihapus dari database. Status akan diubah menjadi VOID dan seluruh saldo invoice akan dikembalikan ke status belum lunas.
              </p>
            </div>

            <div className="text-xs bg-slate-50 p-3 rounded-xl border font-mono">
              <div>Kuitansi: <strong>{selectedPaymentForVoid.receiptNumber}</strong></div>
              <div>Nominal: <strong>{formatRupiah(selectedPaymentForVoid.amount)}</strong></div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Alasan Pembatalan (Wajib diisi) <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="misal: Salah input nominal pembayaran kasir atau terindikasi bukti bayar palsu..."
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setShowVoidModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-semibold">Batal</button>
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
