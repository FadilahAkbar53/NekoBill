import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Upload,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Info,
  CreditCard,
  X,
  Aperture
} from 'lucide-react';
import { validateSelectedFile } from '../../lib/uploadValidation';
import { KTP_FIELD_LABELS, KtpFieldKey, KtpParsedData, runKtpOcr } from '../../lib/ktpOcr';

interface ExistingKtpValues {
  nik: string;
  fullName: string;
  address: string;
  rtRw: string;
  village: string;
  district: string;
}

interface KtpCaptureUploadProps {
  ispName: string;
  applicantName: string;
  existingValues: ExistingKtpValues;
  selectedFile: File | null;
  onFileChange: (file: File | null) => void;
  onOcrDetected: (detected: KtpParsedData) => void;
}

interface OcrBannerState {
  mode: 'idle' | 'skipped' | 'done' | 'error';
  filled: KtpFieldKey[];
  keptExisting: KtpFieldKey[];
  notDetected: KtpFieldKey[];
  lowConfidence: KtpFieldKey[];
  overallConfidence: number | null;
  rawText: string;
  message?: string;
}

function slugPreview(val: string, fallback: string): string {
  const cleaned = String(val || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 36);
  return cleaned || fallback;
}

export const KtpCaptureUpload: React.FC<KtpCaptureUploadProps> = ({
  ispName,
  applicantName,
  existingValues,
  selectedFile,
  onFileChange,
  onOcrDetected
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState('');
  const [banner, setBanner] = useState<OcrBannerState>({
    mode: 'idle',
    filled: [],
    keptExisting: [],
    notDetected: [],
    lowConfidence: [],
    overallConfidence: null,
    rawText: ''
  });

  // Webcam modal state
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Sync object URL preview cleanly
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      setBanner({
        mode: 'idle',
        filled: [],
        keptExisting: [],
        notDetected: [],
        lowConfidence: [],
        overallConfidence: null,
        rawText: ''
      });
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  // Stop webcam stream on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleOpenCamera = async () => {
    setFileError(null);
    setCameraError(null);

    const canUseGetUserMedia =
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

    if (!canUseGetUserMedia) {
      mobileCameraInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });
      streamRef.current = stream;
      setShowCameraModal(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      // Fall back gracefully to native file/camera picker if permission denied or no webcam
      mobileCameraInputRef.current?.click();
    }
  };

  const handleCloseCamera = () => {
    stopCameraStream();
    setShowCameraModal(false);
    setCameraError(null);
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) {
      setCameraError('Kamera belum siap. Silakan coba sesaat lagi.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Gagal menangkap gambar dari kamera.');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Gagal mengonversi hasil jepretan kamera.');
          return;
        }
        const captured = new File([blob], `ktp-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg'
        });
        handleCloseCamera();
        void processSelectedFile(captured);
      },
      'image/jpeg',
      0.92
    );
  };

  const processSelectedFile = async (file: File) => {
    setFileError(null);
    const errMsg = validateSelectedFile('CUSTOMER_KTP', file);
    if (errMsg) {
      setFileError(errMsg);
      return;
    }

    onFileChange(file);

    // Determine which OCR-target fields are ALREADY filled by the user
    const allKeys: KtpFieldKey[] = ['fullName', 'nik', 'address', 'rtRw', 'village', 'district'];
    const alreadyFilled = allKeys.filter((k) => Boolean(existingValues[k]?.trim()));
    const emptyKeys = allKeys.filter((k) => !existingValues[k]?.trim());

    // Skip OCR entirely if all target data is already filled
    if (emptyKeys.length === 0) {
      setBanner({
        mode: 'skipped',
        filled: [],
        keptExisting: alreadyFilled,
        notDetected: [],
        lowConfidence: [],
        overallConfidence: null,
        rawText: '',
        message: 'Data KTP sudah terisi lengkap — pelacakan OCR dilewati otomatis.'
      });
      return;
    }

    setIsScanning(true);
    setOcrProgress(5);
    setOcrStatus('Menyiapkan pemindaian KTP...');
    setBanner({
      mode: 'idle',
      filled: [],
      keptExisting: [],
      notDetected: [],
      lowConfidence: [],
      overallConfidence: null,
      rawText: ''
    });

    try {
      const result = await runKtpOcr(file, (pct, status) => {
        setOcrProgress(pct);
        setOcrStatus(status);
      });

      const toFill: KtpParsedData = {};
      const filledKeys: KtpFieldKey[] = [];
      const notDetectedEmptyKeys: KtpFieldKey[] = [];
      const lowConfEmptyKeys: KtpFieldKey[] = [];

      for (const key of emptyKeys) {
        const val = result.fields[key];
        if (val) {
          toFill[key] = val;
          filledKeys.push(key);
        } else {
          notDetectedEmptyKeys.push(key);
          if (result.lowConfidenceFields.includes(key)) {
            lowConfEmptyKeys.push(key);
          }
        }
      }

      if (result.fields.fullAddress && !existingValues.address?.trim()) {
        toFill.fullAddress = result.fields.fullAddress;
      }

      if (filledKeys.length > 0 || toFill.fullAddress) {
        onOcrDetected(toFill);
      }

      setBanner({
        mode: 'done',
        filled: filledKeys,
        keptExisting: alreadyFilled,
        notDetected: notDetectedEmptyKeys,
        lowConfidence: lowConfEmptyKeys,
        overallConfidence: result.overallConfidence,
        rawText: result.rawText
      });
    } catch {
      setBanner({
        mode: 'error',
        filled: [],
        keptExisting: alreadyFilled,
        notDetected: emptyKeys,
        lowConfidence: [],
        overallConfidence: null,
        rawText: '',
        message: 'Gagal membaca teks dari foto KTP (pastikan foto jelas/terang & koneksi stabil). Silakan isi data secara manual.'
      });
    } finally {
      setIsScanning(false);
    }
  };

  const todayWib = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const extPreview = selectedFile ? selectedFile.name.split('.').pop()?.toLowerCase() || 'jpg' : 'jpg';
  const expectedFileName = `${slugPreview(ispName, 'isp')}_${slugPreview(applicantName, 'nama-pendaftar')}_${todayWib}.${extPreview}`;

  return (
    <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-[#FC4C13] shrink-0" />
          <div>
            <span className="font-bold text-neutral-950 dark:text-neutral-100 block">
              Foto / Scan KTP Pelanggan <span className="font-normal text-neutral-500 dark:text-neutral-400">(Opsional · OCR Otomatis)</span>
            </span>
            <span className="text-[11px] text-neutral-600 dark:text-neutral-400 block">
              JPG, PNG, WEBP · Maks. 3 MB. Jika data masih kosong, sistem akan memindai Nama, NIK & Alamat secara otomatis tanpa menebak data.
            </span>
          </div>
        </div>
      </div>

      {/* Hidden inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void processSelectedFile(f);
        }}
      />
      <input
        ref={mobileCameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void processSelectedFile(f);
        }}
      />

      {/* Action Buttons or Preview */}
      {!selectedFile ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#1D1D1D] hover:border-[#FC4C13] text-neutral-900 dark:text-neutral-100 font-semibold transition-colors cursor-pointer"
          >
            <Upload className="h-4 w-4 text-[#FC4C13]" />
            <span>Upload Foto KTP</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCamera}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#1D1D1D] hover:border-[#FC4C13] text-neutral-900 dark:text-neutral-100 font-semibold transition-colors cursor-pointer"
          >
            <Camera className="h-4 w-4 text-[#FC4C13]" />
            <span>Ambil dari Kamera</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-3 items-start bg-white dark:bg-[#1D1D1D] p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Preview KTP"
              className="w-full sm:w-44 h-28 object-cover rounded-lg border border-neutral-200 dark:border-neutral-700 shrink-0"
            />
          )}
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="font-semibold text-neutral-950 dark:text-white truncate" title={selectedFile.name}>
              {selectedFile.name}
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
              Ukuran: {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
            </div>
            <div className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400 break-all">
              Akan disimpan sebagai: <strong className="text-neutral-800 dark:text-neutral-200">{expectedFileName}</strong>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={isScanning}
                onClick={() => fileInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#262626] hover:border-[#FC4C13] text-[11px] font-semibold text-neutral-900 dark:text-neutral-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Upload className="h-3 w-3" />
                <span>Ganti Foto</span>
              </button>
              <button
                type="button"
                disabled={isScanning}
                onClick={handleOpenCamera}
                className="px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#262626] hover:border-[#FC4C13] text-[11px] font-semibold text-neutral-900 dark:text-neutral-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Camera className="h-3 w-3" />
                <span>Foto Ulang</span>
              </button>
              <button
                type="button"
                disabled={isScanning}
                onClick={() => onFileChange(null)}
                className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Validation Error */}
      {fileError && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center gap-2 text-[11px]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{fileError}</span>
        </div>
      )}

      {/* OCR Scanning Progress */}
      {isScanning && (
        <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-sky-900 dark:text-sky-200">
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{ocrStatus || 'Memindai KTP...'}</span>
            </span>
            <span className="tabular-nums">{ocrProgress}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-sky-100 dark:bg-sky-950 overflow-hidden">
            <div
              className="h-full bg-[#FC4C13] transition-all duration-200"
              style={{ width: `${ocrProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* OCR Result Feedback (Honest, Zero-Hallucination) */}
      {!isScanning && banner.mode === 'skipped' && (
        <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 text-sky-900 dark:text-sky-200 flex items-start gap-2 text-[11px]">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{banner.message}</span>
        </div>
      )}

      {!isScanning && banner.mode === 'error' && (
        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 flex items-start gap-2 text-[11px]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{banner.message}</span>
        </div>
      )}

      {!isScanning && banner.mode === 'done' && (
        <div className="space-y-2">
          {banner.filled.length > 0 && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200 space-y-1.5 text-[11px]">
              <div className="font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Berhasil terdeteksi & diisi otomatis (mohon tetap cek kembali):</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {banner.filled.map((k) => (
                  <span
                    key={k}
                    className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 font-semibold text-[10px]"
                  >
                    ✓ {KTP_FIELD_LABELS[k]}
                  </span>
                ))}
              </div>
            </div>
          )}

          {banner.keptExisting.length > 0 && (
            <div className="p-2 rounded-lg bg-neutral-100 dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 text-[11px] flex items-start gap-1.5">
              <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                Tidak ditimpa (sudah terisi):{' '}
                <strong>{banner.keptExisting.map((k) => KTP_FIELD_LABELS[k]).join(', ')}</strong>.
              </span>
            </div>
          )}

          {banner.notDetected.length > 0 && (
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-1.5 text-[11px]">
              <div className="font-semibold flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>Bagian berikut tidak terdeteksi secara yakin — silakan isi manual:</span>
                </span>
                {banner.overallConfidence !== null && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20">
                    Akurasi OCR: {banner.overallConfidence}%
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {banner.notDetected.map((k) => (
                  <span
                    key={k}
                    className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 border border-amber-200 dark:border-amber-500/40 font-semibold text-[10px]"
                  >
                    {KTP_FIELD_LABELS[k]}
                    {banner.lowConfidence.includes(k) ? ' (keyakinan rendah)' : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {banner.rawText.trim() && (
            <details className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1D1D1D] px-2.5 py-1.5 text-[11px]">
              <summary className="cursor-pointer font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200 select-none">
                Lihat teks mentah hasil scan OCR
              </summary>
              <pre className="mt-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-[10px] font-mono whitespace-pre-wrap break-words text-neutral-700 dark:text-neutral-300 max-h-36 overflow-y-auto">
                {banner.rawText}
              </pre>
            </details>
          )}
        </div>
      )}

      {/* Live Camera Capture Modal via Portal */}
      {showCameraModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#1D1D1D] border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
              <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-neutral-950 dark:text-white">
                  <Camera className="h-4 w-4 text-[#FC4C13]" />
                  <span>Foto KTP Pelanggan</span>
                </div>
                <button
                  type="button"
                  onClick={handleCloseCamera}
                  className="p-1 rounded-lg text-neutral-500 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative bg-black aspect-[4/3] overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {/* KTP aspect-ratio guide frame (85.6mm x 53.98mm ≈ 1.586:1) */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
                  <div className="w-full max-w-[90%] aspect-[1.586/1] border-2 border-[#FC4C13] rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex items-end justify-center pb-2">
                    <span className="text-[11px] font-semibold text-white bg-black/60 px-2.5 py-0.5 rounded-full">
                      Posisikan KTP di dalam bingkai & hindari pantulan cahaya
                    </span>
                  </div>
                </div>
              </div>

              {cameraError && (
                <div className="px-4 py-2 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs">
                  {cameraError}
                </div>
              )}

              <div className="p-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseCamera}
                  className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-[#262626] text-xs font-semibold text-neutral-900 dark:text-neutral-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  className="px-4 py-2 rounded-xl bg-[#FC4C13] hover:bg-[#e0400d] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Aperture className="h-4 w-4" />
                  <span>Ambil Foto</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
