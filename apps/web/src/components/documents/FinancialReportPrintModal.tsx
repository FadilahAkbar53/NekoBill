import React from 'react';
import {
  Printer,
  X,
  Building2,
  TrendingUp,
  Receipt,
  Wallet,
  Layers,
  UserCheck,
  AlertTriangle
} from 'lucide-react';
import { formatRupiah, formatDateIndo } from '../../lib/format';

interface FinancialReportPrintModalProps {
  reportData: any;
  agingData: any;
  cashierData: any;
  tenant: any;
  staffUser: any;
  startDate: string;
  endDate: string;
  onClose: () => void;
}

export const FinancialReportPrintModal: React.FC<FinancialReportPrintModalProps> = ({
  reportData,
  agingData,
  cashierData,
  tenant,
  staffUser,
  startDate,
  endDate,
  onClose
}) => {
  if (!reportData) return null;

  const summary = reportData.summary || {};
  const methods = reportData.paymentMethodsBreakdown || [];
  const packages = reportData.packagesBreakdown || [];
  const cashiers = cashierData?.cashiers || [];
  const agingBuckets = agingData?.buckets || {};

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      {/* Modal Container */}
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top Action Bar (Screen Only, Hidden on Print) */}
        <div className="no-print p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 flex-shrink-0">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-sky-400" />
            <h2 className="text-base font-bold">Pratinjau Cetak Laporan Keuangan</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white text-sm font-semibold rounded-xl shadow-md transition-all cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Document Preview Area */}
        <div className="p-4 sm:p-8 overflow-y-auto bg-slate-100 flex justify-center">
          {/* Target for @media print */}
          <div
            id="printable-document"
            className="w-full max-w-[210mm] bg-white text-slate-900 p-8 sm:p-10 shadow-md rounded-lg flex flex-col text-xs"
            style={{ boxSizing: 'border-box' }}
          >
            {/* Kop Surat Header */}
            <div className="flex items-start justify-between border-b-2 border-slate-800 pb-5 mb-5">
              <div className="flex items-center gap-4">
                {tenant?.logoUrl ? (
                  <img
                    src={tenant.logoUrl}
                    alt={tenant?.name}
                    className="h-16 w-16 object-contain rounded-lg border border-slate-200"
                  />
                ) : (
                  <div className="h-16 w-16 rounded-xl bg-sky-700 flex items-center justify-center text-white shadow-sm flex-shrink-0">
                    <Building2 className="h-9 w-9" />
                  </div>
                )}
                <div>
                  <h1 className="text-xl font-extrabold text-slate-900 uppercase tracking-tight">
                    {tenant?.name || 'ISP Billing FTTH'}
                  </h1>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {tenant?.address || 'Jl. Raya Telekomunikasi No. 12, Jawa Barat'}
                  </p>
                  <p className="text-xs text-slate-600">
                    Telp / WA: {tenant?.phone || '0812-3456-7890'} | Email: {tenant?.email || 'admin@ispnet.id'}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="inline-block px-3 py-1 bg-sky-100 text-sky-800 text-[11px] font-bold rounded-lg uppercase tracking-wider border border-sky-200 mb-1">
                  Laporan Keuangan
                </span>
                <p className="text-xs text-slate-500 font-mono">
                  Cetak: {formatDateIndo(new Date(), true)}
                </p>
              </div>
            </div>

            {/* Judul Laporan & Periode */}
            <div className="text-center mb-5">
              <h2 className="text-lg font-bold text-slate-900 uppercase tracking-wide">
                Rekapitulasi Arus Kas & Kinerja Keuangan
              </h2>
              <p className="text-xs text-slate-600 font-medium mt-0.5">
                Periode:{' '}
                <span className="font-bold text-slate-900">
                  {formatDateIndo(startDate)} s/d {formatDateIndo(endDate)}
                </span>
              </p>
            </div>

            {/* 1. Ringkasan Eksekutif Finansial */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                <Receipt className="h-4 w-4 text-sky-600" />
                <span>1. Ringkasan Eksekutif Finansial</span>
              </h3>
              <div className="grid grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Omset (Kas Masuk)</span>
                  <span className="text-base font-extrabold text-emerald-700 block mt-0.5">
                    {formatRupiah(summary.totalRevenue)}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    {summary.totalTransactions || 0} Transaksi Lunas
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Tagihan Terbit</span>
                  <span className="text-base font-extrabold text-slate-800 block mt-0.5">
                    {formatRupiah(summary.totalInvoiced)}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    {summary.totalInvoicesCount || 0} Lembar Tagihan
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Sisa Piutang Berjalan</span>
                  <span className="text-base font-extrabold text-rose-700 block mt-0.5">
                    {formatRupiah(summary.totalRemainingInvoiced)}
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    {summary.totalUnpaidInvoicesCount || 0} Belum Lunas
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Tingkat Penagihan</span>
                  <span className="text-base font-extrabold text-sky-700 block mt-0.5">
                    {summary.collectionRate || 0}%
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    {summary.totalPaidInvoicesCount || 0} Invoice Terbayar
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Rincian Penerimaan Berdasarkan Metode Pembayaran */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-emerald-600" />
                <span>2. Rincian Penerimaan Berdasarkan Metode Pembayaran</span>
              </h3>
              <table className="w-full text-left border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold">
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-10">No</th>
                    <th className="border border-slate-200 px-3 py-1.5">Metode Pembayaran</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-28">Jml Transaksi</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-right w-44">Total Nominal Masuk</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-20">Porsi (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {methods.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="border border-slate-200 text-center py-2.5 text-slate-500">
                        Tidak ada transaksi pembayaran pada periode ini
                      </td>
                    </tr>
                  ) : (
                    methods.map((m: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="border border-slate-200 px-3 py-1.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="border border-slate-200 px-3 py-1.5 font-semibold text-slate-800">{m.name}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-center">{m.count}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-right font-semibold text-slate-900">{formatRupiah(m.totalAmount)}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-center font-bold text-sky-700">{m.percentage}%</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100/80 font-bold text-slate-900">
                    <td colSpan={2} className="border border-slate-200 px-3 py-1.5 text-center">TOTAL PENERIMAAN</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{summary.totalTransactions || 0}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-right text-emerald-800">{formatRupiah(summary.totalRevenue)}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">100%</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* 3. Penerimaan Per Paket Internet */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-sky-600" />
                <span>3. Rincian Penerimaan Berdasarkan Paket Internet</span>
              </h3>
              <table className="w-full text-left border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold">
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-10">No</th>
                    <th className="border border-slate-200 px-3 py-1.5">Nama Paket Layanan</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-28">Jml Transaksi</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-right w-44">Total Nominal (Rp)</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-20">Porsi (%)</th>
                  </tr>
                </thead>
                <tbody>
                  {packages.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="border border-slate-200 text-center py-2.5 text-slate-500">
                        Tidak ada transaksi per paket pada periode ini
                      </td>
                    </tr>
                  ) : (
                    packages.map((pkg: any, idx: number) => (
                      <tr key={idx}>
                        <td className="border border-slate-200 px-3 py-1.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-slate-800 font-medium">{pkg.packageName}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-center text-slate-600">{pkg.count}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-right font-semibold">{formatRupiah(pkg.totalAmount)}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-center font-bold text-sky-700">{pkg.percentage}%</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* 4. Rekapitulasi Kasir & Penerimaan Kas Fisik */}
            <div className="mb-5 break-inside-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                <UserCheck className="h-4 w-4 text-emerald-600" />
                <span>4. Rekapitulasi Kasir & Penerimaan Kas Fisik</span>
              </h3>
              <table className="w-full text-left border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold">
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-10">No</th>
                    <th className="border border-slate-200 px-3 py-1.5">Nama Petugas Kasir / Verifikator</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-24">Jml Trx</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-right w-36">Fisik Tunai (Cash)</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-right w-36">Non-Tunai (Bank/QRIS)</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-right w-36">Total Diterima</th>
                  </tr>
                </thead>
                <tbody>
                  {cashiers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="border border-slate-200 text-center py-2 text-slate-500">
                        Belum ada data kasir yang memproses pembayaran pada periode ini
                      </td>
                    </tr>
                  ) : (
                    cashiers.map((c: any, idx: number) => (
                      <tr key={idx}>
                        <td className="border border-slate-200 px-3 py-1.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="border border-slate-200 px-3 py-1.5 font-semibold text-slate-800">{c.cashierName}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-center">{c.transactionCount}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-right font-medium text-emerald-700">{formatRupiah(c.cashAmount)}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-right font-medium text-sky-700">{formatRupiah(c.transferAmount + (c.qrisAmount || 0))}</td>
                        <td className="border border-slate-200 px-3 py-1.5 text-right font-bold text-slate-900">{formatRupiah(c.totalAmount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* 5. Analisis Umur Piutang (Aging AR) - Tabel Penuh di Bagian Bawah */}
            <div className="mb-7 break-inside-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>5. Analisis Umur Piutang (Aging Accounts Receivable)</span>
              </h3>
              <table className="w-full text-left border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold">
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-10">No</th>
                    <th className="border border-slate-200 px-3 py-1.5">Kategori Umur Tunggakan</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-28">Jumlah Tagihan</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-right w-44">Total Nominal Piutang</th>
                    <th className="border border-slate-200 px-3 py-1.5 text-center w-20">Porsi (%)</th>
                    <th className="border border-slate-200 px-3 py-1.5">Keterangan / Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-200 px-3 py-1.5 text-center text-slate-500">1</td>
                    <td className="border border-slate-200 px-3 py-1.5 font-medium text-slate-800">Lancar (s/d Jatuh Tempo)</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{agingBuckets?.current?.count || 0}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-right font-semibold text-slate-700">{formatRupiah(agingBuckets?.current?.totalAmount)}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{agingBuckets?.current?.percentage || 0}%</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-emerald-700 font-medium">Tagihan periode berjalan</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-200 px-3 py-1.5 text-center text-slate-500">2</td>
                    <td className="border border-slate-200 px-3 py-1.5 font-medium text-amber-900">Tunggakan 1 – 30 Hari</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{agingBuckets?.days1_30?.count || 0}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-right font-semibold text-amber-800">{formatRupiah(agingBuckets?.days1_30?.totalAmount)}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{agingBuckets?.days1_30?.percentage || 0}%</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-amber-800 font-medium">Peringatan awal / follow-up WA</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-200 px-3 py-1.5 text-center text-slate-500">3</td>
                    <td className="border border-slate-200 px-3 py-1.5 font-medium text-orange-900">Tunggakan 31 – 60 Hari</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{agingBuckets?.days31_60?.count || 0}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-right font-semibold text-orange-800">{formatRupiah(agingBuckets?.days31_60?.totalAmount)}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{agingBuckets?.days31_60?.percentage || 0}%</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-orange-800 font-medium">Isolasi layanan aktif</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-200 px-3 py-1.5 text-center text-slate-500">4</td>
                    <td className="border border-slate-200 px-3 py-1.5 font-bold text-rose-900">Tunggakan &gt; 60 Hari (Macet)</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{agingBuckets?.daysOver60?.count || 0}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-right font-bold text-rose-800">{formatRupiah(agingBuckets?.daysOver60?.totalAmount)}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center font-bold text-rose-700">{agingBuckets?.daysOver60?.percentage || 0}%</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-rose-700 font-bold">Penarikan perangkat / pemutusan</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100/80 font-bold text-slate-900">
                    <td colSpan={2} className="border border-slate-200 px-3 py-1.5 text-center">TOTAL PIUTANG BELUM TERTAGIH</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">{agingData?.totalUnpaidCount || 0}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-right text-rose-700">{formatRupiah(agingData?.grandTotalOutstanding || summary.totalRemainingInvoiced)}</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-center">100%</td>
                    <td className="border border-slate-200 px-3 py-1.5 text-slate-500 text-[11px] font-normal">Per tanggal cetak</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Signature & Sign-Off Section */}
            <div className="grid grid-cols-2 gap-10 pt-4 border-t border-slate-200 text-center text-xs break-inside-avoid">
              <div>
                <p className="text-slate-500 mb-1">Dibuat Oleh,</p>
                <p className="font-semibold text-slate-700 mb-14">Kasir / Admin Keuangan</p>
                <div className="w-48 mx-auto border-b border-slate-400 pb-1 font-bold text-slate-900">
                  ( {staffUser?.fullName || 'Petugas Kasir'} )
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">Tanggal: {formatDateIndo(new Date())}</p>
              </div>

              <div>
                <p className="text-slate-500 mb-1">Disahkan Oleh,</p>
                <p className="font-semibold text-slate-700 mb-14">Pimpinan / Direktur ISP</p>
                <div className="w-48 mx-auto border-b border-slate-400 pb-1 font-bold text-slate-900">
                  ( {tenant?.ownerName || (tenant?.name ? `Owner ${tenant.name}` : 'Direktur Utama')} )
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">Tanggal: {formatDateIndo(new Date())}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
