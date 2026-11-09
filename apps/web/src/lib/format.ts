export function formatRupiah(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
}

export function formatDateIndo(date: string | Date | null | undefined, withTime = false): string {
  if (!date) return '-';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '-';

  const options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime
      ? {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }
      : {})
  };

  return d.toLocaleDateString('id-ID', options);
}

export function terbilang(n: number): string {
  if (isNaN(n) || n <= 0) return 'Nol Rupiah';

  const angka = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

  function toWords(num: number): string {
    if (num < 12) return angka[num];
    if (num < 20) return toWords(num - 10) + ' Belas';
    if (num < 100) return toWords(Math.floor(num / 10)) + ' Puluh ' + (num % 10 > 0 ? toWords(num % 10) : '');
    if (num < 200) return 'Seratus ' + (num - 100 > 0 ? toWords(num - 100) : '');
    if (num < 1000) return toWords(Math.floor(num / 100)) + ' Ratus ' + (num % 100 > 0 ? toWords(num % 100) : '');
    if (num < 2000) return 'Seribu ' + (num - 1000 > 0 ? toWords(num - 1000) : '');
    if (num < 1000000) return toWords(Math.floor(num / 1000)) + ' Ribu ' + (num % 1000 > 0 ? toWords(num % 1000) : '');
    if (num < 1000000000) return toWords(Math.floor(num / 1000000)) + ' Juta ' + (num % 1000000 > 0 ? toWords(num % 1000000) : '');
    if (num < 1000000000000) return toWords(Math.floor(num / 1000000000)) + ' Miliar ' + (num % 1000000000 > 0 ? toWords(num % 1000000000) : '');
    return `${num}`;
  }

  const clean = Math.floor(Math.abs(n));
  const words = toWords(clean).replace(/\s+/g, ' ').trim();
  return `${words} Rupiah`;
}

