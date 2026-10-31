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
  FileText
} from 'lucide-react';

export const CustomerPortalPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { customerUser, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<'billing' | 'methods' | 'history'>('billing');
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);

  // Report form state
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

  return (
    <div className="min-h-screen bg-slate-100 pb-12">
      {/* Mobile-Friendly Top Navbar */}
      <header className="bg-sky-900 text-white px-4 py-4 sticky top-0 z-30 shadow-md">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-sky-500 flex items-center justify-center font-bold">
              <Wifi className="h-4 w-4" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm leading-tight">
                {dashboardData?.isp?.name || customerUser?.tenant?.name || 'Portal Pelanggan ISP'}
              </h1>
              <p className="text-[11px] text-sky-200 font-mono">
                ID: {customerUser?.customerNumber || dashboardData?.customerNumber}
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            title="Keluar"
            className="p-1.5 text-sky-200 hover:text-white rounded-lg transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-md mx-auto p-4 space-y-4">
        {/* Customer Status & Package Card */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs text-slate-400">Selamat datang,</span>
              <h2 className="text-base font-bold text-slate-800">
                {dashboardData?.fullName || customerUser?.fullName}
              </h2>
            </div>
            {dashboardData?.status === 'ACTIVE' ? (
              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Aktif</span>
              </span>
            ) : dashboardData?.status === 'ISOLATED' ? (
              <span className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-bold">
                Terisolir
              </span>
            ) : (
              <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-bold">
                {dashboardData?.status || 'Proses'}
              </span>
            )}
          </div>

          {dashboardData?.activePackage && (
            <div className="p-3 bg-sky-50 rounded-xl border border-sky-100 flex items-center justify-between text-xs">
              <div>
                <span className="text-sky-800 font-bold block">{dashboardData.activePackage.name}</span>
                <span className="text-slate-500">{dashboardData.activePackage.speedMbps} Mbps Dedicated Unlimited</span>
              </div>
              <span className="font-extrabold text-sky-900">
                {formatRupiah(dashboardData.activePackage.monthlyFee)}
              </span>
            </div>
          )}
        </div>

        {/* Total Outstanding Banner */}
        <div className="bg-gradient-to-br from-slate-900 to-sky-950 text-white rounded-2xl p-5 shadow-lg space-y-2">
          <span className="text-xs font-medium text-slate-400 uppercase tracking-wider block">
            Total Tagihan Belum Dibayar
          </span>
          <div className="text-2xl font-black text-white">
            {formatRupiah(dashboardData?.totalOutstanding || 0)}
          </div>
          <div className="text-[11px] text-sky-300">
            {dashboardData?.unpaidInvoices?.length || 0} tagihan menunggu pembayaran
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex bg-white rounded-xl p-1 border border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('billing')}
            className={`flex-1 py-2 text-center rounded-lg transition-all ${
              activeTab === 'billing' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tagihan Berjalan
          </button>
          <button
            onClick={() => setActiveTab('methods')}
            className={`flex-1 py-2 text-center rounded-lg transition-all ${
              activeTab === 'methods' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cara Bayar
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-2 text-center rounded-lg transition-all ${
              activeTab === 'history' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Riwayat Bayar
          </button>
        </div>

        {/* Tab 1: Unpaid Invoices */}
        {activeTab === 'billing' && (
          <div className="space-y-3">
            {dashboardData?.unpaidInvoices && dashboardData.unpaidInvoices.length > 0 ? (
              dashboardData.unpaidInvoices.map((inv: any) => (
                <div key={inv.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3 text-xs">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono font-bold text-sky-700 block">{inv.invoiceNumber}</span>
                      <span className="text-slate-500 font-semibold">Periode: {inv.billingPeriod}</span>
                    </div>
                    <span className="text-rose-600 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded text-[11px] font-bold">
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
                      <span className="text-[11px] text-slate-400 block">Sisa Harus Dibayar:</span>
                      <span className="text-sm font-extrabold text-rose-600">{formatRupiah(inv.remainingAmount)}</span>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedInvoice(inv);
                        setReportAmount(inv.remainingAmount);
                        setShowReportModal(true);
                      }}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-sm flex items-center gap-1.5"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Konfirmasi Bayar</span>
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-2">
                <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
                <h3 className="font-bold text-slate-800 text-sm">Semua Tagihan Lunas!</h3>
                <p className="text-xs text-slate-500">
                  Terima kasih atas pembayaran tepat waktu. Layanan internet Anda berjalan lancar.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Payment Methods */}
        {activeTab === 'methods' && (
          <div className="space-y-3">
            {paymentMethods?.map((pm: any) => (
              <div key={pm.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-sm">{pm.name}</span>
                  <span className="px-2 py-0.5 bg-sky-50 text-sky-700 rounded text-[10px] font-mono font-bold">
                    {pm.type}
                  </span>
                </div>
                {pm.accountNumber && (
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 font-mono flex justify-between items-center">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Nomor Rekening / Pembayaran:</span>
                      <span className="text-sm font-extrabold text-sky-800">{pm.accountNumber}</span>
                      {pm.accountHolder && (
                        <span className="text-[11px] text-slate-600 block">a.n. {pm.accountHolder}</span>
                      )}
                    </div>
                    <button
                      onClick={() => navigator.clipboard.writeText(pm.accountNumber)}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border rounded text-[11px] font-semibold text-slate-700"
                    >
                      Salin
                    </button>
                  </div>
                )}
                {pm.instructions && (
                  <p className="text-[11px] text-slate-500 pt-1">{pm.instructions}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: History */}
        {activeTab === 'history' && (
          <div className="space-y-3 text-xs">
            {paymentsHistory && paymentsHistory.length > 0 ? (
              paymentsHistory.map((p: any) => (
                <div key={p.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-bold text-emerald-700">{p.receiptNumber}</span>
                    <span className="text-slate-400 text-[11px]">
                      {new Date(p.paidAt).toLocaleDateString('id-ID')}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span>{p.methodName}</span>
                    <span className="font-bold text-slate-900">{formatRupiah(p.amount)}</span>
                  </div>
                  <div className="pt-1 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Status Pembayaran:</span>
                    <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      {p.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center text-slate-400">
                Belum ada riwayat pembayaran.
              </div>
            )}
          </div>
        )}

        {/* Modal Lapor Pembayaran (Upload Bukti) */}
        {showReportModal && selectedInvoice && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-xs">
              <div className="flex items-center justify-between border-b pb-3 border-slate-100">
                <h3 className="font-bold text-slate-800 text-base">Lapor Pembayaran Tagihan</h3>
                <button onClick={() => setShowReportModal(false)} className="text-slate-400 font-bold">✕</button>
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
                      invoiceId: selectedInvoice.id,
                      paymentMethodId: reportMethodId,
                      amount: Number(reportAmount),
                      proofUrl: reportProofUrl,
                      notes: reportNotes
                    });
                  }}
                  className="space-y-3"
                >
                  <div className="bg-slate-50 p-2.5 rounded-xl border font-mono">
                    <div>Invoice: <strong>{selectedInvoice.invoiceNumber}</strong></div>
                    <div>Total Tagihan: <strong>{formatRupiah(selectedInvoice.remainingAmount)}</strong></div>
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
                    <button type="button" onClick={() => setShowReportModal(false)} className="px-3 py-2 bg-slate-100 rounded-xl font-semibold">Batal</button>
                    <button
                      type="submit"
                      disabled={reportPaymentMutation.isPending || uploadingFile || !reportProofUrl}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-semibold shadow disabled:opacity-50"
                    >
                      {reportPaymentMutation.isPending ? 'Mengirim...' : 'Kirim Laporan'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

