import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { Receipt, Play, Search, AlertCircle, CheckCircle2, Clock, Eye, ShieldAlert, Printer } from 'lucide-react';
import { InvoiceStatus } from '@isp/shared';
import { InvoicePrintModal } from '../../components/documents/InvoicePrintModal';

export const BillingPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [selectedInvoiceForDetail, setSelectedInvoiceForDetail] = useState<any | null>(null);
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<any | null>(null);

  const now = new Date();
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [generatePeriod, setGeneratePeriod] = useState(currentPeriod);
  const [generateResult, setGenerateResult] = useState<any | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', searchTerm, selectedStatus],
    queryFn: async () => {
      const res = await api.get('/billing', {
        params: {
          search: searchTerm || undefined,
          status: selectedStatus || undefined
        }
      });
      return res.data;
    }
  });

  const generateMutation = useMutation({
    mutationFn: async (billingPeriod: string) => {
      const res = await api.post('/billing/generate', { billingPeriod });
      return res.data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setGenerateResult(res.data);
    }
  });

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  const getStatusBadge = (status: InvoiceStatus) => {
    switch (status) {
      case InvoiceStatus.PAID:
        return <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-semibold">Lunas</span>;
      case InvoiceStatus.ISSUED:
        return <span className="px-2.5 py-1 bg-sky-100 text-sky-800 rounded-full text-xs font-semibold">Terbit</span>;
      case InvoiceStatus.PARTIALLY_PAID:
        return <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-semibold">Sebagian</span>;
      case InvoiceStatus.OVERDUE:
        return <span className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-semibold">Jatuh Tempo</span>;
      case InvoiceStatus.VOID:
        return <span className="px-2.5 py-1 bg-slate-200 text-slate-700 rounded-full text-xs font-semibold">Batal (Void)</span>;
      default:
        return <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-semibold">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Receipt className="h-5 w-5 text-sky-600" />
            <span>Tagihan & Invoice Pelanggan</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Siklus penagihan otomatis idempoten dengan snapshot tarif dan penangguhan isolir.
          </p>
        </div>

        <button
          onClick={() => {
            setGenerateResult(null);
            setShowGenerateModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
        >
          <Play className="h-4 w-4" />
          <span>Generate Tagihan Bulanan</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="h-4 w-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nomor invoice, nama pelanggan, atau ID pelanggan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
          />
        </div>

        <div>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
          >
            <option value="">Semua Status Tagihan</option>
            <option value={InvoiceStatus.ISSUED}>Terbit</option>
            <option value={InvoiceStatus.PAID}>Lunas</option>
            <option value={InvoiceStatus.PARTIALLY_PAID}>Dibayar Sebagian</option>
            <option value={InvoiceStatus.OVERDUE}>Jatuh Tempo</option>
            <option value={InvoiceStatus.VOID}>Void</option>
          </select>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100/80 text-slate-700 uppercase font-bold text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">No. Invoice</th>
                <th className="py-3.5 px-4">Pelanggan</th>
                <th className="py-3.5 px-4">Periode</th>
                <th className="py-3.5 px-4 text-right">Total Tagihan</th>
                <th className="py-3.5 px-4 text-right">Sisa Tagihan</th>
                <th className="py-3.5 px-4">Jatuh Tempo</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">Memuat tagihan...</td>
                </tr>
              ) : data?.data && data.data.length > 0 ? (
                data.data.map((inv: any) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-4 font-mono font-semibold text-sky-700 text-sm">{inv.invoiceNumber}</td>
                    <td className="py-4 px-4">
                      <div className="font-semibold text-slate-900 text-sm">{inv.customer.fullName}</div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">{inv.customer.customerNumber}</div>
                    </td>
                    <td className="py-4 px-4 font-mono font-medium text-slate-700 text-sm">{inv.billingPeriod}</td>
                    <td className="py-4 px-4 text-right font-bold text-slate-900 text-sm">{formatRupiah(inv.totalAmount)}</td>
                    <td className="py-4 px-4 text-right font-bold text-rose-600 text-sm">{formatRupiah(inv.remainingAmount)}</td>
                    <td className="py-4 px-4 text-slate-600 text-sm">{new Date(inv.dueDate).toLocaleDateString('id-ID')}</td>
                    <td className="py-4 px-4">{getStatusBadge(inv.status)}</td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setSelectedInvoiceForDetail(inv)}
                          className="p-2 text-slate-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-all"
                          title="Lihat Detail Invoice"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setSelectedInvoiceForPrint(inv)}
                          className="p-2 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                          title="Cetak / Ekspor PDF"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">Tidak ada tagihan ditemukan.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Generate Invoices */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <h3 className="font-bold text-slate-800 text-base">Generate Tagihan Bulanan</h3>
              <button onClick={() => setShowGenerateModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                <span>Aturan Penagihan Terisolir</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Pelanggan yang berstatus <strong>Terisolir</strong> akan otomatis <strong>ditangguhkan</strong> dari pembuatan tagihan baru sampai tunggakan dibayar dan layanan diaktifkan kembali.
              </p>
            </div>

            {generateResult ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs space-y-2">
                <div className="font-bold flex items-center gap-1.5 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Proses Generate Berhasil!</span>
                </div>
                <div className="space-y-1 font-mono text-[11px]">
                  <div>Periode: <strong>{generateResult.billingPeriod}</strong></div>
                  <div>Pelanggan Aktif Terproses: <strong>{generateResult.totalEligible}</strong></div>
                  <div>Invoice Baru Diterbitkan: <strong>{generateResult.generatedCount}</strong></div>
                  <div>Dilewati (Sudah ada / Ditangguhkan): <strong>{generateResult.skippedCount}</strong></div>
                </div>
                <button
                  onClick={() => setShowGenerateModal(false)}
                  className="w-full mt-2 py-2 bg-emerald-600 text-white rounded-lg font-semibold text-xs"
                >
                  Tutup
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  generateMutation.mutate(generatePeriod);
                }}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Periode Tagihan (YYYY-MM)</label>
                  <input
                    type="month"
                    required
                    value={generatePeriod}
                    onChange={(e) => setGeneratePeriod(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Sistem idempoten: jika proses dijalankan dua kali, tidak akan membuat invoice ganda.
                  </span>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setShowGenerateModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl">Batal</button>
                  <button type="submit" disabled={generateMutation.isPending} className="px-4 py-2 bg-sky-600 text-white rounded-xl font-semibold">
                    {generateMutation.isPending ? 'Memproses Tagihan...' : 'Jalankan Generate'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Invoice Detail */}
      {selectedInvoiceForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div>
                <span className="font-mono text-xs font-bold text-sky-700">{selectedInvoiceForDetail.invoiceNumber}</span>
                <h3 className="font-bold text-slate-800 text-base">Rincian Invoice Pelanggan</h3>
              </div>
              <button onClick={() => setSelectedInvoiceForDetail(null)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <div>
                <span className="text-slate-400 block">Nama Pelanggan</span>
                <strong className="text-slate-800">{selectedInvoiceForDetail.customer.fullName}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Periode Tagihan</span>
                <strong className="text-slate-800 font-mono">{selectedInvoiceForDetail.billingPeriod}</strong>
              </div>
              <div>
                <span className="text-slate-400 block">Tanggal Terbit</span>
                <span className="text-slate-700">{new Date(selectedInvoiceForDetail.issueDate).toLocaleDateString('id-ID')}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Jatuh Tempo</span>
                <span className="text-rose-600 font-semibold">{new Date(selectedInvoiceForDetail.dueDate).toLocaleDateString('id-ID')}</span>
              </div>
            </div>

            {/* Line items */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700">Rincian Komponen Biaya</span>
              <div className="border border-slate-100 rounded-xl overflow-hidden text-xs">
                {selectedInvoiceForDetail.items?.map((item: any) => (
                  <div key={item.id} className="p-3 flex justify-between border-b last:border-0 border-slate-100">
                    <span className="text-slate-700">{item.description}</span>
                    <span className="font-bold text-slate-900">{formatRupiah(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total Tagihan</span>
                <span className="font-bold text-slate-800">{formatRupiah(selectedInvoiceForDetail.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Sudah Dibayar</span>
                <span className="font-bold">{formatRupiah(selectedInvoiceForDetail.paidAmount)}</span>
              </div>
              <div className="flex justify-between text-rose-600 text-sm font-extrabold pt-1 border-t border-slate-200">
                <span>Sisa Pembayaran</span>
                <span>{formatRupiah(selectedInvoiceForDetail.remainingAmount)}</span>
              </div>
            </div>

            <div className="pt-2 flex justify-between items-center">
              <button
                onClick={() => {
                  setSelectedInvoiceForPrint(selectedInvoiceForDetail);
                  setSelectedInvoiceForDetail(null);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all"
              >
                <Printer className="h-4 w-4" />
                <span>Cetak / Ekspor PDF</span>
              </button>

              <button
                onClick={() => setSelectedInvoiceForDetail(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cetak / Ekspor PDF Invoice */}
      {selectedInvoiceForPrint && (
        <InvoicePrintModal
          invoice={selectedInvoiceForPrint}
          onClose={() => setSelectedInvoiceForPrint(null)}
        />
      )}
    </div>
  );
};

