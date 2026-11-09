import React from 'react';
import {
  Printer,
  X,
  Share2,
  Building2,
  CheckCircle2,
  AlertCircle,
  Clock,
  ExternalLink
} from 'lucide-react';
import { formatRupiah, formatDateIndo, terbilang } from '../../lib/format';

interface InvoicePrintModalProps {
  invoice: any;
  onClose: () => void;
}

export const InvoicePrintModal: React.FC<InvoicePrintModalProps> = ({ invoice, onClose }) => {
  if (!invoice) return null;

  const tenant = invoice.tenant || {};
  const customer = invoice.customer || {};
  const items = invoice.items || [];
  const paymentMethods = tenant.paymentMethods || [];

  const isPaid = invoice.status === 'PAID';
  const isOverdue = invoice.status === 'OVERDUE' || new Date(invoice.dueDate) < new Date();

  // WhatsApp Message Generator
  const handleShareWhatsApp = () => {
    const phone = customer.phone ? customer.phone.replace(/[^0-9]/g, '') : '';
    const cleanPhone = phone.startsWith('0') ? '62' + phone.slice(1) : phone;

    const message = `Halo Bapak/Ibu *${customer.fullName}* (${customer.customerNumber}),%0A%0A` +
      `Berikut adalah rincian tagihan internet Anda dari *${tenant.name || 'Penyedia Layanan Internet'}*:%0A` +
      `---------------------------------------%0A` +
      `📄 *No. Invoice:* ${invoice.invoiceNumber}%0A` +
      `🗓️ *Periode:* ${invoice.billingPeriod}%0A` +
      `📦 *Paket:* ${invoice.packageNameSnap || customer.activeService?.packageName || 'Layanan Internet'}%0A` +
      `💰 *Total Tagihan:* ${formatRupiah(invoice.totalAmount)}%0A` +
      `💳 *Sisa Pembayaran:* ${formatRupiah(invoice.remainingAmount)}%0A` +
      `⏰ *Jatuh Tempo:* ${formatDateIndo(invoice.dueDate)}%0A` +
      `📌 *Status:* ${isPaid ? 'LUNAS ✅' : 'BELUM LUNAS ⚠️'}%0A` +
      `---------------------------------------%0A` +
      (paymentMethods.length > 0
        ? `*Rekening Pembayaran:*%0A` +
          paymentMethods
            .slice(0, 3)
            .map((pm: any) => `• ${pm.name}: ${pm.accountNumber || '-'} a/n ${pm.accountHolder || '-'}`)
            .join('%0A') +
          `%0A%0A`
        : '') +
      `Mohon lakukan pembayaran sebelum jatuh tempo. Terima kasih! 🙏`;

    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${message}`
      : `https://wa.me/?text=${message}`;

    window.open(waUrl, '_blank');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      {/* Modal Container */}
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top Control Bar (Screen only, hidden on print) */}
        <div className="no-print p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400">
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold flex items-center gap-2">
                <span>Cetak / Ekspor Invoice</span>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-sky-300 border border-slate-700">
                  {invoice.invoiceNumber}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Format standar cetak A4 beresolusi tinggi dengan kop surat resmi ISP
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShareWhatsApp}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all"
              title="Kirim detail invoice ke WhatsApp Pelanggan"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Kirim ke WhatsApp</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all"
              title="Cetak langsung atau simpan sebagai PDF"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak / Simpan PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all"
              title="Tutup"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Document Preview Area */}
        <div className="p-4 sm:p-8 overflow-y-auto bg-slate-100 flex justify-center">
          {/* Printable Document Box (Target for @media print) */}
          <div
            id="printable-document"
            className="w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 p-8 sm:p-12 shadow-md rounded-lg flex flex-col justify-between text-xs"
            style={{ boxSizing: 'border-box' }}
          >
            <div>
              {/* Kop Surat Header */}
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-6 mb-6">
                <div className="flex items-center gap-4">
                  {tenant.logoUrl ? (
                    <img
                      src={tenant.logoUrl}
                      alt={tenant.name || 'Logo ISP'}
                      className="h-16 w-16 object-contain rounded-lg border border-slate-200"
                    />
                  ) : (
                    <div className="h-16 w-16 rounded-xl bg-sky-600 text-white flex items-center justify-center font-extrabold text-2xl shadow-sm">
                      <Building2 className="h-9 w-9 text-white" />
                    </div>
                  )}

                  <div>
                    <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
                      {tenant.name || 'PENYEDIA LAYANAN INTERNET FTTH'}
                    </h1>
                    <p className="text-slate-600 text-xs mt-0.5 max-w-sm leading-relaxed">
                      {tenant.address || 'Alamat Kantor Layanan ISP'}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 mt-1 font-medium">
                      <span>Telp/WA: {tenant.phone || '-'}</span>
                      <span>Email: {tenant.email || '-'}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="inline-block px-3 py-1 bg-slate-900 text-white font-extrabold text-sm uppercase tracking-wider rounded-md">
                    INVOICE TAGIHAN
                  </div>
                  <div className="font-mono font-bold text-sm text-sky-800 mt-2">
                    {invoice.invoiceNumber}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Periode: <strong className="text-slate-800">{invoice.billingPeriod}</strong>
                  </div>
                </div>
              </div>

              {/* Status Banner / Stamp */}
              <div className="flex items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-200 mb-6">
                <div>
                  <span className="text-slate-500 text-[11px] block">Tanggal Terbit</span>
                  <strong className="text-slate-900 text-xs">
                    {formatDateIndo(invoice.issueDate)}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-500 text-[11px] block">Jatuh Tempo</span>
                  <strong className={`text-xs ${isOverdue && !isPaid ? 'text-rose-600 font-extrabold' : 'text-slate-900'}`}>
                    {formatDateIndo(invoice.dueDate)}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-500 text-[11px] block">Status Pembayaran</span>
                  {isPaid ? (
                    <span className="inline-flex items-center gap-1 font-extrabold text-xs text-emerald-700 bg-emerald-100 border border-emerald-300 px-3 py-0.5 rounded-full uppercase tracking-wider">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      LUNAS
                    </span>
                  ) : isOverdue ? (
                    <span className="inline-flex items-center gap-1 font-extrabold text-xs text-rose-700 bg-rose-100 border border-rose-300 px-3 py-0.5 rounded-full uppercase tracking-wider">
                      <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                      JATUH TEMPO
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-extrabold text-xs text-amber-700 bg-amber-100 border border-amber-300 px-3 py-0.5 rounded-full uppercase tracking-wider">
                      <Clock className="h-3.5 w-3.5 text-amber-600" />
                      BELUM LUNAS
                    </span>
                  )}
                </div>
              </div>

              {/* Customer & Service Info Grid */}
              <div className="grid grid-cols-2 gap-6 mb-6">
                <div className="border border-slate-200 rounded-xl p-4 bg-white">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                    Ditujukan Kepada Pelanggan:
                  </span>
                  <div className="text-sm font-extrabold text-slate-900">{customer.fullName}</div>
                  <div className="font-mono text-xs font-semibold text-sky-700 mt-0.5">
                    ID: {customer.customerNumber}
                  </div>
                  <div className="text-xs text-slate-600 mt-2 leading-relaxed">
                    {customer.installationAddress || '-'}
                    {customer.village ? `, Ds. ${customer.village}` : ''}
                    {customer.district ? `, Kec. ${customer.district}` : ''}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    WhatsApp/Telp: <strong>{customer.phone || '-'}</strong>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 bg-white flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                      Rincian Layanan Internet FTTH:
                    </span>
                    <div className="text-sm font-extrabold text-slate-900">
                      {invoice.packageNameSnap || customer.activeService?.packageName || 'Paket Internet FTTH'}
                    </div>
                    <div className="text-xs text-slate-600 mt-1">
                      Kategori: <strong>WiFi Rumah (Broadband Unlimited)</strong>
                    </div>
                  </div>
                  <div className="pt-2 text-[11px] text-slate-500 border-t border-slate-100">
                    Koneksi: Fiber To The Home (FTTH) PPPoE
                  </div>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="mb-6">
                <div className="font-bold text-xs text-slate-900 mb-2 uppercase tracking-wider">
                  Rincian Komponen Biaya:
                </div>
                <div className="border border-slate-300 rounded-xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 text-xs">
                      <tr>
                        <th className="py-2.5 px-3 w-10 text-center">No</th>
                        <th className="py-2.5 px-3">Deskripsi / Komponen Biaya</th>
                        <th className="py-2.5 px-3 w-32 text-center">Periode</th>
                        <th className="py-2.5 px-3 w-36 text-right">Jumlah</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {items.length > 0 ? (
                        items.map((item: any, idx: number) => (
                          <tr key={item.id || idx}>
                            <td className="py-2.5 px-3 text-center text-slate-500 font-mono">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-medium text-slate-800">{item.description}</td>
                            <td className="py-2.5 px-3 text-center font-mono text-slate-600">{invoice.billingPeriod}</td>
                            <td className="py-2.5 px-3 text-right font-bold font-mono text-slate-900">
                              {formatRupiah(item.amount)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="py-2.5 px-3 text-center text-slate-500 font-mono">1</td>
                          <td className="py-2.5 px-3 font-medium text-slate-800">
                            Langganan {invoice.packageNameSnap || 'Paket Internet'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-slate-600">{invoice.billingPeriod}</td>
                          <td className="py-2.5 px-3 text-right font-bold font-mono text-slate-900">
                            {formatRupiah(invoice.totalAmount)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Total Calculation & Terbilang */}
              <div className="grid grid-cols-2 gap-6 mb-6">
                {/* Terbilang Box */}
                <div className="border border-slate-200 bg-slate-50 p-4 rounded-xl flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Jumlah Terbilang:
                    </span>
                    <p className="text-xs font-semibold text-slate-800 italic leading-relaxed">
                      "{terbilang(invoice.totalAmount)}"
                    </p>
                  </div>
                  {tenant.invoiceFooter && (
                    <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-200 mt-2">
                      {tenant.invoiceFooter}
                    </div>
                  )}
                </div>

                {/* Calculation Summary */}
                <div className="border border-slate-300 rounded-xl p-4 bg-white space-y-2">
                  <div className="flex justify-between text-slate-600 text-xs">
                    <span>Subtotal Tagihan:</span>
                    <span className="font-mono font-semibold">{formatRupiah(invoice.subtotal || invoice.totalAmount)}</span>
                  </div>
                  {invoice.discount > 0 && (
                    <div className="flex justify-between text-emerald-600 text-xs">
                      <span>Potongan / Diskon:</span>
                      <span className="font-mono font-semibold">- {formatRupiah(invoice.discount)}</span>
                    </div>
                  )}
                  {invoice.taxAmount > 0 && (
                    <div className="flex justify-between text-slate-600 text-xs">
                      <span>PPN:</span>
                      <span className="font-mono font-semibold">+ {formatRupiah(invoice.taxAmount)}</span>
                    </div>
                  )}
                  {invoice.penaltyFee > 0 && (
                    <div className="flex justify-between text-rose-600 text-xs">
                      <span>Denda Keterlambatan:</span>
                      <span className="font-mono font-semibold">+ {formatRupiah(invoice.penaltyFee)}</span>
                    </div>
                  )}

                  <div className="border-t border-slate-300 pt-2 flex justify-between items-center text-sm">
                    <span className="font-extrabold text-slate-900">Total Tagihan:</span>
                    <span className="font-extrabold font-mono text-slate-900 text-base">
                      {formatRupiah(invoice.totalAmount)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-xs text-emerald-700">
                    <span>Sudah Dibayar:</span>
                    <span className="font-bold font-mono">{formatRupiah(invoice.paidAmount)}</span>
                  </div>

                  <div className="border-t-2 border-dashed border-rose-300 pt-2 flex justify-between items-center text-sm font-black text-rose-600 bg-rose-50 px-2.5 py-1.5 rounded-lg">
                    <span>Sisa Tagihan:</span>
                    <span className="font-mono text-base">{formatRupiah(invoice.remainingAmount)}</span>
                  </div>
                </div>
              </div>

              {/* Payment Methods Box */}
              {paymentMethods.length > 0 && (
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 mb-6">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block mb-2">
                    Metode & Rekening Pembayaran Resmi:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {paymentMethods.map((pm: any) => (
                      <div key={pm.id} className="p-2.5 bg-white rounded-lg border border-slate-200 text-xs">
                        <div className="font-bold text-slate-900">{pm.name}</div>
                        {pm.accountNumber && (
                          <div className="font-mono font-bold text-sky-800 text-sm mt-0.5 select-all">
                            {pm.accountNumber}
                          </div>
                        )}
                        {pm.accountHolder && (
                          <div className="text-[11px] text-slate-500">a/n {pm.accountHolder}</div>
                        )}
                        {pm.instructions && (
                          <div className="text-[10px] text-slate-400 mt-1 italic">{pm.instructions}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Signature & Stamp */}
            <div className="pt-6 border-t border-slate-200 flex items-end justify-between">
              <div className="text-[10px] text-slate-400 max-w-sm">
                * Dokumen ini dibuat secara elektronik oleh sistem billing <strong>NekoBill</strong> dan sah tanpa tanda tangan basah.
              </div>

              <div className="text-center w-48">
                <div className="text-[11px] text-slate-600 mb-12">
                  Bagian Keuangan & Billing,
                </div>
                <div className="font-bold text-xs text-slate-900 border-t border-slate-400 pt-1">
                  {tenant.name || 'Admin Billing ISP'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

