import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, FileText } from 'lucide-react';
import { formatRupiah } from '../../lib/format';

interface BatchInvoicePrintModalProps {
  invoices: any[];
  onClose: () => void;
}

function formatMonthLabelIndo(billingPeriod?: string): string {
  if (!billingPeriod || !/^\d{4}-\d{2}$/.test(billingPeriod)) return billingPeriod || '-';
  const [y, m] = billingPeriod.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });
}

function getStatusPrintText(status: string): string {
  switch (status) {
    case 'PAID':
      return 'LUNAS';
    case 'PARTIALLY_PAID':
      return 'SEBAGIAN';
    case 'OVERDUE':
      return 'JATUH TEMPO';
    case 'VOID':
      return 'VOID';
    default:
      return 'BELUM LUNAS';
  }
}

export const BatchInvoicePrintModal: React.FC<BatchInvoicePrintModalProps> = ({
  invoices,
  onClose
}) => {
  if (!invoices || invoices.length === 0) return null;

  const totalNominal = invoices.reduce((acc, inv) => acc + Number(inv.totalAmount || 0), 0);
  const totalRemaining = invoices.reduce((acc, inv) => acc + Number(inv.remainingAmount || 0), 0);
  const printedAt = new Date().toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return createPortal(
    <div className="print-modal-root fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="print-modal-shell bg-[#1D1D1D] border border-neutral-800 rounded-2xl max-w-5xl w-full shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top Action Bar */}
        <div className="no-print p-3.5 sm:p-4 bg-[#181818] text-white flex items-center justify-between border-b border-neutral-800 flex-shrink-0 gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-5 w-5 text-[#FC4C13] flex-shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Cetak Massal Tagihan ({invoices.length} Slip Invoice)
              </h2>
              <p className="text-[11px] text-neutral-400 hidden sm:block">
                Slip tagihan ringkas siap cetak A4 / Simpan PDF untuk kolektor lapangan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md transition-all cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Tutup"
              className="p-2 text-neutral-400 hover:text-white rounded-xl hover:bg-[#2A2A2A] transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Document */}
        <div className="print-modal-scroll p-3 sm:p-6 overflow-y-auto bg-[#121212]">
          <div
            id="printable-document"
            className="mx-auto w-full max-w-[210mm] bg-white text-slate-900 p-5 sm:p-7 print:p-0 shadow-md rounded-lg text-[11px] leading-relaxed"
            style={{ boxSizing: 'border-box', colorScheme: 'light' }}
          >
            {/* Batch Header Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-300">
              <div>
                <h1 className="text-sm font-bold text-slate-900">
                  Daftar Cetak Massal Slip Tagihan Pelanggan
                </h1>
                <p className="text-[10px] text-slate-500">
                  Dicetak: {printedAt} WIB · Total {invoices.length} faktur
                </p>
              </div>
              <div className="text-right text-[10px] tabular-nums">
                <div>Total Tagihan: <strong>{formatRupiah(totalNominal)}</strong></div>
                <div className="text-rose-700">Total Sisa Belum Dibayar: <strong>{formatRupiah(totalRemaining)}</strong></div>
              </div>
            </div>

            {/* Grid of Compact Slips */}
            <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3.5">
              {invoices.map((inv) => {
                const tenant = inv.tenant || {};
                const customer = inv.customer || {};
                const service = customer.services?.[0];
                const regionName =
                  service?.odpPort?.odp?.odc?.region?.name || inv.regionNameSnap;
                const customerName =
                  customer.fullName || inv.customerNameSnap || 'Pelanggan Dihapus';
                const customerNumber =
                  customer.customerNumber || inv.customerNumberSnap || '-';
                const customerPhone =
                  customer.phone || inv.customerPhoneSnap || '';
                const pkgLabel =
                  inv.packageNameSnap || service?.package?.name || 'Layanan Internet FTTH';
                const methods = tenant.paymentMethods || [];

                return (
                  <div
                    key={inv.id}
                    className="border border-slate-300 rounded-lg p-3.5 flex flex-col justify-between gap-2.5 bg-white"
                    style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                  >
                    <div>
                      {/* Slip Header */}
                      <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs truncate">
                            {tenant.name || 'Penyedia Layanan FTTH'}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {inv.invoiceNumber} · {formatMonthLabelIndo(inv.billingPeriod)}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded border border-slate-300 bg-slate-100 text-slate-800 font-bold text-[9px] flex-shrink-0">
                          {getStatusPrintText(inv.status)}
                        </span>
                      </div>

                      {/* Customer & Package */}
                      <div className="mt-2 space-y-0.5 text-[10px]">
                        <div className="font-bold text-slate-900 text-[11px]">
                          {customerName}
                        </div>
                        <div className="text-slate-600 font-mono">
                          ID: {customerNumber}
                          {customerPhone ? ` · WA: ${customerPhone}` : ''}
                        </div>
                        <div className="text-slate-600">
                          {[customer.installationAddress, regionName ? `Wil. ${regionName}` : '']
                            .filter(Boolean)
                            .join(' · ') || '-'}
                        </div>
                        <div className="text-slate-700 font-semibold pt-0.5">
                          Paket: {pkgLabel}
                          {service?.package?.speedMbps ? ` (${service.package.speedMbps} Mbps)` : ''}
                        </div>
                      </div>

                      {/* Line Items */}
                      <div className="mt-2 pt-2 border-t border-dashed border-slate-200 space-y-0.5 text-[10px]">
                        {inv.items?.map((item: any) => (
                          <div key={item.id} className="flex justify-between gap-2">
                            <span className="text-slate-700 truncate">{item.description}</span>
                            <span className="font-semibold text-slate-900 tabular-nums flex-shrink-0">
                              {formatRupiah(item.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Totals & Payment Footer */}
                    <div className="pt-2 border-t border-slate-300 space-y-1 text-[10px]">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600">
                          Jatuh Tempo: <strong>{new Date(inv.dueDate).toLocaleDateString('id-ID')}</strong>
                        </span>
                        <span className="text-slate-900 font-bold text-[11px] tabular-nums">
                          Sisa: {formatRupiah(inv.remainingAmount)}
                        </span>
                      </div>
                      {methods.length > 0 && inv.status !== 'PAID' && (
                        <div className="text-[9px] text-slate-500 pt-0.5 border-t border-slate-100 truncate">
                          Transfer: {methods.slice(0, 2).map((m: any) => `${m.name} (${m.accountNumber || '-'})`).join(' | ')}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
