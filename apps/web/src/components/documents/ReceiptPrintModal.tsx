import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  X,
  Share2,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  FileText
} from 'lucide-react';
import { formatRupiah, formatDateIndo, terbilang } from '../../lib/format';
import { buildReceiptMessage, buildWaUrl } from '../../lib/whatsappTemplates';

interface ReceiptPrintModalProps {
  payment: any;
  onClose: () => void;
}

export const ReceiptPrintModal: React.FC<ReceiptPrintModalProps> = ({ payment, onClose }) => {
  const [printMode, setPrintMode] = useState<'standard' | 'thermal'>('standard');

  if (!payment) return null;

  const tenant = payment.tenant || {};
  const customer = payment.customer || {
    fullName: payment.customerNameSnap || 'Pelanggan Dihapus',
    customerNumber: payment.customerNumberSnap || '-'
  };
  const customerName = customer.fullName || payment.customerNameSnap || 'Pelanggan Dihapus';
  const customerNumber = customer.customerNumber || payment.customerNumberSnap || '-';
  const allocations = payment.allocations || [];
  const isVoided = payment.isVoided;

  const handleShareWhatsApp = () => {
    const invoiceNumbers = allocations
      .map((a: any) => a.invoice?.invoiceNumber)
      .filter(Boolean);
    const totalRemaining = allocations.reduce(
      (sum: number, a: any) => sum + Number(a.invoice?.remainingAmount || 0),
      0
    );
    const hasPartialInvoice = allocations.some(
      (a: any) => a.invoice?.status === 'PARTIALLY_PAID' || Number(a.invoice?.remainingAmount || 0) > 0
    );
    const totalDiscount = allocations.reduce(
      (sum: number, a: any) => sum + Number(a.invoice?.discount || 0),
      0
    );

    const message = buildReceiptMessage({
      ispName: tenant.name,
      customerName,
      customerNumber,
      receiptNumber: payment.receiptNumber,
      paidAtLabel: formatDateIndo(payment.paidAt, true),
      amount: Number(payment.amount || 0),
      methodName: payment.methodName,
      methodType: payment.methodType,
      invoiceNumbers,
      isVoided: Boolean(isVoided),
      voidReason: payment.voidReason || null,
      isPartial: !isVoided && hasPartialInvoice,
      remainingAmount: totalRemaining,
      discountAmount: !isVoided && !hasPartialInvoice && totalDiscount > 0 ? totalDiscount : 0,
      specialReason: payment.notes || null
    });

    window.open(buildWaUrl(customer.phone, message), '_blank', 'noopener,noreferrer');
  };

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div className="print-modal-root fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      {/* Modal Container */}
      <div className="print-modal-shell bg-[#1D1D1D] border border-neutral-800 rounded-2xl max-w-3xl w-full shadow-2xl flex flex-col max-h-[95vh] sm:max-h-[92vh] overflow-hidden">
        {/* Top Control Bar (Screen only, hidden on print) */}
        <div className="no-print p-3 sm:p-4 bg-[#181818] text-white border-b border-neutral-800 flex-shrink-0 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 flex-shrink-0">
                <Receipt className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold flex items-center gap-2 text-white">
                  <span>Kuitansi Pembayaran</span>
                  <span className="font-mono text-[11px] sm:text-xs px-2 py-0.5 rounded bg-[#262626] text-emerald-300 border border-neutral-700">
                    {payment.receiptNumber}
                  </span>
                </div>
                <div className="text-[10px] sm:text-[11px] text-neutral-400 hidden sm:block">
                  Pilih format kuitansi resmi A5 atau struk kasir thermal 80mm
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-white hover:bg-[#2A2A2A] rounded-xl transition-all sm:hidden cursor-pointer"
              title="Tutup"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Format Toggle */}
            <div className="bg-[#242424] p-1 rounded-xl flex items-center gap-1 border border-neutral-700 text-xs w-full sm:w-auto justify-center">
              <button
                onClick={() => setPrintMode('standard')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg font-medium transition-all text-xs cursor-pointer ${
                  printMode === 'standard' ? 'bg-[#FC4C13] text-white font-bold' : 'text-neutral-400 hover:text-white'
                }`}
              >
                Kuitansi Resmi (A5)
              </button>
              <button
                onClick={() => setPrintMode('thermal')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg font-medium transition-all text-xs cursor-pointer ${
                  printMode === 'thermal' ? 'bg-[#FC4C13] text-white font-bold' : 'text-neutral-400 hover:text-white'
                }`}
              >
                Struk Thermal (80mm)
              </button>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleShareWhatsApp}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
                title="Kirim bukti bayar ke WhatsApp"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </button>

              <button
                onClick={handlePrint}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak</span>
              </button>

              <button
                onClick={onClose}
                className="hidden sm:block p-2 text-neutral-400 hover:text-white hover:bg-[#2A2A2A] rounded-xl transition-all cursor-pointer"
                title="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Printable Document Preview Area */}
        <div className="print-modal-scroll p-2 sm:p-6 overflow-y-auto bg-[#121212]">
          {/* Target for @media print */}
          <div id="printable-document" className="mx-auto w-full max-w-[210mm]" style={{ colorScheme: 'light' }}>
            {printMode === 'standard' ? (
              /* =========================================================
                 STANDARD A5 OFFICIAL RECEIPT FORMAT
                 ========================================================= */
              <div
                className="w-full max-w-[210mm] bg-white text-slate-900 p-4 sm:p-10 shadow-md rounded-xl border border-slate-300 relative overflow-hidden text-xs"
                style={{ boxSizing: 'border-box' }}
              >
                {/* VOID Watermark if voided */}
                {isVoided && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
                    <span className="text-8xl font-black text-rose-600 rotate-[-25deg] border-8 border-rose-600 p-6 rounded-3xl">
                      VOID / BATAL
                    </span>
                  </div>
                )}

                {/* Header Kop */}
                <div className="flex items-start justify-between border-b-2 border-slate-800 pb-5 mb-5">
                  <div className="flex items-center gap-3">
                    {tenant.logoUrl ? (
                      <img
                        src={tenant.logoUrl}
                        alt="Logo ISP"
                        className="h-12 w-12 object-contain rounded-lg border border-slate-200"
                      />
                    ) : (
                      <div className="h-12 w-12 rounded-xl bg-sky-600 text-white flex items-center justify-center font-bold text-lg">
                        <Building2 className="h-7 w-7 text-white" />
                      </div>
                    )}
                    <div>
                      <h2 className="text-base font-black uppercase text-slate-900 tracking-tight">
                        {tenant.name || 'PENYEDIA LAYANAN INTERNET FTTH'}
                      </h2>
                      <div className="text-[11px] text-slate-500 max-w-sm leading-snug">
                        {tenant.address || 'Alamat Kantor Layanan ISP'} • Telp: {tenant.phone || '-'}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="inline-block px-2.5 py-1 bg-emerald-600 text-white font-black text-xs uppercase tracking-wider rounded">
                      KUITANSI RESMI
                    </div>
                    <div className="font-mono font-bold text-xs text-slate-800 mt-1">
                      No: {payment.receiptNumber}
                    </div>
                  </div>
                </div>

                {/* Receipt Details Body */}
                <div className="space-y-3.5 mb-6">
                  <div className="grid grid-cols-12 gap-2 pb-2 border-b border-slate-100">
                    <div className="col-span-3 text-slate-500 font-medium">Telah Diterima Dari</div>
                    <div className="col-span-9 font-extrabold text-slate-900 text-sm flex items-center gap-2">
                      <span>{customerName}</span>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-sky-700 font-semibold border border-slate-200">
                        {customerNumber}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2 pb-2 border-b border-slate-100">
                    <div className="col-span-3 text-slate-500 font-medium">Alamat Pemasangan</div>
                    <div className="col-span-9 text-slate-700">
                      {customer.installationAddress || '-'}
                      {customer.village ? `, Ds. ${customer.village}` : ''}
                      {customer.district ? `, Kec. ${customer.district}` : ''}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2 pb-2 border-b border-slate-100">
                    <div className="col-span-3 text-slate-500 font-medium">Uang Sejumlah</div>
                    <div className="col-span-9">
                      <div className="text-base font-black font-mono text-emerald-700">
                        {formatRupiah(payment.amount)}
                      </div>
                      <div className="text-[11px] italic font-semibold text-slate-600 mt-0.5">
                        "{terbilang(payment.amount)}"
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2 pb-2 border-b border-slate-100">
                    <div className="col-span-3 text-slate-500 font-medium">Untuk Pembayaran</div>
                    <div className="col-span-9 text-slate-800 font-medium">
                      {allocations.length > 0 ? (
                        <div className="space-y-1">
                          {allocations.map((alloc: any) => (
                            <div key={alloc.id} className="flex items-center gap-2">
                              <span>• Tagihan Internet Periode <strong>{alloc.invoice?.billingPeriod}</strong></span>
                              <span className="font-mono text-[11px] text-slate-500">({alloc.invoice?.invoiceNumber})</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span>Tagihan Layanan Internet FTTH</span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2 pb-2 border-b border-slate-100">
                    <div className="col-span-3 text-slate-500 font-medium">Metode & Waktu</div>
                    <div className="col-span-9 flex items-center gap-4 text-slate-800">
                      <div>
                        Metode: <strong>{payment.methodName}</strong> ({payment.methodType})
                      </div>
                      <div className="text-slate-400">|</div>
                      <div>
                        Waktu: <strong>{formatDateIndo(payment.paidAt, true)}</strong>
                      </div>
                    </div>
                  </div>

                  {payment.notes && (
                    <div className="grid grid-cols-12 gap-2 pb-2 border-b border-slate-100">
                      <div className="col-span-3 text-slate-500 font-medium">Catatan Kasir</div>
                      <div className="col-span-9 text-slate-600 italic">
                        {payment.notes}
                      </div>
                    </div>
                  )}

                  {isVoided && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs">
                      <strong>Pembayaran Dibatalkan (VOID):</strong> {payment.voidReason}
                    </div>
                  )}
                </div>

                {/* Footer Signatures */}
                <div className="flex items-end justify-between pt-4 border-t border-slate-200">
                  <div className="border border-emerald-600 bg-emerald-50 text-emerald-800 font-black px-4 py-2 rounded-lg text-xs tracking-wider uppercase flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>STATUS: LUNAS / TERVERIFIKASI</span>
                  </div>

                  <div className="text-center w-48">
                    <div className="text-[11px] text-slate-500 mb-10">
                      Kasir / Penerima,
                    </div>
                    <div className="font-bold text-xs text-slate-900 border-t border-slate-400 pt-1">
                      {tenant.name || 'Kasir ISP'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* =========================================================
                 THERMAL RECEIPT FORMAT (58mm / 80mm POS Slip)
                 ========================================================= */
              <div
                className="w-full max-w-[80mm] bg-white text-slate-900 p-4 shadow-md border border-slate-300 font-mono text-xs leading-relaxed"
                style={{ boxSizing: 'border-box' }}
              >
                {/* Thermal Header */}
                <div className="text-center pb-3 border-b border-dashed border-slate-400 mb-3">
                  <div className="font-extrabold text-sm uppercase">{tenant.name || 'ISP BILLING'}</div>
                  <div className="text-[10px] text-slate-600">{tenant.address || 'Layanan Internet FTTH'}</div>
                  <div className="text-[10px] text-slate-600">Telp: {tenant.phone || '-'}</div>
                  <div className="mt-2 text-xs font-bold border-y border-dashed border-slate-400 py-1">
                    STRUK PEMBAYARAN KASIR
                  </div>
                </div>

                {/* Thermal Body */}
                <div className="space-y-1.5 text-[11px] pb-3 border-b border-dashed border-slate-400 mb-3">
                  <div className="flex justify-between">
                    <span>No. Kuitansi:</span>
                    <span className="font-bold">{payment.receiptNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Waktu:</span>
                    <span>{formatDateIndo(payment.paidAt, true)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>ID Pelanggan:</span>
                    <span>{customerNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Pelanggan:</span>
                    <span className="font-bold truncate max-w-[140px] text-right">{customerName}</span>
                  </div>
                </div>

                {/* Items / Allocations */}
                <div className="space-y-1 text-[11px] pb-3 border-b border-dashed border-slate-400 mb-3">
                  {allocations.map((alloc: any) => (
                    <div key={alloc.id} className="flex justify-between">
                      <span>Tagihan {alloc.invoice?.billingPeriod}</span>
                      <span className="font-bold">{formatRupiah(alloc.amount)}</span>
                    </div>
                  ))}
                </div>

                {/* Total */}
                <div className="space-y-1 text-[11px] pb-3 border-b border-dashed border-slate-400 mb-3">
                  <div className="flex justify-between font-bold text-xs">
                    <span>TOTAL BAYAR:</span>
                    <span className="text-sm">{formatRupiah(payment.amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Metode:</span>
                    <span>{payment.methodName}</span>
                  </div>
                  <div className="flex justify-between font-bold text-emerald-700">
                    <span>STATUS:</span>
                    <span>{isVoided ? 'VOID' : 'LUNAS'}</span>
                  </div>
                </div>

                {/* Thermal Footer */}
                <div className="text-center text-[10px] space-y-1 text-slate-600 pt-1">
                  <div>Terima kasih atas pembayaran Anda.</div>
                  <div>Simpan struk ini sebagai bukti bayar sah.</div>
                  <div className="pt-2 text-[9px] text-slate-400 font-sans">Powered by NekoBill</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

