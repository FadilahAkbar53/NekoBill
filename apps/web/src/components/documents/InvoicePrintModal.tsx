import React from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, Share2, FileText } from 'lucide-react';
import { formatRupiah, terbilang } from '../../lib/format';

interface InvoicePrintModalProps {
  invoice: any;
  onClose: () => void;
}

function getTenantMonogram(name?: string): string {
  if (!name) return 'NB';
  const cleaned = name.replace(/\b(PT|CV|UD|PD|TBK)\b\.?/gi, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (cleaned || name).slice(0, 2).toUpperCase();
}

function formatFullDateIndo(date: string | Date | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function formatMonthLabelIndo(billingPeriod?: string): string {
  if (!billingPeriod || !/^\d{4}-\d{2}$/.test(billingPeriod)) return billingPeriod || '-';
  const [y, m] = billingPeriod.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });
}

function formatPrintedTimestampWib(date: Date): string {
  const datePart = date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  const timePart = date
    .toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
    .replace(':', '.');
  return `${datePart}, ${timePart} WIB`;
}

function formatNumberId(value: number | null | undefined): string {
  const num = Number(value || 0);
  if (isNaN(num)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(num);
}

export const InvoicePrintModal: React.FC<InvoicePrintModalProps> = ({ invoice, onClose }) => {
  if (!invoice) return null;

  const tenant = invoice.tenant || invoice.isp || {};
  const customer = invoice.customer || {};
  const customerName = customer.fullName || invoice.customerNameSnap || 'Pelanggan Dihapus';
  const customerNumber = customer.customerNumber || invoice.customerNumberSnap || '-';
  const customerPhone = customer.phone || invoice.customerPhoneSnap || '';
  const items = invoice.items || [];
  const paymentMethods = tenant.paymentMethods || invoice.paymentMethods || [];

  const isPaid = invoice.status === 'PAID';
  const isOverdue = !isPaid && (invoice.status === 'OVERDUE' || new Date(invoice.dueDate) < new Date());
  const isPartiallyPaid = !isPaid && invoice.status === 'PARTIALLY_PAID';
  const hasPendingReview = invoice.allocations?.some(
    (a: any) => a?.payment?.status === 'PENDING_VERIFICATION'
  );

  const packageName =
    invoice.packageNameSnap ||
    customer.activeService?.packageName ||
    'Layanan Internet FTTH';

  const statusLabel = isPaid
    ? 'LUNAS'
    : hasPendingReview
    ? 'DALAM TINJAUAN'
    : isOverdue
    ? 'JATUH TEMPO'
    : isPartiallyPaid
    ? 'DIBAYAR SEBAGIAN'
    : 'BELUM LUNAS';

  const statusClass = isPaid
    ? 'text-emerald-700 bg-emerald-50 border-emerald-300'
    : hasPendingReview
    ? 'text-amber-700 bg-amber-50 border-amber-300'
    : isOverdue
    ? 'text-rose-700 bg-rose-50 border-rose-300'
    : 'text-slate-700 bg-slate-100 border-slate-300';

  const handleShareWhatsApp = () => {
    const phone = customerPhone ? customerPhone.replace(/[^0-9]/g, '') : '';
    const cleanPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;

    const message =
      `Halo Bapak/Ibu *${customerName}* (${customerNumber}),%0A%0A` +
      `Berikut rincian tagihan internet Anda dari *${tenant.name || 'Penyedia Layanan Internet'}*:%0A` +
      `---------------------------------------%0A` +
      `No. Invoice: ${invoice.invoiceNumber}%0A` +
      `Periode: ${formatMonthLabelIndo(invoice.billingPeriod)}%0A` +
      `Paket: ${packageName}%0A` +
      `Total Tagihan: ${formatRupiah(invoice.totalAmount)}%0A` +
      `Sisa Pembayaran: ${formatRupiah(invoice.remainingAmount)}%0A` +
      `Jatuh Tempo: ${formatFullDateIndo(invoice.dueDate)}%0A` +
      `Status: ${statusLabel}%0A` +
      `---------------------------------------%0A` +
      (paymentMethods.length > 0
        ? `*Rekening Pembayaran:*%0A` +
          paymentMethods
            .slice(0, 3)
            .map((pm: any) => `• ${pm.name}: ${pm.accountNumber || '-'} a/n ${pm.accountHolder || '-'}`)
            .join('%0A') +
          `%0A%0A`
        : '') +
      `Mohon lakukan pembayaran sebelum jatuh tempo. Terima kasih.`;

    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${message}`
      : `https://wa.me/?text=${message}`;

    window.open(waUrl, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  const printedAt = new Date();
  const monogram = getTenantMonogram(tenant?.name);
  const fullAddress = [
    customer.installationAddress,
    customer.village ? `Ds. ${customer.village}` : '',
    customer.district ? `Kec. ${customer.district}` : ''
  ]
    .filter(Boolean)
    .join(', ');

  return createPortal(
    <div className="print-modal-root fixed inset-0 z-[9999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      {/* Modal Container */}
      <div className="print-modal-shell bg-[#1D1D1D] border border-neutral-800 rounded-2xl max-w-4xl w-full shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top Action Bar (Screen Only, Hidden on Print) */}
        <div className="no-print p-3.5 sm:p-4 bg-[#181818] text-white flex items-center justify-between border-b border-neutral-800 flex-shrink-0 gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-5 w-5 text-[#FC4C13] flex-shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                Pratinjau Cetak Invoice — {invoice.invoiceNumber}
              </h2>
              <p className="text-[11px] text-neutral-400 hidden sm:block">
                Dokumen tagihan standar cetak A4 dengan kop surat resmi ISP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-xs transition-all cursor-pointer"
              title="Bagikan detail invoice ke WhatsApp"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md transition-all cursor-pointer"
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

        {/* Scrollable Printable Document Preview Area */}
        <div className="print-modal-scroll p-3 sm:p-8 overflow-y-auto bg-[#121212]">
          <div
            id="printable-document"
            className="mx-auto w-full max-w-[210mm] bg-white text-slate-900 p-6 sm:p-10 print:p-0 shadow-md rounded-lg text-[11px] leading-relaxed"
            style={{ boxSizing: 'border-box', colorScheme: 'light' }}
          >
            {/* Kop Surat Header (Selaras dengan Laporan Keuangan) */}
            <div className="flex flex-col sm:flex-row print:flex-row sm:items-start print:items-start justify-between border-b-[1.5px] border-slate-900 pb-4 mb-5 gap-3">
              <div className="flex items-center gap-3.5">
                {tenant?.logoUrl ? (
                  <img
                    src={tenant.logoUrl}
                    alt={tenant?.name || 'Logo ISP'}
                    className="h-11 w-11 object-contain rounded border border-slate-200 bg-white flex-shrink-0"
                  />
                ) : (
                  <div className="h-11 w-11 rounded bg-[#1E293B] flex items-center justify-center text-white font-bold text-sm tracking-wide flex-shrink-0">
                    {monogram}
                  </div>
                )}
                <div>
                  <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-snug">
                    {tenant?.name || 'Penyedia Layanan Internet FTTH'}
                  </h1>
                  <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                    {tenant?.address || 'Layanan Internet Fiber Optic (FTTH)'}
                  </p>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    Telp/WA {tenant?.phone || '-'} · {tenant?.email || '-'}
                  </p>
                </div>
              </div>

              <div className="sm:text-right print:text-right flex-shrink-0">
                <div className="text-[11px] font-semibold text-slate-700">Invoice Tagihan</div>
                <div className="font-mono font-bold text-slate-900 text-xs mt-0.5">
                  {invoice.invoiceNumber}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Dicetak: {formatPrintedTimestampWib(printedAt)}
                </div>
              </div>
            </div>

            {/* Judul Dokumen */}
            <div className="text-center mb-6">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Pemberitahuan Tagihan Layanan Internet
              </h2>
              <p className="text-[11px] text-slate-500 mt-1">
                Periode {formatMonthLabelIndo(invoice.billingPeriod)} · Jatuh Tempo{' '}
                <strong className="text-slate-700">{formatFullDateIndo(invoice.dueDate)}</strong>
              </p>
            </div>

            {/* 1. INFORMASI PELANGGAN & TAGIHAN */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                1. INFORMASI PELANGGAN &amp; STATUS TAGIHAN
              </h3>
              <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                <tbody className="bg-white divide-y divide-slate-200">
                  <tr>
                    <td className="py-1.5 px-2.5 text-slate-500 w-36 bg-slate-50/70">Nama Pelanggan</td>
                    <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                      {customerName}
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-500 w-32 bg-slate-50/70">Tanggal Terbit</td>
                    <td className="py-1.5 px-2.5 font-medium text-slate-800">
                      {formatFullDateIndo(invoice.issueDate)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-2.5 text-slate-500 bg-slate-50/70">ID Pelanggan</td>
                    <td className="py-1.5 px-2.5 font-mono font-medium text-slate-800">
                      {customerNumber}
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-500 bg-slate-50/70">Jatuh Tempo</td>
                    <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                      {formatFullDateIndo(invoice.dueDate)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-2.5 text-slate-500 bg-slate-50/70">No. WhatsApp / Telp</td>
                    <td className="py-1.5 px-2.5 text-slate-800">{customerPhone || '-'}</td>
                    <td className="py-1.5 px-2.5 text-slate-500 bg-slate-50/70">Paket Layanan</td>
                    <td className="py-1.5 px-2.5 font-medium text-slate-900">{packageName}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-2.5 text-slate-500 bg-slate-50/70">Alamat Pemasangan</td>
                    <td className="py-1.5 px-2.5 text-slate-700">{fullAddress || '-'}</td>
                    <td className="py-1.5 px-2.5 text-slate-500 bg-slate-50/70">Status Tagihan</td>
                    <td className="py-1.5 px-2.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold tracking-wide ${statusClass}`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 2. RINCIAN KOMPONEN BIAYA */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                2. RINCIAN TAGIHAN &amp; PEMBAYARAN
              </h3>
              <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                    <th className="py-1.5 px-2.5 text-left font-semibold w-10">No</th>
                    <th className="py-1.5 px-2.5 text-left font-semibold">Deskripsi Layanan / Biaya</th>
                    <th className="py-1.5 px-2.5 text-center font-semibold w-28">Periode</th>
                    <th className="py-1.5 px-2.5 text-right font-semibold w-36">Nominal (Rp)</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {items.length > 0 ? (
                    items.map((item: any, idx: number) => (
                      <tr key={item.id || idx}>
                        <td className="py-1.5 px-2.5 text-slate-600 tabular-nums">{idx + 1}</td>
                        <td className="py-1.5 px-2.5 text-slate-800">{item.description}</td>
                        <td className="py-1.5 px-2.5 text-center font-mono text-slate-600">
                          {invoice.billingPeriod}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                          {formatNumberId(item.amount)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-1.5 px-2.5 text-slate-600 tabular-nums">1</td>
                      <td className="py-1.5 px-2.5 text-slate-800">
                        Langganan {packageName}
                      </td>
                      <td className="py-1.5 px-2.5 text-center font-mono text-slate-600">
                        {invoice.billingPeriod}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                        {formatNumberId(invoice.totalAmount)}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="bg-white border-t border-slate-300">
                  <tr>
                    <td colSpan={3} className="py-1.5 px-2.5 text-right text-slate-600">
                      Subtotal Tagihan
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatRupiah(invoice.subtotal || invoice.totalAmount)}
                    </td>
                  </tr>
                  {Number(invoice.discount || 0) > 0 && (
                    <tr>
                      <td colSpan={3} className="py-1 px-2.5 text-right text-emerald-700">
                        Potongan / Diskon
                      </td>
                      <td className="py-1 px-2.5 text-right font-medium text-emerald-700 tabular-nums">
                        - {formatRupiah(invoice.discount)}
                      </td>
                    </tr>
                  )}
                  {Number(invoice.taxAmount || 0) > 0 && (
                    <tr>
                      <td colSpan={3} className="py-1 px-2.5 text-right text-slate-600">
                        PPN
                      </td>
                      <td className="py-1 px-2.5 text-right font-medium text-slate-900 tabular-nums">
                        + {formatRupiah(invoice.taxAmount)}
                      </td>
                    </tr>
                  )}
                  {Number(invoice.penaltyFee || 0) > 0 && (
                    <tr>
                      <td colSpan={3} className="py-1 px-2.5 text-right text-rose-700">
                        Denda Keterlambatan
                      </td>
                      <td className="py-1 px-2.5 text-right font-medium text-rose-700 tabular-nums">
                        + {formatRupiah(invoice.penaltyFee)}
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-300 font-semibold text-slate-900 bg-slate-50/70">
                    <td colSpan={3} className="py-1.5 px-2.5 text-right">
                      Total Tagihan
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-bold tabular-nums">
                      {formatRupiah(invoice.totalAmount)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={3} className="py-1 px-2.5 text-right text-emerald-700">
                      Sudah Dibayar
                    </td>
                    <td className="py-1 px-2.5 text-right font-medium text-emerald-700 tabular-nums">
                      {formatRupiah(invoice.paidAmount)}
                    </td>
                  </tr>
                  <tr className="border-t border-slate-400 font-bold text-slate-900 bg-slate-100/80">
                    <td colSpan={3} className="py-1.5 px-2.5 text-right">
                      Sisa Tagihan Harus Dibayar
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-slate-950 tabular-nums">
                      {formatRupiah(invoice.remainingAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
              <p className="text-[10px] text-slate-500 mt-1.5 italic">
                Terbilang: &ldquo;{terbilang(invoice.totalAmount)}&rdquo;
              </p>
            </div>

            {/* 3. REKENING & METODE PEMBAYARAN RESMI */}
            {paymentMethods.length > 0 && (
              <div className="mb-6 break-inside-avoid">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 mb-1.5">
                  3. REKENING &amp; METODE PEMBAYARAN RESMI
                </h3>
                <table className="w-full border-collapse border-t border-b border-slate-400 text-[11px] bg-white">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                      <th className="py-1.5 px-2.5 text-left font-semibold w-10">No</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold">Saluran Pembayaran</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold">Nomor Rekening / ID</th>
                      <th className="py-1.5 px-2.5 text-left font-semibold">Atas Nama</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-200">
                    {paymentMethods.map((pm: any, idx: number) => (
                      <tr key={pm.id || idx}>
                        <td className="py-1.5 px-2.5 text-slate-600 tabular-nums">{idx + 1}</td>
                        <td className="py-1.5 px-2.5 font-medium text-slate-800">{pm.name}</td>
                        <td className="py-1.5 px-2.5 font-mono font-semibold text-slate-900">
                          {pm.accountNumber || '-'}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-700">{pm.accountHolder || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {tenant?.invoiceFooter && (
                  <p className="text-[10px] text-slate-500 mt-1.5">{tenant.invoiceFooter}</p>
                )}
              </div>
            )}

            {/* Blok Tanda Tangan & Keterangan Dokumen (Selaras dengan Laporan Keuangan) */}
            <div className="mt-10 pt-4 border-t border-slate-200 flex items-end justify-between gap-6 break-inside-avoid">
              <div className="text-[10px] text-slate-500 max-w-sm leading-relaxed">
                <div>
                  Dokumen ini diterbitkan secara elektronik oleh sistem penagihan{' '}
                  <strong>{tenant?.name || 'NekoBill ISP'}</strong> dan berlaku sah tanpa tanda tangan basah.
                </div>
                {tenant?.invoiceHeader && (
                  <div className="mt-1 text-slate-600">{tenant.invoiceHeader}</div>
                )}
              </div>

              <div className="text-center w-48 shrink-0">
                <div className="text-[11px] text-slate-600 mb-14">Bagian Keuangan &amp; Billing,</div>
                <div className="border-t border-slate-700 pt-1.5 font-semibold text-[11px] text-slate-900">
                  {tenant?.name || 'Admin Billing ISP'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
