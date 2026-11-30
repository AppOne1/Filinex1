const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toEnDigits(input: string | number | null | undefined): string {
  if (input == null) return '';
  return String(input)
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

export function toFaDigits(input: string | number | null | undefined): string {
  if (input == null) return '';
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

export function onlyDigits(input: string | number | null | undefined): string {
  return toEnDigits(input).replace(/[^\d]/g, '');
}

export function formatMoney(value: string | number | null | undefined): string {
  if (value == null || value === '') return '';
  const num = typeof value === 'number' ? Math.round(value) : parseMoney(value);
  if (Number.isNaN(num)) return '';
  const sign = num < 0 ? '-' : '';
  const absStr = String(Math.abs(num));
  return sign + absStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatMoneyDisplay(value: number | null | undefined): string {
  const num = Number(value) || 0;
  return formatMoney(num) || '0';
}

export function parseMoney(input: string | number | null | undefined): number {
  if (typeof input === 'number') return Number.isFinite(input) ? input : 0;
  const digits = onlyDigits(input);
  return digits ? parseInt(digits, 10) : 0;
}

export function formatMoneyInput(raw: string): string {
  const digits = onlyDigits(raw);
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function getPersianDateTime(now: Date = new Date()): {
  date: string;
  time: string;
  timeWithSeconds: string;
} {
  const formattedDate = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const date = normalizePersianDate(formattedDate);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const time = `${hh}:${mm}`;
  const timeWithSeconds = `${hh}:${mm}:${ss}`;
  return { date, time, timeWithSeconds };
}

export function normalizePersianDate(raw: string): string {
  const en = toEnDigits(raw).trim().replace(/-/g, '/');
  const parts = en.split('/').map((p) => p.replace(/[^\d]/g, '')).filter(Boolean);
  if (parts.length !== 3) return en;
  const [y, m, d] = parts;
  return `${y}/${m.padStart(2, '0')}/${d.padStart(2, '0')}`;
}

export function normalizeTime(raw: string): string {
  const en = toEnDigits(raw).trim();
  const parts = en.split(':').map((p) => p.replace(/[^\d]/g, '')).filter(Boolean);
  if (parts.length < 2) return en;
  const h = Math.min(23, Math.max(0, parseInt(parts[0], 10) || 0));
  const m = Math.min(59, Math.max(0, parseInt(parts[1], 10) || 0));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getPersianMonth(now: Date = new Date()): number {
  const parts = getPersianDateTime(now).date.split('/');
  return parseInt(parts[1], 10) || 1;
}

export function getSeasonFromMonth(month: number): { name: string; index: number } {
  if (month >= 1 && month <= 3) return { name: 'بهار', index: 0 };
  if (month >= 4 && month <= 6) return { name: 'تابستان', index: 1 };
  if (month >= 7 && month <= 9) return { name: 'پاییز', index: 2 };
  return { name: 'زمستان', index: 3 };
}

export function isRentDeal(deal: string | undefined | null): boolean {
  if (!deal) return false;
  return deal.includes('رهن') || deal.includes('اجاره');
}

export function formatCardNumber(raw: string): string {
  const digits = onlyDigits(raw).slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1-');
}

/**
 * Compresses and resizes an uploaded image file to prevent IndexedDB bloat.
 * Max dimension: 1200px, JPEG quality: 0.78.
 */
export function compressImageFile(file: File, maxDim = 1200, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('فقط فایل تصویری مجاز است'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خطا در خواندن تصویر'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('فرمت تصویر نامعتبر است'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
