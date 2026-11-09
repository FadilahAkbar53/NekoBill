import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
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
  ArrowRight
} from 'lucide-react';
import { InvoicePrintModal } from '../../components/documents/InvoicePrintModal';
import { ReceiptPrintModal } from '../../components/documents/ReceiptPrintModal';

export const CustomerPortalPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { customerUser, logout } = useAuth();

  // Navigation: 'home' | 'packages' | 'history' | 'methods'
  const [currentNav, setCurrentNav] = useState<'home' | 'packages' | 'history' | 'methods'>('home');

  // Sub-tabs in History: 'invoices' | 'payments'
  const [historySubTab, setHistorySubTab] = useState<'invoices' | 'payments'>('invoices');

  // Modals state
  const [showPackageDetailModal, setShowPackageDetailModal] = useState(false);
  const [selectedPackageForDetail, setSelectedPackageForDetail] = useState<any | null>(null);

  const [showInvoiceDetailModal, setShowInvoiceDetailModal] = useState(false);
  const [selectedInvoiceForDetail, setSelectedInvoiceForDetail] = useState<any | null>(null);
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<any | null>(null);
  const [selectedPaymentForPrint, setSelectedPaymentForPrint] = useState<any | null>(null);

  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedInvoiceForReport, setSelectedInvoiceForReport] = useState<any | null>(null);

  // Payment confirmation form state
  const [reportAmount, setReportAmount] = useState<number>(0);
  const [reportMethodId, setReportMethodId] = useState('');
  const [reportProofUrl, setReportProofUrl] = useState('');
  const [reportNotes, setReportNotes] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);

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

  const reportPaymentMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/portal/report-payment', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['portal-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['portal-payments'] });
      setReportSuccess(true);
      setTimeout(() => {
        setReportSuccess(false);
        setShowReportModal(false);
      }, 2500);
    }
  });

  // Handle file upload for proof
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    setUploadingFile(true);

    try {
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setReportProofUrl(res.data.data.url);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal mengunggah bukti bayar');
    } finally {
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

  const sanitizeWhatsAppNumber = (phone?: string) => {
    if (!phone) return '';
    let cleaned = phone.replace(/\D/g, '');
    if (cleaned.startsWith('0')) {
      cleaned = '62' + cleaned.slice(1);
    }
    return cleaned;
  };

  const ispName = dashboardData?.isp?.name || customerUser?.tenant?.name || 'PT Neko Fiber Solusindo';
  const ispPhone = dashboardData?.isp?.phone || '';
  const ispEmail = dashboardData?.isp?.email || '';
  const customerName = dashboardData?.fullName || customerUser?.fullName || 'Pelanggan';
  const customerId = dashboardData?.customerNumber || customerUser?.customerNumber || '';

  // WhatsApp Customer Care Link
  const waCustomerCareUrl = `https://wa.me/${sanitizeWhatsAppNumber(ispPhone)}?text=${encodeURIComponent(
    `Halo Customer Care ${ispName}, saya ${customerName} (ID Pelanggan: ${customerId}) ingin bertanya seputar produk dan layanan internet.`
  )}`;

  // Email Customer Care Link
  const mailCustomerCareUrl = `mailto:${ispEmail}?subject=${encodeURIComponent(
    `Bantuan Layanan ISP - ${customerId} - ${customerName}`
  )}&body=${encodeURIComponent(
    `Halo Tim Customer Care ${ispName},\n\nNama: ${customerName}\nID Pelanggan: ${customerId}\n\nPertanyaan / Keluhan:\n`
  )}`;

  return (
    <div className="min-h-screen bg-slate-100 pb-24 font-sans text-slate-800">
      {/* Top Navbar */}
      <header className="bg-sky-900 text-white px-4 py-3.5 sticky top-0 z-30 shadow-md">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-sky-500/30 border border-sky-400/40 flex items-center justify-center font-bold text-white shadow-xs">
              <Wifi className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm leading-tight truncate max-w-[210px] sm:max-w-xs">
                {ispName}
              </h1>
              <p className="text-[11px] text-sky-200 font-mono">
                ID: {customerId}
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            title="Keluar"
            className="p-2 text-sky-200 hover:text-white hover:bg-sky-800/80 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-md mx-auto p-4 space-y-4">
        {/* ============================================================ */}
        {/* TAB 1: BERANDA (HOME) */}
        {/* ============================================================ */}
        {currentNav === 'home' && (
          <>
            {/* Customer Status & Package Card */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3.5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs text-slate-400">Selamat datang,</span>
                  <h2 className="text-base font-bold text-slate-900">
                    {customerName}
                  </h2>
                </div>
                {dashboardData?.status === 'ACTIVE' ? (
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-xs">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Aktif</span>
                  </span>
                ) : dashboardData?.status === 'ISOLATED' ? (
                  <span className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-bold flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    <span>Terisolir</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-bold">
                    {dashboardData?.status || 'Proses'}
                  </span>
                )}
              </div>

              {/* Active Package Card with "Lihat Detail" */}
              {dashboardData?.activePackage ? (
                <div
                  onClick={() => {
                    setSelectedPackageForDetail(dashboardData.activePackage);
                    setShowPackageDetailModal(true);
                  }}
                  className="p-3.5 bg-sky-50/80 hover:bg-sky-100/70 border border-sky-100 rounded-xl flex items-center justify-between text-xs cursor-pointer transition-all group"
                  title="Klik untuk melihat detail spesifikasi paket"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sky-900 font-bold text-sm group-hover:text-sky-700">
                        {dashboardData.activePackage.name}
                      </span>
                    </div>
                    <span className="text-slate-500 block">
                      {dashboardData.activePackage.speedMbps} Mbps Dedicated Unlimited
                    </span>
                    <span className="text-[11px] text-sky-600 font-semibold flex items-center gap-0.5 pt-0.5">
                      <span>Lihat Detail Paket</span>
                      <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-extrabold text-sky-900 text-sm block">
                      {formatRupiah(dashboardData.activePackage.monthlyFee)}
                    </span>
                    <span className="text-[10px] text-slate-400">/ bulan</span>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-500 text-center">
                  Belum ada paket aktif terdaftar.
                </div>
              )}
            </div>

            {/* Total Outstanding Banner */}
            <div className="bg-gradient-to-br from-slate-900 via-sky-950 to-indigo-950 text-white rounded-2xl p-5 shadow-lg space-y-2">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider block">
                Total Tagihan Belum Dibayar
              </span>
              <div className="text-3xl font-black text-white">
                {formatRupiah(dashboardData?.totalOutstanding || 0)}
              </div>
              <div className="text-xs text-sky-300">
                {dashboardData?.unpaidInvoices?.length || 0} tagihan menunggu pembayaran
              </div>
            </div>

            {/* Quick Action Navigation Buttons */}
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <button
                onClick={() => setCurrentNav('history')}
                className="py-2.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-xs text-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Receipt className="h-4 w-4 text-sky-600" />
                <span>Riwayat Tagihan</span>
              </button>
              <button
                onClick={() => setCurrentNav('methods')}
                className="py-2.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-xs text-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <CreditCard className="h-4 w-4 text-emerald-600" />
                <span>Cara Bayar</span>
              </button>
            </div>

            {/* Unpaid Invoices or All Clear */}
            <div className="space-y-3">
              {dashboardData?.unpaidInvoices && dashboardData.unpaidInvoices.length > 0 ? (
                dashboardData.unpaidInvoices.map((inv: any) => (
                  <div key={inv.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-mono font-bold text-sky-700 block">{inv.invoiceNumber}</span>
                        <span className="text-slate-500 font-semibold">Periode: {inv.billingPeriod}</span>
                      </div>
                      <span className="text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full text-[11px] font-bold">
                        Jatuh Tempo: {new Date(inv.dueDate).toLocaleDateString('id-ID')}
                      </span>
                    </div>

                    <div className="border-t border-b border-slate-100 py-2 space-y-1">
                      {inv.items?.map((item: any) => (
                        <div key={item.id} className="flex justify-between text-slate-600">
                          <span>{item.description}</span>
                          <span className="font-semibold text-slate-800">{formatRupiah(item.amount)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between items-center pt-1">
                      <div>
                        <span className="text-[11px] text-slate-400 block">Sisa Tagihan:</span>
                        <span className="text-sm font-extrabold text-rose-600">{formatRupiah(inv.remainingAmount)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedInvoiceForPrint({
                            ...inv,
                            tenant: dashboardData?.tenant,
                            customer: dashboardData?.customer
                          })}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                          title="Lihat / Cetak Invoice"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Invoice</span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedInvoiceForReport(inv);
                            setReportAmount(inv.remainingAmount);
                            setShowReportModal(true);
                          }}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          <span>Konfirmasi Bayar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center space-y-2">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                  <h3 className="font-bold text-slate-800 text-sm">Semua Tagihan Lunas!</h3>
                  <p className="text-xs text-slate-500">
                    Terima kasih atas pembayaran tepat waktu. Layanan internet Anda berjalan lancar.
                  </p>
                </div>
              )}
            </div>

            {/* SECTION: BUTUH BANTUAN ? (CUSTOMER CARE DIRECT CHANNELS) */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3.5">
              <div className="space-y-1">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-sky-600" />
                  <span>Butuh Bantuan ?</span>
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Untuk pertanyaan lebih lanjut seputar produk dan layanan {ispName}, Silahkan hubungi customer care di channel berikut ini:
                </p>
              </div>

              <div className="space-y-2 pt-1">
                {/* WhatsApp Channel */}
                {ispPhone && (
                  <a
                    href={waCustomerCareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 bg-emerald-50/80 hover:bg-emerald-100/90 border border-emerald-200/80 rounded-xl flex items-center justify-between text-xs text-emerald-900 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <MessageCircle className="h-5 w-5" />
                      </div>
                      <div>
                        <span className="font-bold text-sm block text-emerald-950 group-hover:text-emerald-800">
                          WhatsApp Customer Care
                        </span>
                        <span className="text-[11px] text-emerald-700 font-mono">
                          {ispPhone}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-emerald-600 group-hover:translate-x-1 transition-transform" />
                  </a>
                )}

                {/* Email Channel */}
                {ispEmail && (
                  <a
                    href={mailCustomerCareUrl}
                    className="p-3 bg-sky-50/80 hover:bg-sky-100/90 border border-sky-200/80 rounded-xl flex items-center justify-between text-xs text-sky-900 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl bg-sky-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                        <Mail className="h-5 w-5" />
                      </div>
                      <div className="overflow-hidden">
                        <span className="font-bold text-sm block text-sky-950 group-hover:text-sky-800">
                          Email Customer Care
                        </span>
                        <span className="text-[11px] text-sky-700 truncate block">
                          {ispEmail}
                        </span>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-sky-600 group-hover:translate-x-1 transition-transform flex-shrink-0" />
                  </a>
                )}
              </div>
            </div>
          </>
        )}

        {/* ============================================================ */}
        {/* TAB 2: MENU PAKET LAYANAN TERSEDIA (KATALOG PAKET) */}
        {/* ============================================================ */}
        {currentNav === 'packages' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Paket Layanan Tersedia</h2>
                <p className="text-xs text-slate-500">
                  Pilihan paket internet fiber optic resmi dari {ispName}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {availablePackages && availablePackages.length > 0 ? (
                availablePackages.map((pkg: any) => {
                  const isCurrent = dashboardData?.activePackage?.name === pkg.name;

                  return (
                    <div
                      key={pkg.id}
                      className={`bg-white rounded-2xl p-5 border-2 transition-all space-y-4 shadow-sm relative overflow-hidden ${
                        isCurrent ? 'border-sky-500 bg-sky-50/30' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Artistic Top Bar Header matching Image 2 */}
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1 bg-pink-100 text-pink-700 rounded-xl text-xs font-black tracking-wide">
                            {pkg.speedMbps} Mbps
                          </span>
                          <div>
                            <h3 className="font-bold text-slate-900 text-sm sm:text-base leading-tight">
                              {pkg.name}
                            </h3>
                            <span className="text-[11px] text-slate-400 font-medium">
                              Kategori: {pkg.serviceType === 'BUSINESS' ? 'Internet Bisnis' : 'Internet Rumah'}
                            </span>
                          </div>
                        </div>

                        {isCurrent ? (
                          <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold">
                            Paket Aktif
                          </span>
                        ) : null}
                      </div>

                      {/* Detail Spesifikasi Matching Image 2 */}
                      <div className="space-y-2 pt-1 border-t border-slate-100 text-xs">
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
                      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                            Biaya Langganan:
                          </span>
                          <span className="text-base font-black text-slate-900">
                            {formatRupiah(pkg.monthlyFee)}
                            <span className="text-xs font-normal text-slate-500">/bln</span>
                          </span>
                        </div>

                        {isCurrent ? (
                          <button
                            onClick={() => {
                              setSelectedPackageForDetail(pkg);
                              setShowPackageDetailModal(true);
                            }}
                            className="px-3.5 py-1.5 bg-sky-100 hover:bg-sky-200 text-sky-800 rounded-xl font-bold text-xs transition-colors cursor-pointer"
                          >
                            Rincian Paket
                          </button>
                        ) : (
                          <a
                            href={`https://wa.me/${sanitizeWhatsAppNumber(ispPhone)}?text=${encodeURIComponent(
                              `Halo Customer Care ${ispName}, saya ${customerName} (ID: ${customerId}) tertarik untuk konsultasi / upgrade ke ${pkg.name} (${pkg.speedMbps} Mbps) seharga ${formatRupiah(pkg.monthlyFee)}/bln.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Pilih / Upgrade</span>
                          </a>
                        )}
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
            {/* Header & Segmented Pill Controls matching Image 3 */}
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">Riwayat</h2>

              {/* Segmented control pills matching Image 3 */}
              <div className="flex items-center gap-2 text-xs font-semibold">
                <button
                  onClick={() => setHistorySubTab('invoices')}
                  className={`px-4 py-1.5 rounded-full border transition-all cursor-pointer ${
                    historySubTab === 'invoices'
                      ? 'border-pink-600 text-pink-700 bg-pink-50/60 shadow-xs'
                      : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                  }`}
                >
                  Riwayat Tagihan
                </button>
                <button
                  onClick={() => setHistorySubTab('payments')}
                  className={`px-4 py-1.5 rounded-full border transition-all cursor-pointer ${
                    historySubTab === 'payments'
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

            {/* Sub-Tab 1: Riwayat Tagihan (Cards matching Image 3) */}
            {historySubTab === 'invoices' && (
              <div className="space-y-3">
                {invoicesHistory && invoicesHistory.length > 0 ? (
                  invoicesHistory.map((inv: any) => {
                    const isPaid = inv.status === 'PAID';

                    return (
                      <div
                        key={inv.id}
                        className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3 text-xs"
                      >
                        {/* Header: Package Name & "Simpan Tagihan [Download Icon]" */}
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 text-sm">
                            {inv.packageNameSnap || dashboardData?.activePackage?.name || 'Paket Internet FTTH'}
                          </span>
                          <button
                            onClick={() => {
                              setSelectedInvoiceForDetail(inv);
                              setShowInvoiceDetailModal(true);
                            }}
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
                            <span className="font-medium text-slate-700 text-xs">
                              {new Date(inv.dueDate).toLocaleDateString('id-ID')}
                            </span>
                          </div>
                        </div>

                        {/* Status Badge below matching Image 3 */}
                        <div className="pt-1 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {isPaid ? (
                              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-full text-xs font-semibold">
                                Sudah Bayar
                              </span>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200/60 rounded-full text-xs font-bold">
                                  Belum Bayar
                                </span>
                                <button
                                  onClick={() => {
                                    setSelectedInvoiceForReport(inv);
                                    setReportAmount(inv.remainingAmount);
                                    setShowReportModal(true);
                                  }}
                                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs font-semibold cursor-pointer"
                                >
                                  Bayar
                                </button>
                              </div>
                            )}

                            <button
                              onClick={() => setSelectedInvoiceForPrint({
                                ...inv,
                                tenant: dashboardData?.tenant,
                                customer: dashboardData?.customer
                              })}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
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
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
                    Belum ada riwayat tagihan.
                  </div>
                )}
              </div>
            )}

            {/* Sub-Tab 2: Riwayat Pembayaran (Receipts) */}
            {historySubTab === 'payments' && (
              <div className="space-y-3">
                {paymentsHistory && paymentsHistory.length > 0 ? (
                  paymentsHistory.map((p: any) => (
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
                              <Clock className="h-3.5 w-3.5 text-amber-600" />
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
                              onClick={() => setSelectedPaymentForPrint({
                                ...p,
                                tenant: dashboardData?.tenant,
                                customer: dashboardData?.customer
                              })}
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
                            <span className="font-bold text-rose-900 block flex items-center gap-1">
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
                  <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
                    Belum ada riwayat pembayaran yang terverifikasi.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: CARA BAYAR (REKENING ISP) */}
        {/* ============================================================ */}
        {currentNav === 'methods' && (
          <div className="space-y-4">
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
                        onClick={() => {
                          navigator.clipboard.writeText(pm.accountNumber);
                          alert('Nomor rekening berhasil disalin!');
                        }}
                        className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 shadow-xs cursor-pointer"
                      >
                        Salin
                      </button>
                    </div>
                  )}
                  {pm.instructions && (
                    <p className="text-[11px] text-slate-500 pt-1 leading-relaxed">{pm.instructions}</p>
                  )}
                </div>
              ))}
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
                      Gratis penarikan kabel drop core & konfigurasi awal teknisi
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
      {/* MODAL 2: SIMPAN / DETAIL TAGIHAN (INVOICE MODAL) */}
      {/* ============================================================ */}
      {showInvoiceDetailModal && selectedInvoiceForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-bold text-slate-800 text-sm">Dokumen Tagihan Pelanggan</span>
              <button
                onClick={() => setShowInvoiceDetailModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Printable Digital Receipt Card */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 font-mono">
              <div className="text-center pb-2 border-b border-slate-200">
                <div className="font-extrabold text-sm text-slate-900">{ispName}</div>
                <div className="text-[10px] text-slate-500 font-sans">{ispPhone} • {ispEmail}</div>
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">No. Invoice:</span>
                  <span className="font-bold text-sky-700">{selectedInvoiceForDetail.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Periode:</span>
                  <span>{selectedInvoiceForDetail.billingPeriod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Pelanggan:</span>
                  <span>{customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Jatuh Tempo:</span>
                  <span>{new Date(selectedInvoiceForDetail.dueDate).toLocaleDateString('id-ID')}</span>
                </div>
              </div>

              <div className="border-t border-b border-slate-200 py-2 space-y-1 text-[11px]">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>{selectedInvoiceForDetail.packageNameSnap || 'Layanan Internet'}</span>
                  <span>{formatRupiah(selectedInvoiceForDetail.totalAmount)}</span>
                </div>
              </div>

              <div className="flex justify-between items-center text-xs font-bold">
                <span>Status:</span>
                <span
                  className={
                    selectedInvoiceForDetail.status === 'PAID'
                      ? 'text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded'
                      : 'text-rose-700 bg-rose-100 px-2 py-0.5 rounded'
                  }
                >
                  {selectedInvoiceForDetail.status === 'PAID' ? 'LUNAS (TERVERIFIKASI)' : 'BELUM DIBAYAR'}
                </span>
              </div>
            </div>

            {/* Actions: Print & Close */}
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <Printer className="h-4 w-4" />
                <span>Cetak / Simpan PDF</span>
              </button>
              <button
                onClick={() => setShowInvoiceDetailModal(false)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition-all cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-xs">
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
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reportMethodId) {
                    alert('Pilih rekening tujuan transfer');
                    return;
                  }
                  if (!reportProofUrl) {
                    alert('Unggah foto bukti transfer terlebih dahulu');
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
                    accept="image/*,application/pdf"
                    required
                    onChange={handleFileUpload}
                    className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100"
                  />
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
      {/* BOTTOM APP NAVIGATION BAR (MATCHING MODERN APP / IMAGE 3) */}
      {/* ============================================================ */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200/90 z-30 shadow-lg py-2">
        <div className="max-w-md mx-auto flex items-center justify-around text-center">
          {/* Beranda */}
          <button
            onClick={() => setCurrentNav('home')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-colors ${
              currentNav === 'home' ? 'text-pink-600 font-bold' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Home className="h-5 w-5" />
            <span className="text-[10px]">Beranda</span>
          </button>

          {/* Paket */}
          <button
            onClick={() => setCurrentNav('packages')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-colors ${
              currentNav === 'packages' ? 'text-pink-600 font-bold' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Package className="h-5 w-5" />
            <span className="text-[10px]">Paket</span>
          </button>

          {/* Riwayat */}
          <button
            onClick={() => setCurrentNav('history')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-colors ${
              currentNav === 'history' ? 'text-pink-600 font-bold' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Clock className="h-5 w-5" />
            <span className="text-[10px]">Riwayat</span>
          </button>

          {/* Cara Bayar */}
          <button
            onClick={() => setCurrentNav('methods')}
            className={`flex flex-col items-center gap-1 cursor-pointer transition-colors ${
              currentNav === 'methods' ? 'text-pink-600 font-bold' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <CreditCard className="h-5 w-5" />
            <span className="text-[10px]">Cara Bayar</span>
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
    </div>
  );
};


