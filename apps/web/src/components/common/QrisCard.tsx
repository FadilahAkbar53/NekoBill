import React, { useState } from 'react';
import { Download, QrCode, RefreshCw, Sparkles } from 'lucide-react';

/**
 * Forces browser download of a QR image (supports Cloudinary fl_attachment fallback + Blob fetch)
 */
export async function downloadQrisImage(url: string, filenameBase = 'qris-pembayaran') {
  if (!url) return;
  const safeBase =
    filenameBase
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '') || 'qris-pembayaran';

  const extMatch = url.match(/\.(png|jpg|jpeg|webp)(?:\?|$)/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'png';
  const filename = `${safeBase}.${ext}`;

  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) throw new Error('Fetch failed');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  } catch {
    // Cloudinary attachment fallback if CORS fetch fails
    let downloadHref = url;
    if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
      downloadHref = url.replace('/upload/', `/upload/fl_attachment:${safeBase}/`);
    }
    const link = document.createElement('a');
    link.href = downloadHref;
    link.download = filename;
    link.target = '_blank';
    link.rel = 'noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}

interface HybridQrisPreviewProps {
  staticQrUrl?: string | null;
  dynamicQrUrl?: string | null;
  packageName?: string | null;
  methodName?: string | null;
  variant?: 'adaptive' | 'portal-light';
}

export const HybridQrisPreview: React.FC<HybridQrisPreviewProps> = ({
  staticQrUrl,
  dynamicQrUrl,
  packageName,
  methodName,
  variant = 'adaptive'
}) => {
  const hasDynamic = Boolean(dynamicQrUrl && dynamicQrUrl.trim());
  const hasStatic = Boolean(staticQrUrl && staticQrUrl.trim());
  const [preferStaticBackup, setPreferStaticBackup] = useState(false);

  if (!hasDynamic && !hasStatic) {
    return (
      <div
        className={`p-3 rounded-xl border text-[11px] flex items-center gap-2 ${
          variant === 'portal-light'
            ? 'bg-amber-50 border-amber-200 text-amber-800'
            : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
        }`}
      >
        <QrCode className="h-4 w-4 flex-shrink-0" />
        <span>Gambar QRIS belum tersedia untuk metode atau paket ini.</span>
      </div>
    );
  }

  const showingDynamic = hasDynamic && !(hasStatic && preferStaticBackup);
  const activeQrUrl = showingDynamic ? dynamicQrUrl! : staticQrUrl!;
  const downloadLabel = showingDynamic
    ? `qris-dinamis-${packageName || 'paket'}`
    : `qris-statis-${methodName || 'pembayaran'}`;

  const isLightPortal = variant === 'portal-light';

  return (
    <div
      className={`rounded-xl border p-3.5 space-y-3 ${
        isLightPortal
          ? 'bg-white border-slate-200'
          : 'bg-white dark:bg-[#1D1D1D] border-neutral-200 dark:border-neutral-700'
      }`}
    >
      {/* Mode Badge & Fallback Switch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {showingDynamic ? (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              isLightPortal
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>QRIS DINAMIS{packageName ? ` · ${packageName}` : ''}</span>
          </span>
        ) : (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              isLightPortal
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : 'bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
            }`}
          >
            <QrCode className="h-3 w-3" />
            <span>QRIS STATIS (Nominal Sesuai Tagihan)</span>
          </span>
        )}

        {hasDynamic && hasStatic && (
          <button
            type="button"
            onClick={() => setPreferStaticBackup((prev) => !prev)}
            className={`inline-flex items-center gap-1 text-[10px] font-semibold hover:underline cursor-pointer ${
              isLightPortal ? 'text-slate-600' : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            <RefreshCw className="h-3 w-3" />
            <span>
              {showingDynamic ? 'Pakai QRIS Statis (Backup)' : 'Kembali ke QRIS Dinamis Paket'}
            </span>
          </button>
        )}
      </div>

      {/* White Scannable QR Frame */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="bg-white p-2.5 rounded-xl border border-neutral-200 shadow-xs">
          <img
            src={activeQrUrl}
            alt={showingDynamic ? 'QRIS Dinamis Paket' : 'QRIS Statis Pembayaran'}
            className="w-44 h-44 sm:w-48 sm:h-48 object-contain mx-auto"
          />
        </div>

        <p
          className={`text-[11px] text-center leading-relaxed ${
            isLightPortal ? 'text-slate-500' : 'text-neutral-600 dark:text-neutral-400'
          }`}
        >
          {showingDynamic
            ? 'Scan atau download QRIS Dinamis khusus paket layanan ini menggunakan mobile banking / e-wallet Anda.'
            : 'Scan atau download QRIS Statis ini lalu masukkan nominal transfer tepat sesuai total tagihan.'}
        </p>

        <button
          type="button"
          onClick={() => downloadQrisImage(activeQrUrl, downloadLabel)}
          className="w-full py-2 px-3 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download Gambar QRIS</span>
        </button>
      </div>
    </div>
  );
};
