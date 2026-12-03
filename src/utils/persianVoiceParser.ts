import { AppConfig, ClientRequest, Property } from '../types';
import { isRentDeal, toEnDigits } from './format';

/**
 * Normalize Arabic/Persian characters, half-spaces, and digits into clean searchable text.
 */
function normalizePersian(input: string): string {
  return toEnDigits(input)
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ۀ/g, 'ه')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    // Separate glued digits from Persian letters (e.g. "120متری" -> "120 متری", "4میلیارد" -> "4 میلیارد")
    .replace(/(\d)([\u0600-\u06FF])/g, '$1 $2')
    .replace(/([\u0600-\u06FF])(\d)/g, '$1 $2')
    .replace(/[،؛,:]/g, ' ، ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PERSIAN_NUMBER_WORDS: Record<string, number> = {
  صفر: 0,
  یک: 1,
  یه: 1,
  یکی: 1,
  دو: 2,
  سه: 3,
  چهار: 4,
  چار: 4,
  پنج: 5,
  شش: 6,
  شیش: 6,
  هفت: 7,
  هشت: 8,
  نه: 9,
  ده: 10,
  یازده: 11,
  دوازده: 12,
  سیزده: 13,
  چهارده: 14,
  پانزده: 15,
  پونزده: 15,
  شانزده: 16,
  شونزده: 16,
  هفده: 17,
  هجده: 18,
  هیجده: 18,
  نوزده: 19,
  بیست: 20,
  سی: 30,
  چهل: 40,
  پنجاه: 50,
  شصت: 60,
  هفتاد: 70,
  هشتاد: 80,
  نود: 90,
  صد: 100,
  یکصد: 100,
  دویست: 200,
  سیصد: 300,
  چهارصد: 400,
  چارصد: 400,
  پانصد: 500,
  پونصد: 500,
  ششصد: 600,
  شیشصد: 600,
  هفتصد: 700,
  هشتصد: 800,
  نهصد: 900,
};

const SCALE_WORDS: Record<string, number> = {
  هزار: 1_000,
  میلیون: 1_000_000,
  ملیون: 1_000_000,
  تومن: 1,
  تومان: 1,
  میلیارد: 1_000_000_000,
  ملیارد: 1_000_000_000,
};

/**
 * Converts spoken Persian numbers inside text to Latin numeric tokens while preserving context.
 * Examples:
 * - "چهار میلیارد و دویست میلیون" -> "4200000000"
 * - "سه و نیم میلیارد" -> "3500000000"
 * - "صد و بیست متر" -> "120 متر"
 * - "ساخت هزار و چهارصد و دو" -> "ساخت 1402"
 */
export function convertPersianWordsToNumbers(raw: string): string {
  const text = normalizePersian(raw)
    .replace(/و\s*نیم/g, ' نیم ')
    .replace(/(\d+)\s*,\s*(\d+)/g, '$1$2');

  const tokens = text.split(' ').filter(Boolean);
  const out: string[] = [];

  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    const isPlainNum = /^\d+(\.\d+)?$/.test(t);
    const isNumWord = t in PERSIAN_NUMBER_WORDS;
    const isScaleStart = t === 'هزار' || t === 'میلیون' || t === 'ملیون' || t === 'میلیارد' || t === 'ملیارد';

    if (!isPlainNum && !isNumWord && !isScaleStart) {
      out.push(t);
      i++;
      continue;
    }

    // Don't merge phone numbers (starts with 09 and >= 9 digits)
    if (/^09\d{7,}$/.test(t) || /^0\d{8,}$/.test(t)) {
      out.push(t);
      i++;
      continue;
    }

    let total = 0;
    let current = 0;
    let hasValue = false;
    let lastScale = 0;
    let consumed = 0;

    let j = i;
    while (j < tokens.length) {
      const tok = tokens[j];

      if (tok === 'و') {
        // Only consume 'و' if followed by another numeric token
        const next = tokens[j + 1];
        if (
          next &&
          (/^\d+(\.\d+)?$/.test(next) ||
            next in PERSIAN_NUMBER_WORDS ||
            next === 'نیم' ||
            next === 'هزار' ||
            next === 'میلیون' ||
            next === 'ملیون' ||
            next === 'میلیارد' ||
            next === 'ملیارد')
        ) {
          j++;
          consumed++;
          continue;
        }
        break;
      }

      if (tok === 'نیم') {
        if (lastScale >= 1_000_000_000 && current === 0) {
          total += 500_000_000;
        } else if (lastScale >= 1_000_000 && current === 0) {
          total += 500_000;
        } else {
          current += 0.5;
        }
        hasValue = true;
        j++;
        consumed++;
        continue;
      }

      if (/^\d+(\.\d+)?$/.test(tok)) {
        // Stop merging if this looks like a phone number
        if (/^09\d{7,}$/.test(tok)) break;
        const n = parseFloat(tok);
        // Handle colloquial "4 میلیارد و 200" -> 4.2 billion
        if (lastScale === 1_000_000_000 && current === 0 && n > 0 && n < 1000) {
          const after = tokens[j + 1];
          if (after !== 'میلیون' && after !== 'ملیون' && after !== 'هزار') {
            total += n * 1_000_000;
            hasValue = true;
            j++;
            consumed++;
            continue;
          }
        }
        current += n;
        hasValue = true;
        j++;
        consumed++;
        continue;
      }

      if (tok in PERSIAN_NUMBER_WORDS) {
        const val = PERSIAN_NUMBER_WORDS[tok];
        if (lastScale === 1_000_000_000 && current === 0 && val > 0 && val < 1000) {
          const after = tokens[j + 1];
          if (after !== 'میلیون' && after !== 'ملیون' && after !== 'هزار') {
            total += val * 1_000_000;
            hasValue = true;
            j++;
            consumed++;
            continue;
          }
        }
        current += val;
        hasValue = true;
        j++;
        consumed++;
        continue;
      }

      if (tok === 'هزار' || tok === 'میلیون' || tok === 'ملیون' || tok === 'میلیارد' || tok === 'ملیارد') {
        const scale = SCALE_WORDS[tok];
        const mult = current === 0 ? 1 : current;
        total += mult * scale;
        current = 0;
        lastScale = scale;
        hasValue = true;
        j++;
        consumed++;
        continue;
      }

      break;
    }

    if (hasValue && consumed > 0) {
      const combined = Math.round(total + current);
      out.push(String(combined));
      i = j;
    } else {
      out.push(t);
      i++;
    }
  }

  return out.join(' ');
}

function matchPropertyType(norm: string, options: string[]): string {
  // Direct exact/substring match against user's configured propertyTypes first
  for (const opt of options) {
    const cleanOpt = normalizePersian(opt);
    if (norm.includes(cleanOpt)) return opt;
  }

  const synonyms: Array<{ keywords: string[]; matchers: string[] }> = [
    { keywords: ['آپارتمان', 'اپارتمان', 'واحد', 'پنت هاوس', 'دوبلکس'], matchers: ['آپارتمان'] },
    { keywords: ['ویلایی', 'حیاط دار', 'دربست', 'خانه ویلایی', 'منزل ویلایی'], matchers: ['ویلایی'] },
    { keywords: ['زمین', 'کلنگی', 'قطعه زمین'], matchers: ['زمین', 'کلنگی'] },
    { keywords: ['مغازه', 'تجاری', 'فروشگاه'], matchers: ['مغازه', 'تجاری'] },
    { keywords: ['اداری', 'دفتر کار', 'مطب'], matchers: ['اداری'] },
    { keywords: ['باغ', 'باغچه', 'ویلا باغ'], matchers: ['باغ', 'ویلا'] },
    { keywords: ['سوله', 'کارگاه', 'انبار صنعتی'], matchers: ['سوله', 'صنعتی'] },
  ];

  for (const group of synonyms) {
    if (group.keywords.some((kw) => norm.includes(kw))) {
      const matched = options.find((o) => {
        const no = normalizePersian(o);
        return group.matchers.some((m) => no.includes(m));
      });
      if (matched) return matched;
    }
  }

  return options[0] || '';
}

function matchDealType(norm: string, options: string[]): string {
  const orderedRules: Array<{ keywords: string[]; matchers: string[] }> = [
    { keywords: ['پیش فروش', 'پیشخرید', 'پیش خرید'], matchers: ['پیش'] },
    { keywords: ['مشارکت در ساخت', 'مشارکت'], matchers: ['مشارکت'] },
    { keywords: ['معاوضه', 'تهاتر'], matchers: ['معاوضه'] },
    { keywords: ['رهن کامل', 'تمام رهن', 'فول رهن'], matchers: ['رهن کامل'] },
    {
      keywords: ['رهن و اجاره', 'رهن اجاره', 'اجاره', 'کرایه', 'ودیعه', 'رهن'],
      matchers: ['رهن و اجاره', 'رهن', 'اجاره'],
    },
    { keywords: ['فروش', 'فروشی', 'خرید', 'خریدار'], matchers: ['فروش'] },
  ];

  for (const rule of orderedRules) {
    if (rule.keywords.some((kw) => norm.includes(kw))) {
      const matched = options.find((o) => {
        const no = normalizePersian(o);
        return rule.matchers.some((m) => no.includes(m));
      });
      if (matched) return matched;
    }
  }

  for (const opt of options) {
    if (norm.includes(normalizePersian(opt))) return opt;
  }

  return options[0] || '';
}

function extractPhoneNumbers(raw: string): string[] {
  const digitsText = toEnDigits(raw)
    .replace(/\+98[\s\-]*/g, '0')
    .replace(/\b0098[\s\-]*/g, '0');
  const phones: string[] = [];

  // Match mobile numbers even with spaces or dashes (e.g., 0915 123 4567)
  const mobileMatches = digitsText.match(/09[\d\s\-]{9,14}/g) || [];
  for (const m of mobileMatches) {
    const clean = m.replace(/[^\d]/g, '');
    if (clean.length === 11 && clean.startsWith('09') && !phones.includes(clean)) {
      phones.push(clean);
    }
  }

  // Fallback for 10-digit Iranian mobiles missing leading 0 (e.g. 9151234567)
  if (phones.length === 0) {
    const tenDigitMatches = digitsText.match(/(?<!\d)9\d{2}[\s\-]?\d{3}[\s\-]?\d{4}(?!\d)/g) || [];
    for (const m of tenDigitMatches) {
      const clean = `0${m.replace(/[^\d]/g, '')}`;
      if (clean.length === 11 && !phones.includes(clean)) {
        phones.push(clean);
      }
    }
  }

  // Fallback for landlines like 05138451234
  const landMatches = digitsText.match(/0[1-8]\d[\d\s\-]{7,10}/g) || [];
  for (const m of landMatches) {
    const clean = m.replace(/[^\d]/g, '');
    if (clean.length >= 10 && clean.length <= 11 && !phones.includes(clean)) {
      phones.push(clean);
    }
  }

  return phones;
}

function normalizeColloquialMoney(num: number, context: 'sale' | 'deposit' | 'rent', isRial: boolean): number {
  let val = num;
  if (isRial) val = Math.round(val / 10);

  // Already in full Toman scale (>= 500,000)
  if (val >= 500_000) return Math.round(val);

  // Colloquial Iranian real-estate shorthand when user omitted "میلیون/میلیارد"
  if (context === 'rent') {
    // e.g. "اجاره 12" -> 12,000,000 toman; "اجاره 500" -> 500,000 (rare) or 500? usually < 200 means millions
    if (val > 0 && val <= 300) return Math.round(val * 1_000_000);
    return Math.round(val * 1_000);
  }

  if (context === 'deposit') {
    // e.g. "رهن 500" -> 500,000,000; "رهن 2" -> 2,000,000,000
    if (val > 0 && val <= 20) return Math.round(val * 1_000_000_000);
    if (val > 20 && val < 10_000) return Math.round(val * 1_000_000);
  }

  if (context === 'sale') {
    // e.g. "قیمت 4" -> 4,000,000,000; "قیمت 850" -> 850,000,000
    if (val > 0 && val <= 50) return Math.round(val * 1_000_000_000);
    if (val > 50 && val < 50_000) return Math.round(val * 1_000_000);
  }

  return Math.round(val);
}

function extractMoneyValues(converted: string, rentMode: boolean): { price: number; rent: number } {
  let price = 0;
  let rent = 0;

  // Negative lookahead so numbers belonging to area/rooms/floors/years are never mistaken for money
  const notDimension = '(?![\\d.])(?!\\s*(?:مترمربع|متر|متری|خوابه|خواب|طبقه|واحد|ساله|سال))';

  // 1. Explicit rent patterns (اجاره / کرایه / ماهی) — scan all occurrences so "رهن و اجاره ۱۰۰ متر" is skipped
  const rentPatterns = [
    new RegExp(
      `(?:اجاره|کرایه|ماهیانه|ماهی)\\s*(?:حدود|حداکثر|تا|مبلغ)?\\s*(\\d+(?:\\.\\d+)?)${notDimension}\\s*(ریال|تومان|تومن)?`,
      'g'
    ),
    new RegExp(
      `(\\d+(?:\\.\\d+)?)${notDimension}\\s*(ریال|تومان|تومن)?\\s*(?:اجاره|کرایه)(?=\\s|$|،)`,
      'g'
    ),
  ];
  for (const pat of rentPatterns) {
    for (const m of converted.matchAll(pat)) {
      const raw = parseFloat(m[1]);
      if (raw > 0) {
        rent = normalizeColloquialMoney(raw, 'rent', m[2] === 'ریال');
        break;
      }
    }
    if (rent > 0) break;
  }

  // 2. Explicit deposit patterns (رهن / ودیعه / پیش)
  if (rentMode) {
    const depPatterns = [
      new RegExp(
        `(?:رهن|ودیعه|پیش پرداخت|پیش)\\s*(?:کامل)?\\s*(?:حدود|حداکثر|تا|مبلغ)?\\s*(\\d+(?:\\.\\d+)?)${notDimension}\\s*(ریال|تومان|تومن)?`,
        'g'
      ),
      new RegExp(
        `(\\d+(?:\\.\\d+)?)${notDimension}\\s*(ریال|تومان|تومن)?\\s*(?:رهن|ودیعه|پیش)(?=\\s|$|،)`,
        'g'
      ),
    ];
    for (const pat of depPatterns) {
      for (const m of converted.matchAll(pat)) {
        const raw = parseFloat(m[1]);
        if (raw > 0) {
          price = normalizeColloquialMoney(raw, 'deposit', m[2] === 'ریال');
          break;
        }
      }
      if (price > 0) break;
    }
  }

  // 3. Explicit sale / budget patterns (قیمت / بودجه / مبلغ / سقف)
  if (price === 0) {
    const salePatterns = [
      new RegExp(
        `(?:قیمت کل|قیمت|بودجه|سقف بودجه|حداکثر بودجه|مبلغ|فی|ارزش)\\s*(?:حدود|حداکثر|تا|کل)?\\s*(\\d+(?:\\.\\d+)?)${notDimension}\\s*(ریال|تومان|تومن)?`,
        'g'
      ),
      new RegExp(`(\\d+(?:\\.\\d+)?)${notDimension}\\s*(ریال|تومان|تومن)(?=\\s|$|،)`, 'g'),
    ];
    for (const pat of salePatterns) {
      for (const m of converted.matchAll(pat)) {
        const raw = parseFloat(m[1]);
        if (raw > 0 && raw !== rent) {
          price = normalizeColloquialMoney(raw, rentMode ? 'deposit' : 'sale', m[2] === 'ریال');
          break;
        }
      }
      if (price > 0) break;
    }
  }

  // 4. Fallback: pick largest money-scale number (>= 5,000,000) not equal to phone/rent
  if (price === 0) {
    const allNums = (converted.match(/\b\d{7,14}\b/g) || [])
      .filter((s) => !s.startsWith('09') && !s.startsWith('0'))
      .map((s) => parseInt(s, 10))
      .filter((n) => n >= 5_000_000 && n !== rent);
    if (allNums.length > 0) {
      price = Math.max(...allNums);
    }
  }

  return { price, rent: rentMode ? rent : 0 };
}

function extractArea(converted: string): number {
  const patterns = [
    /(?:متراژ|زیربنا|مساحت)\s*(?:حدود|تقریبا|تقریباً)?\s*(\d+(?:\.\d+)?)/,
    /(\d+(?:\.\d+)?)\s*(?:مترمربع|متر مربع|متری|متر)(?=\s|$|،)/,
  ];
  for (const pat of patterns) {
    const m = converted.match(pat);
    if (m) {
      const val = parseFloat(m[1]);
      if (val >= 10 && val <= 100_000) {
        return Math.round(val);
      }
    }
  }
  return 0;
}

function extractBuildYear(converted: string): string {
  if (/(?:نوساز|کلید نخورده|صفر|تازه ساخت)/.test(converted)) {
    return '1404';
  }
  const explicit = converted.match(/(?:سال ساخت|ساخت سال|ساخت|تولید)\s*(13\d{2}|14\d{2}|\d{2})\b/);
  if (explicit) {
    const y = explicit[1];
    if (y.length === 2) {
      const n = parseInt(y, 10);
      return n <= 10 ? `14${y}` : `13${y}`;
    }
    return y;
  }
  const ageMatch = converted.match(/(\d{1,2})\s*سال\s*ساخت/);
  if (ageMatch) {
    const age = parseInt(ageMatch[1], 10);
    if (age >= 0 && age <= 60) {
      return String(1405 - age);
    }
  }
  const standaloneYear = converted.match(/\b(13[6-9]\d|140[0-5])\b/);
  return standaloneYear ? standaloneYear[1] : '';
}

function extractMarginAndStreet(converted: string): { margin: string; streetWidth: string } {
  let margin = '';
  let streetWidth = '';

  const marginMatch = converted.match(/(?:حاشیه|بر ملک|بر زمین|عرض ملک)\s*(\d+(?:\.\d+)?)/);
  if (marginMatch) margin = marginMatch[1];

  const streetPatterns = [
    /(?:عرض معبر|معبر|عرض کوچه|عرض خیابان)\s*(\d+(?:\.\d+)?)/,
    /(?:کوچه|خیابان)\s*(\d{1,2})\s*متری/,
  ];
  for (const pat of streetPatterns) {
    const m = converted.match(pat);
    if (m) {
      streetWidth = m[1];
      break;
    }
  }

  return { margin, streetWidth };
}

function extractPersonName(rawNorm: string, mode: 'property' | 'request'): string {
  const stopWords =
    '(?:شماره|تلفن|تماس|موبایل|همراه|قیمت|بودجه|رهن|اجاره|متراژ|متر|آدرس|نشانی|لوکیشن|خیابان|بلوار|کوچه|ساخت|آپارتمان|ویلایی|فروش|امکانات|دارد|دارای|میخواد|می خواهد|دنبال|،|09|$)';

  const primaryKeywords =
    mode === 'property'
      ? '(?:مالکش|مالک|نام مالک|اسم مالک|فروشنده|به نام|آقای|خانم|سرکار خانم|جناب آقای)'
      : '(?:متقاضی|مشتری|نام متقاضی|اسم مشتری|خریدار|مستاجر|نام مشتری|به نام|آقای|خانم|سرکار خانم|جناب آقای)';

  const regex = new RegExp(`${primaryKeywords}\\s+([^\\d،]{2,40}?)(?=\\s+${stopWords}|\\s*،|\\s*09|$)`);
  const match = rawNorm.match(regex);
  if (!match) return '';

  const cleaned = match[1]
    .replace(/^(?:آقای|خانم|جناب|سرکار|است|هست|می باشد|شماره)\s+/g, '')
    .trim();

  // Keep up to 3 words for a clean person name
  return cleaned.split(/\s+/).slice(0, 3).join(' ');
}

function extractColleagueInfo(rawNorm: string, phones: string[]): {
  colleagueName: string;
  colleaguePhone: string;
  colleagueOffice: string;
} {
  let colleagueName = '';
  let colleaguePhone = '';
  let colleagueOffice = '';

  const colNameMatch = rawNorm.match(
    /(?:همکار|معرف)\s+(?:آقای|خانم)?\s*([^\d،]{2,35}?)(?=\s+(?:شماره|تلفن|املاک|دفتر|،|09)|$)/
  );
  if (colNameMatch) {
    colleagueName = colNameMatch[1].trim().split(/\s+/).slice(0, 3).join(' ');
  }

  const officeMatch = rawNorm.match(
    /(?:املاک|دفتر همکار|دفتر املاک)\s+([^\d،]{2,40}?)(?=\s+(?:شماره|تلفن|قیمت|متراژ|،|09)|$)/
  );
  if (officeMatch) {
    colleagueOffice = officeMatch[1].trim();
  }

  if ((colleagueName || colleagueOffice) && phones.length > 1) {
    colleaguePhone = phones[1];
  }

  return { colleagueName, colleaguePhone, colleagueOffice };
}

function extractAddress(rawNorm: string): string {
  const stopWords =
    '(?:قیمت|مبلغ|رهن|اجاره|متراژ|مالکش|مالک|تلفن|شماره|تماس|امکانات|دارای|آسانسور|پارکینگ|انباری|ساخت|نوساز|طبقه|خوابه|خواب|توضیحات|همکار|،|09|$)';

  const patterns = [
    new RegExp(`(?:آدرس|نشانی|لوکیشن|موقعیت)\\s*:?\\s*([^،]{3,90}?)(?=\\s+${stopWords}|\\s*،|$)`),
    new RegExp(
      `((?:خیابان|بلوار|محدوده|محله|منطقه|شهرک|میدان|چهارراه|فلکه|کوچه|پاساژ|برج)\\s+[^،]{2,70}?)(?=\\s+${stopWords}|\\s*،|$)`
    ),
  ];

  for (const pat of patterns) {
    const m = rawNorm.match(pat);
    if (m && m[1]) {
      return m[1].trim();
    }
  }
  return '';
}

function extractFeatures(
  norm: string,
  configuredFeatures: string[]
): { features: string[]; featuresCustom: string } {
  const found: string[] = [];

  const featureSynonyms: Record<string, string[]> = {
    آسانسور: ['آسانسور', 'اسانسور'],
    پارکینگ: ['پارکینگ', 'پارکینگ اختصاصی', 'جای پارک'],
    انباری: ['انباری', 'انبار'],
    تراس: ['تراس', 'بالکن', 'ایوان'],
    بالکن: ['بالکن', 'تراس'],
    پکیج: ['پکیج', 'شوفاژ', 'رادیاتور'],
    کولر: ['کولر گازی', 'اسپلیت', 'کولر آبی', 'کولر'],
    سند: ['سند تک برگ', 'سند ملکی', 'سند شش دانگ', 'سند دارد', 'سند آماده'],
    کمد: ['کمد دیواری'],
    کابینت: ['کابینت ام دی اف', 'کابینت چوب', 'کابینت هایگلس', 'کابینت'],
    حیاط: ['حیاط', 'حیاط خلوت'],
    استخر: ['استخر'],
    مستر: ['مستر', 'خواب مستر'],
    لابی: ['لابی'],
    نگهبانی: ['نگهبانی', 'سرایداری'],
    روف: ['روف گاردن'],
  };

  for (const cfgFeat of configuredFeatures) {
    const cleanFeat = normalizePersian(cfgFeat);
    // Avoid matching negated feature like "بدون پارکینگ" or "آسانسور ندارد"
    const hasDirect = norm.includes(cleanFeat);
    let matchedKeyword = hasDirect ? cleanFeat : '';

    if (!matchedKeyword) {
      for (const [key, syns] of Object.entries(featureSynonyms)) {
        if (cleanFeat.includes(key)) {
          const hit = syns.find((s) => norm.includes(s));
          if (hit) {
            matchedKeyword = hit;
            break;
          }
        }
      }
    }

    if (matchedKeyword) {
      const negatedRegex = new RegExp(
        `(?:بدون|فاقد)\\s+${matchedKeyword}|${matchedKeyword}\\s+(?:ندارد|نداره)`
      );
      if (!negatedRegex.test(norm) && !found.includes(cfgFeat)) {
        found.push(cfgFeat);
      }
    }
  }

  // Detect extra common real-estate traits not in configuredFeatures
  const extraTraits = [
    'تک واحدی',
    'دو نبش',
    'دونبش',
    'غرق نور',
    'بازسازی شده',
    'فول امکانات',
    'کابینت چوب',
    'کابینت هایگلس',
    'کابینت ام دی اف',
    'کف سرامیک',
    'کف پارکت',
    'داکت اسپلیت',
    'درب برقی',
    'آیفون تصویری',
    'مستر',
    'روف گاردن',
    'سند تک برگ',
    'سند ملکی',
  ];

  const customFound: string[] = [];
  for (const trait of extraTraits) {
    if (norm.includes(trait)) {
      const alreadyInMain = found.some((f) => normalizePersian(f).includes(trait));
      if (!alreadyInMain) {
        customFound.push(trait);
      }
    }
  }

  return {
    features: found,
    featuresCustom: customFound.join('، '),
  };
}

export interface OfflineParseResult<T> {
  fields: Partial<T>;
  extractedCount: number;
}

/**
 * 100% Offline Persian Real-Estate NLP Parser.
 * Parses natural spoken Persian text into structured Property or ClientRequest fields.
 */
export function parsePersianPropertyOffline(
  rawText: string,
  config: AppConfig
): OfflineParseResult<Property> {
  const norm = normalizePersian(rawText);
  const converted = convertPersianWordsToNumbers(rawText);

  const type = matchPropertyType(norm, config.propertyTypes);
  const deal = matchDealType(norm, config.dealTypes);
  const rentMode = isRentDeal(deal);

  const phones = extractPhoneNumbers(rawText);
  const { price, rent } = extractMoneyValues(converted, rentMode);
  const area = extractArea(converted);
  const buildYear = extractBuildYear(converted);
  const { margin, streetWidth } = extractMarginAndStreet(converted);
  const ownerName = extractPersonName(norm, 'property');
  const address = extractAddress(norm);
  const { features, featuresCustom } = extractFeatures(norm, config.features);
  const { colleagueName, colleaguePhone, colleagueOffice } = extractColleagueInfo(norm, phones);

  // Extract rooms/floor info to enhance title or description
  const roomsMatch = converted.match(/(\d)\s*(?:خوابه|خواب|اتاق خواب)/);
  const floorMatch = converted.match(/طبقه\s*(اول|دوم|سوم|چهارم|پنجم|ششم|همکف|\d+)/);

  const titleParts: string[] = [];
  if (type) titleParts.push(type);
  if (area > 0) titleParts.push(`${area} متری`);
  if (roomsMatch) titleParts.push(`${roomsMatch[1]} خوابه`);
  if (address) {
    const shortAddr = address.split(/\s+/).slice(0, 3).join(' ');
    titleParts.push(shortAddr);
  }
  const title = titleParts.join(' ').trim();

  const descParts: string[] = [];
  if (floorMatch) descParts.push(`طبقه ${floorMatch[1]}`);
  if (roomsMatch) descParts.push(`${roomsMatch[1]} خواب`);
  const cleanOriginal = rawText.trim();
  if (cleanOriginal) {
    descParts.push(`متن ثبت صوتی: ${cleanOriginal}`);
  }

  const fields: Partial<Property> = {
    ownerName,
    ownerPhone: phones[0] || '',
    title,
    type,
    deal,
    price,
    rent,
    area,
    address,
    buildYear,
    margin,
    streetWidth,
    features,
    featuresCustom,
    colleagueName,
    colleaguePhone,
    colleagueOffice,
    desc: descParts.join(' | '),
  };

  let extractedCount = 0;
  if (fields.ownerName) extractedCount++;
  if (fields.ownerPhone) extractedCount++;
  if (fields.title) extractedCount++;
  if (fields.type) extractedCount++;
  if (fields.deal) extractedCount++;
  if ((fields.price || 0) > 0) extractedCount++;
  if ((fields.rent || 0) > 0) extractedCount++;
  if ((fields.area || 0) > 0) extractedCount++;
  if (fields.address) extractedCount++;
  if (fields.buildYear) extractedCount++;
  if (fields.margin) extractedCount++;
  if (fields.streetWidth) extractedCount++;
  if ((fields.features || []).length > 0) extractedCount++;
  if (fields.featuresCustom) extractedCount++;
  if (fields.colleagueName) extractedCount++;

  return { fields, extractedCount };
}

export function parsePersianRequestOffline(
  rawText: string,
  config: AppConfig
): OfflineParseResult<ClientRequest> {
  const norm = normalizePersian(rawText);
  const converted = convertPersianWordsToNumbers(rawText);

  const type = matchPropertyType(norm, config.propertyTypes);
  const deal = matchDealType(norm, config.dealTypes);
  const rentMode = isRentDeal(deal);

  const phones = extractPhoneNumbers(rawText);
  const { price: budget, rent } = extractMoneyValues(converted, rentMode);
  const area = extractArea(converted);
  const buildYear = extractBuildYear(converted);
  const { margin, streetWidth } = extractMarginAndStreet(converted);
  const name = extractPersonName(norm, 'request');
  const preferredArea = extractAddress(norm);
  const { features, featuresCustom } = extractFeatures(norm, config.features);

  const descParts: string[] = [];
  if (preferredArea) descParts.push(`محدوده مدنظر: ${preferredArea}`);
  const cleanOriginal = rawText.trim();
  if (cleanOriginal) descParts.push(`متن ثبت صوتی: ${cleanOriginal}`);

  const fields: Partial<ClientRequest> = {
    name,
    phone: phones[0] || '',
    type,
    deal,
    budget,
    rent,
    area,
    buildYear,
    margin,
    streetWidth,
    features,
    featuresCustom,
    desc: descParts.join(' | '),
  };

  let extractedCount = 0;
  if (fields.name) extractedCount++;
  if (fields.phone) extractedCount++;
  if (fields.type) extractedCount++;
  if (fields.deal) extractedCount++;
  if ((fields.budget || 0) > 0) extractedCount++;
  if ((fields.rent || 0) > 0) extractedCount++;
  if ((fields.area || 0) > 0) extractedCount++;
  if (fields.buildYear) extractedCount++;
  if (fields.margin) extractedCount++;
  if (fields.streetWidth) extractedCount++;
  if ((fields.features || []).length > 0) extractedCount++;
  if (fields.featuresCustom) extractedCount++;

  return { fields, extractedCount };
}
