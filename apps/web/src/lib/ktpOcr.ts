export type KtpFieldKey = 'nik' | 'fullName' | 'address' | 'rtRw' | 'village' | 'district';

export const KTP_FIELD_LABELS: Record<KtpFieldKey, string> = {
  nik: 'NIK (14–16 digit)',
  fullName: 'Nama Lengkap',
  address: 'Alamat',
  rtRw: 'RT / RW',
  village: 'Kelurahan / Desa',
  district: 'Kecamatan'
};

export interface KtpParsedData {
  nik?: string;
  fullName?: string;
  address?: string;
  rtRw?: string;
  village?: string;
  district?: string;
  /** Gabungan rapi dari (alamat, RT/RW, Kel/Desa, Kecamatan) yang benar-benar terdeteksi */
  fullAddress?: string;
}

export interface KtpOcrLineEntry {
  text: string;
  confidence: number;
}

export interface KtpOcrResult {
  fields: KtpParsedData;
  detectedFields: KtpFieldKey[];
  missingFields: KtpFieldKey[];
  lowConfidenceFields: KtpFieldKey[];
  overallConfidence: number | null;
  rawText: string;
}

// Minimum Tesseract confidence (0-100) required before accepting a value.
// Any line below this threshold is rejected to prevent OCR hallucination.
const MIN_TEXT_LINE_CONFIDENCE = 65;
const MIN_NIK_LINE_CONFIDENCE = 68;

const VALID_PROVINCE_CODES = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21,
  31, 32, 33, 34, 35, 36,
  51, 52, 53,
  61, 62, 63, 64, 65,
  71, 72, 73, 74, 75, 76,
  81, 82,
  91, 92, 93, 94, 95, 96
]);

const RESERVED_HEADER_WORDS =
  /\b(PROVINSI|KABUPATEN|KOTA|TEMPAT|TGL\s*LAHIR|LAHIR|JENIS\s*KELAMIN|GOL\.?\s*DARAH|AGAMA|STATUS\s*PERKAWINAN|PERKAWINAN|PEKERJAAN|KEWARGANEGARAAN|BERLAKU\s*HINGGA|SEUMUR\s*HIDUP|NIK|LAKI|PEREMPUAN|ISLAM|KRISTEN|KATOLIK|HINDU|BUDDHA|KONGHUCU|KAWIN|BELUM|WNI|WNA|INDONESIA)\b/i;

const NOISE_SYMBOL_PATTERN = /[@#$%^*~=_[\]{}<>?!;\\|]/;

function cleanAfterColon(line: string): string {
  const colonIdx = line.indexOf(':');
  const raw = colonIdx >= 0 ? line.slice(colonIdx + 1) : line;
  return raw.replace(/\s+/g, ' ').trim();
}

function fixDigitLookalikes(token: string): string {
  return token
    .replace(/[OoDQ]/g, '0')
    .replace(/[Il|!]/g, '1')
    .replace(/[Zz]/g, '2')
    .replace(/[Ss]/g, '5')
    .replace(/[G]/g, '6')
    .replace(/[Bb]/g, '8');
}

function isValidIndonesianNik(nik: string): boolean {
  if (!/^\d{14,16}$/.test(nik)) return false;
  const prov = parseInt(nik.slice(0, 2), 10);
  if (!VALID_PROVINCE_CODES.has(prov)) return false;
  const day = parseInt(nik.slice(6, 8), 10);
  const month = parseInt(nik.slice(8, 10), 10);
  // Female birth day is encoded as day + 40 (41..71)
  const validDay = (day >= 1 && day <= 31) || (day >= 41 && day <= 71);
  const validMonth = month >= 1 && month <= 12;
  return validDay && validMonth;
}

function isPlausibleName(val: string): boolean {
  if (!val || val.length < 3 || val.length > 70) return false;
  if (RESERVED_HEADER_WORDS.test(val) || /\b(ALAMAT|KECAMATAN|KELURAHAN|DESA)\b/i.test(val)) return false;
  if (NOISE_SYMBOL_PATTERN.test(val)) return false;
  if (!/^[A-Za-z][A-Za-z\s.'’,-]+$/.test(val)) return false;
  const words = val.split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  // Require at least one real word >= 3 letters (rejects "A B C" noise)
  return words.some((w) => w.replace(/[^A-Za-z]/g, '').length >= 3);
}

function isPlausibleAddress(val: string): boolean {
  if (!val || val.length < 5 || val.length > 100) return false;
  if (RESERVED_HEADER_WORDS.test(val)) return false;
  if (NOISE_SYMBOL_PATTERN.test(val)) return false;
  const nonSpace = val.replace(/\s+/g, '');
  if (nonSpace.length < 4) return false;
  const letterCount = (val.match(/[A-Za-z]/g) || []).length;
  const badChars = (val.match(/[^A-Za-z0-9\s.,/'’\-()]/g) || []).length;
  if (badChars > 0) return false;
  if (letterCount / nonSpace.length < 0.5) return false;
  // Require at least one word with >= 3 consecutive letters (rejects fragmented OCR gibberish)
  return /[A-Za-z]{3,}/.test(val);
}

function isPlausiblePlaceName(val: string): boolean {
  if (!val || val.length < 3 || val.length > 60) return false;
  if (RESERVED_HEADER_WORDS.test(val)) return false;
  if (NOISE_SYMBOL_PATTERN.test(val)) return false;
  if (/^(NIK|NAMA|TEMPAT|ALAMAT|RT|RW|AGAMA|STATUS|PEKERJAAN|BERLAKU|KEL|DESA|KEC)$/i.test(val)) return false;
  if (!/^[A-Za-z][A-Za-z0-9\s.'’\-]+$/.test(val)) return false;
  const letterCount = (val.match(/[A-Za-z]/g) || []).length;
  const digitCount = (val.match(/\d/g) || []).length;
  return letterCount >= 3 && letterCount > digitCount * 2 && /[A-Za-z]{3,}/.test(val);
}

function sanitizePlaceValue(val: string): string {
  return val
    .replace(/^[:;.,\-\s]+/, '')
    .replace(/[:;.,\-\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toTitleCase(val: string): string {
  return val
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

/**
 * Formats a clean combined full address strictly from parts that were actually detected.
 */
export function composeFullKtpAddress(parts: {
  address?: string | null;
  rtRw?: string | null;
  village?: string | null;
  district?: string | null;
}): string {
  const segments: string[] = [];
  if (parts.address?.trim()) {
    segments.push(parts.address.trim());
  }
  if (parts.rtRw?.trim()) {
    const m = parts.rtRw.match(/(\d{1,3})\s*[/\\\-]\s*(\d{1,3})/);
    segments.push(
      m ? `RT ${m[1].padStart(3, '0')} / RW ${m[2].padStart(3, '0')}` : `RT/RW ${parts.rtRw.trim()}`
    );
  }
  if (parts.village?.trim()) {
    segments.push(`Kel/Desa ${parts.village.trim()}`);
  }
  if (parts.district?.trim()) {
    segments.push(`Kec. ${parts.district.trim()}`);
  }
  return segments.join(', ');
}

/**
 * Deterministic, strict zero-hallucination parser for Indonesian e-KTP OCR output.
 * When `lineEntries` (with Tesseract per-line confidence) are provided, any line
 * below the confidence threshold is rejected instead of guessing.
 */
export function parseIndonesianKtpText(
  rawText: string,
  lineEntries?: KtpOcrLineEntry[],
  overallConfidence: number | null = null
): KtpOcrResult {
  const normalizedLines: KtpOcrLineEntry[] =
    lineEntries && lineEntries.length > 0
      ? lineEntries
          .map((e) => ({
            text: String(e.text || '').replace(/\s+/g, ' ').trim(),
            confidence: Number.isFinite(e.confidence) ? e.confidence : 0
          }))
          .filter((e) => e.text.length >= 2)
      : String(rawText || '')
          .split(/\r?\n/)
          .map((l) => ({ text: l.replace(/\s+/g, ' ').trim(), confidence: 100 }))
          .filter((e) => e.text.length >= 2);

  const fields: KtpParsedData = {};
  const lowConfidenceSet = new Set<KtpFieldKey>();

  // 1. NIK (14-16 digits with valid Indonesian province/date structure + confidence gate)
  for (const entry of normalizedLines) {
    if (/\bN[I1l|]K\b/i.test(entry.text)) {
      if (entry.confidence < MIN_NIK_LINE_CONFIDENCE) {
        lowConfidenceSet.add('nik');
        continue;
      }
      const after = cleanAfterColon(entry.text).replace(/[^A-Za-z0-9]/g, '');
      const candidate = fixDigitLookalikes(after).replace(/\D/g, '');
      for (const len of [16, 15, 14]) {
        if (candidate.length >= len) {
          for (let i = 0; i <= candidate.length - len; i++) {
            const slice = candidate.slice(i, i + len);
            if (isValidIndonesianNik(slice)) {
              fields.nik = slice;
              lowConfidenceSet.delete('nik');
              break;
            }
          }
        }
        if (fields.nik) break;
      }
      if (fields.nik) break;
    }
  }
  if (!fields.nik && !lowConfidenceSet.has('nik')) {
    for (const entry of normalizedLines) {
      if (entry.confidence < MIN_NIK_LINE_CONFIDENCE) continue;
      const rawDigitsMatches = entry.text.match(/\b\d{14,16}\b/g) || [];
      for (const m of rawDigitsMatches) {
        if (isValidIndonesianNik(m)) {
          fields.nik = m;
          break;
        }
      }
      if (fields.nik) break;
    }
  }

  // 2. Nama Lengkap
  for (const entry of normalizedLines) {
    if (/^\s*N[aA][mrn][aA]\b/i.test(entry.text) && !/BERLAKU|AGAMA/i.test(entry.text)) {
      if (entry.confidence < MIN_TEXT_LINE_CONFIDENCE) {
        lowConfidenceSet.add('fullName');
        continue;
      }
      const candidate = cleanAfterColon(entry.text)
        .replace(/^\s*N[aA][mrn][aA]\s*/i, '')
        .replace(/^[:;.,\-\s]+/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (isPlausibleName(candidate)) {
        fields.fullName = toTitleCase(candidate);
        lowConfidenceSet.delete('fullName');
        break;
      }
    }
  }

  // 3. Alamat (street/kampung/blok line only, stripping any trailing RT/RW segment)
  for (const entry of normalizedLines) {
    if (/^\s*A[l1I][aA][mrn][aA]t\b/i.test(entry.text)) {
      if (entry.confidence < MIN_TEXT_LINE_CONFIDENCE) {
        lowConfidenceSet.add('address');
        continue;
      }
      const candidate = cleanAfterColon(entry.text)
        .replace(/^\s*A[l1I][aA][mrn][aA]t\s*/i, '')
        .replace(/\s*R\s*[T1I]\s*[/\\|]?\s*R\s*[WV].*$/i, '')
        .replace(/^[:;.,\-\s]+/, '')
        .replace(/[:;.,\-\s]+$/, '')
        .trim();
      if (isPlausibleAddress(candidate)) {
        fields.address = candidate;
        lowConfidenceSet.delete('address');
        break;
      }
    }
  }

  // 4. RT / RW (strictly two 1-3 digit numbers separated by / or \)
  for (const entry of normalizedLines) {
    if (/R\s*[T1I]\s*[/\\|]?\s*R\s*[WV]/i.test(entry.text)) {
      if (entry.confidence < MIN_TEXT_LINE_CONFIDENCE) {
        lowConfidenceSet.add('rtRw');
        continue;
      }
      const after = entry.text.replace(/.*R\s*[T1I]\s*[/\\|]?\s*R\s*[WV]\s*[:;.]?\s*/i, '');
      const normalized = fixDigitLookalikes(after);
      const match = normalized.match(/(\d{1,3})\s*[/\\|\-]\s*(\d{1,3})/);
      if (match) {
        const rtNum = parseInt(match[1], 10);
        const rwNum = parseInt(match[2], 10);
        if ((rtNum > 0 || rwNum > 0) && rtNum <= 999 && rwNum <= 999) {
          fields.rtRw = `${String(rtNum).padStart(3, '0')} / ${String(rwNum).padStart(3, '0')}`;
          lowConfidenceSet.delete('rtRw');
          break;
        }
      }
    }
  }

  // 5. Kel / Desa
  for (const entry of normalizedLines) {
    if (/(K\s*[eE]\s*[l1I]\s*\.?\s*[/\\|]?\s*D\s*[eE]\s*[sS]\s*[aA]|K\s*[eE]\s*[l1I]\s*u\s*r\s*a\s*h\s*a\s*n|\bD\s*[eE]\s*[sS]\s*[aA]\b)/i.test(entry.text)) {
      if (entry.confidence < MIN_TEXT_LINE_CONFIDENCE) {
        lowConfidenceSet.add('village');
        continue;
      }
      const stripped = entry.text.replace(
        /^.*?(K\s*[eE]\s*[l1I]\s*\.?\s*[/\\|]?\s*D\s*[eE]\s*[sS]\s*[aA]|K\s*[eE]\s*[l1I]\s*u\s*r\s*a\s*h\s*a\s*n|\bD\s*[eE]\s*[sS]\s*[aA]\b)\s*[:;.,]?\s*/i,
        ''
      );
      const candidate = sanitizePlaceValue(stripped);
      if (isPlausiblePlaceName(candidate)) {
        fields.village = toTitleCase(candidate);
        lowConfidenceSet.delete('village');
        break;
      }
    }
  }

  // 6. Kecamatan
  for (const entry of normalizedLines) {
    if (/(K\s*[eEaA]\s*c\s*a\s*m\s*a\s*t\s*a\s*n|\bK\s*[eE]\s*c\s*\.)/i.test(entry.text)) {
      if (entry.confidence < MIN_TEXT_LINE_CONFIDENCE) {
        lowConfidenceSet.add('district');
        continue;
      }
      const stripped = entry.text.replace(
        /^.*?(K\s*[eEaA]\s*c\s*a\s*m\s*a\s*t\s*a\s*n|\bK\s*[eE]\s*c\s*\.)\s*[:;.,]?\s*/i,
        ''
      );
      const candidate = sanitizePlaceValue(stripped);
      if (isPlausiblePlaceName(candidate)) {
        fields.district = toTitleCase(candidate);
        lowConfidenceSet.delete('district');
        break;
      }
    }
  }

  // Build combined full address strictly from detected parts
  const combined = composeFullKtpAddress({
    address: fields.address,
    rtRw: fields.rtRw,
    village: fields.village,
    district: fields.district
  });
  if (combined) {
    fields.fullAddress = combined;
  }

  const allKeys: KtpFieldKey[] = ['nik', 'fullName', 'address', 'rtRw', 'village', 'district'];
  const detectedFields = allKeys.filter((k) => Boolean(fields[k]));
  const missingFields = allKeys.filter((k) => !fields[k]);
  const lowConfidenceFields = allKeys.filter((k) => !fields[k] && lowConfidenceSet.has(k));

  return {
    fields,
    detectedFields,
    missingFields,
    lowConfidenceFields,
    overallConfidence,
    rawText
  };
}

/**
 * Gentle grayscale + percentile contrast stretch optimized for Indonesian e-KTP.
 * Avoids destructive hard-thresholding so thin letter strokes remain readable.
 */
async function preprocessKtpImage(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar untuk OCR'));
      el.src = objectUrl;
    });

    const targetWidth = Math.min(2200, Math.max(1500, img.naturalWidth || 1500));
    const scale = targetWidth / (img.naturalWidth || 1500);
    const width = Math.max(1, Math.round((img.naturalWidth || 1500) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 950) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;

    // Suppress blue channel slightly so dark text pops from the blue e-KTP background
    const gray = new Uint8Array(width * height);
    const hist = new Uint32Array(256);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const g = Math.round(0.42 * d[i] + 0.44 * d[i + 1] + 0.14 * d[i + 2]);
      gray[p] = g;
      hist[g]++;
    }

    const total = gray.length;
    let low = 0;
    let high = 255;
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += hist[i];
      if (sum >= total * 0.02) {
        low = i;
        break;
      }
    }
    sum = 0;
    for (let i = 255; i >= 0; i--) {
      sum += hist[i];
      if (sum >= total * 0.02) {
        high = i;
        break;
      }
    }
    const range = Math.max(1, high - low);

    // Smooth linear contrast stretch ONLY (no destructive hard cutoff)
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const stretched = Math.min(255, Math.max(0, Math.round(((gray[p] - low) * 255) / range)));
      d[i] = stretched;
      d[i + 1] = stretched;
      d[i + 2] = stretched;
    }
    ctx.putImageData(imgData, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 0.95)
    );
    return blob || file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Runs client-side OCR via Tesseract.js (dynamic import so bundle stays lean)
 * with per-line confidence gating to prevent hallucinated values.
 */
export async function runKtpOcr(
  file: File,
  onProgress?: (progress: number, status: string) => void
): Promise<KtpOcrResult> {
  onProgress?.(5, 'Menyiapkan gambar KTP...');
  const processedBlob = await preprocessKtpImage(file);

  onProgress?.(15, 'Memuat mesin OCR Bahasa Indonesia...');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('ind', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        const pct = Math.min(95, Math.round(30 + (m.progress || 0) * 65));
        onProgress?.(pct, 'Membaca teks pada KTP...');
      } else if (m.status === 'loading language traineddata') {
        const pct = Math.min(30, Math.round(15 + (m.progress || 0) * 15));
        onProgress?.(pct, 'Mengunduh kamus Bahasa Indonesia...');
      }
    }
  });

  try {
    const ret = await worker.recognize(processedBlob, {}, { text: true, blocks: true });
    onProgress?.(100, 'Selesai memindai KTP.');

    const lineEntries: KtpOcrLineEntry[] = [];
    for (const block of ret.data.blocks || []) {
      for (const paragraph of block.paragraphs || []) {
        for (const line of paragraph.lines || []) {
          const text = String(line.text || '').trim();
          if (text) {
            lineEntries.push({
              text,
              confidence: Number.isFinite(line.confidence) ? line.confidence : 0
            });
          }
        }
      }
    }

    const overallConfidence = Number.isFinite(ret.data.confidence)
      ? Math.round(ret.data.confidence)
      : null;

    return parseIndonesianKtpText(ret.data.text || '', lineEntries, overallConfidence);
  } finally {
    await worker.terminate().catch(() => {});
  }
}
