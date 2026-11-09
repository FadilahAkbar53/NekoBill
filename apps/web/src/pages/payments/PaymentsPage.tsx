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
  Printer
} from 'lucide-react';
import { PaymentMethodType, PaymentStatus } from '@isp/shared';
import { ReceiptPrintModal } from '../../components/documents/ReceiptPrintModal';

export const PaymentsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [showVoidModal, setShowVoidModal] = useState(false);
  const [selectedPaymentForVoid, setSelectedPaymentForVoid] = useState<any | null>(null);
  const [selectedPaymentForPrint, setSelectedPaymentForPrint] = useState<any | null>(null);
  const [voidReason, setVoidReason] = useState('');

  // Payment record form state
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethodType, setPaymentMethodType] = useState<PaymentMethodType>(PaymentMethodType.CASH);
  const [paymentMethodName, setPaymentMethodName] = useState('Tunai Kasir');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Queries
  const { data: logsData, isLoading } = useQuery({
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

  const voidPaymentMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/payments/${id}/void`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-logs'] });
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
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-emerald-600" />
            <span>Kasir & Pembayaran Terverifikasi</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pencatatan langsung kasir, penerbitan kuitansi, dan audit trail pembatalan (void).
          </p>
        </div>

        <button
          onClick={() => setShowRecordModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>Catat Pembayaran Kasir</span>
        </button>
      </div>

      {/* Payment Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-white">
          <h3 className="font-bold text-slate-800 text-sm">Riwayat & Log Pembayaran ISP</h3>
          <span className="text-xs text-slate-500">Prinsip Keuangan: Append-Only (Tidak dapat di-delete)</span>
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
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">Memuat log pembayaran...</td>
                </tr>
              ) : logsData?.data && logsData.data.length > 0 ? (
                logsData.data.map((pay: any) => (
                  <tr key={pay.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-4 font-mono font-semibold text-emerald-700 text-sm">{pay.receiptNumber}</td>
                    <td className="py-4 px-4">
                      <div className="font-semibold text-slate-900 text-sm">{pay.customer.fullName}</div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">{pay.customer.customerNumber}</div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="font-semibold text-slate-800 text-sm">{pay.methodName}</div>
                      <span className="text-xs text-slate-500 font-mono">{pay.methodType}</span>
                    </td>
                    <td className="py-4 px-4 text-right font-bold text-slate-900 text-sm">{formatRupiah(pay.amount)}</td>
                    <td className="py-4 px-4 text-slate-600 text-sm">{new Date(pay.paidAt).toLocaleString('id-ID')}</td>
                    <td className="py-4 px-4">
                      {pay.isVoided ? (
                        <span className="px-3 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-semibold">
                          VOID (Dibatalkan)
                        </span>
                      ) : (
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-semibold">
                          Terkonfirmasi
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedPaymentForPrint(pay)}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                          title="Cetak Kuitansi Resmi / Struk Thermal"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Kuitansi</span>
                        </button>

                        {!pay.isVoided && (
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

      {/* Modal Catat Pembayaran Kasir */}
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
                placeholder="misal: Salah input nominal pembayaran kasir..."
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

