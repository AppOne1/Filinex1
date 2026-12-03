import 'dotenv/config';
import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, Schema } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // 8 MB max decoded audio

const ALLOWED_AUDIO_MIMES: Record<string, string> = {
  'audio/webm': 'audio/webm',
  'audio/mp4': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/mpeg': 'audio/mp3',
  'audio/x-mpeg': 'audio/mp3',
  'audio/mp3': 'audio/mp3',
  'audio/ogg': 'audio/ogg',
  'application/ogg': 'audio/ogg',
  'audio/opus': 'audio/ogg',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/aac': 'audio/aac',
  'audio/flac': 'audio/flac',
  'audio/3gpp': 'audio/3gpp',
  'audio/amr': 'audio/amr',
};

function normalizeMime(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const base = raw.split(';')[0].trim().toLowerCase();
  return ALLOWED_AUDIO_MIMES[base] || null;
}

class AudioValidationError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

async function transcribeAudioWithGemini(
  ai: GoogleGenAI,
  audioBase64Raw: string,
  mimeTypeRaw: unknown
): Promise<string> {
  let inferredMime = mimeTypeRaw;
  if (!inferredMime && audioBase64Raw.startsWith('data:')) {
    const match = audioBase64Raw.match(/^data:([^;,]+)/i);
    if (match) inferredMime = match[1];
  }

  const normalizedMime = normalizeMime(inferredMime);
  if (!normalizedMime) {
    throw new AudioValidationError(400, 'فرمت فایل صوتی پشتیبانی نمی‌شود.');
  }

  const cleanBase64 = audioBase64Raw.replace(/^data:[^,]+,/, '').replace(/\s+/g, '');
  if (!cleanBase64) {
    throw new AudioValidationError(400, 'محتوای فایل صوتی خالی است.');
  }

  const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (estimatedBytes > MAX_AUDIO_BYTES) {
    throw new AudioValidationError(413, 'حجم فایل صوتی بیش از حد مجاز (۸ مگابایت) است.');
  }

  const audioPart = {
    inlineData: {
      mimeType: normalizedMime,
      data: cleanBase64,
    },
  };
  const transcribePrompt =
    'این فایل صوتی به زبان فارسی و مربوط به ثبت فایل ملک یا متقاضی در آژانس املاک ایران است. لطفاً تمام جملات، اعداد، قیمت‌ها، متراژ، آدرس، نام اشخاص و شماره‌های تلفن را با دقت کامل به فارسی رونویسی کن. اگر هیچ گفتاری در صوت نبود فقط رشته خالی برگردان. فقط متن رونویسی‌شده را برگردان و توضیح اضافه ننویس.';

  let transcribed = '';

  try {
    const transcribeResp = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: { parts: [audioPart, { text: transcribePrompt }] },
      })
    );
    transcribed = (transcribeResp.text || '').trim();
  } catch (err) {
    console.warn(
      '[voice/transcribe] gemini-3.5-transcribe fallback to gemini-4-hydrogen:',
      err instanceof Error ? err.message : err
    );
  }

  if (!transcribed) {
    const fallbackResp = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [audioPart, { text: transcribePrompt }] },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );
    transcribed = (fallbackResp.text || '').trim();
  }

  // Clean accidental empty/placeholder markers from silent recordings
  const cleaned = transcribed.replace(/^["'«»`\s]+|["'«»`\s]+$/g, '').trim();
  if (/^(?:empty|silence|silent|none|null|ندارد|سکوت|خالی|""|'')$/i.test(cleaned)) {
    return '';
  }
  return cleaned;
}

function sanitizeStringList(input: unknown, fallback: string[], maxItems = 40): string[] {
  if (!Array.isArray(input)) return fallback;
  const cleaned = input
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, maxItems);
  return cleaned.length > 0 ? cleaned : fallback;
}

function toEnglishDigits(str: string): string {
  return str
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function sanitizeNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return Math.round(val);
  }
  if (typeof val === 'string') {
    const cleaned = toEnglishDigits(val).replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed);
  }
  return 0;
}

function sanitizeText(val: unknown, maxLen = 300): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function pickClosestOption(value: string, options: string[]): string {
  if (!value || options.length === 0) return options[0] || '';
  const clean = value.trim();
  const exact = options.find((o) => o === clean);
  if (exact) return exact;
  const partial = options.find((o) => o.includes(clean) || clean.includes(o));
  return partial || options[0] || '';
}

const PROPERTY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    ownerName: { type: Type.STRING, description: 'نام و نام خانوادگی مالک ملک' },
    ownerPhone: { type: Type.STRING, description: 'شماره تماس مالک فقط با ارقام انگلیسی مثل 09151234567' },
    title: { type: Type.STRING, description: 'عنوان کوتاه و حرفه‌ای فایل ملک به فارسی' },
    type: { type: Type.STRING, description: 'نوع ملک دقیقاً مطابق یکی از گزینه‌های مجاز' },
    deal: { type: Type.STRING, description: 'نوع معامله دقیقاً مطابق یکی از گزینه‌های مجاز' },
    price: {
      type: Type.NUMBER,
      description: 'قیمت کل ملک (برای فروش/پیش‌فروش) یا مبلغ رهن/ودیعه (برای رهن و اجاره) به تومان، عدد صحیح کامل',
    },
    rent: {
      type: Type.NUMBER,
      description: 'مبلغ اجاره ماهیانه به تومان (فقط برای معاملات رهن و اجاره، در غیر این صورت 0)',
    },
    area: { type: Type.NUMBER, description: 'متراژ ملک به مترمربع (عدد)' },
    address: { type: Type.STRING, description: 'آدرس، خیابان، بلوار یا محدوده ملک' },
    buildYear: { type: Type.STRING, description: 'سال ساخت شمسی مثل 1402 یا 1398 (فقط ۴ رقم انگلیسی یا خالی)' },
    margin: { type: Type.STRING, description: 'حاشیه یا بر ملک به متر (فقط عدد یا خالی)' },
    streetWidth: { type: Type.STRING, description: 'عرض معبر یا کوچه به متر (فقط عدد یا خالی)' },
    features: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'امکانات ذکر شده که در لیست امکانات مجاز وجود دارند',
    },
    featuresCustom: {
      type: Type.STRING,
      description: 'سایر امکانات ذکرشده خارج از لیست مجاز (با ویرگول فارسی جدا شود)',
    },
    colleagueName: { type: Type.STRING, description: 'نام همکار معرف در صورت ذکر شدن' },
    colleaguePhone: { type: Type.STRING, description: 'تلفن همکار معرف در صورت ذکر شدن' },
    colleagueOffice: { type: Type.STRING, description: 'نام یا آدرس دفتر همکار در صورت ذکر شدن' },
    desc: { type: Type.STRING, description: 'توضیحات تکمیلی، تعداد خواب، طبقه، جهت، سند یا نکات اضافه' },
  },
  required: [
    'ownerName',
    'ownerPhone',
    'title',
    'type',
    'deal',
    'price',
    'rent',
    'area',
    'address',
    'buildYear',
    'margin',
    'streetWidth',
    'features',
    'featuresCustom',
    'colleagueName',
    'colleaguePhone',
    'colleagueOffice',
    'desc',
  ],
};

const REQUEST_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: 'نام و نام خانوادگی مشتری یا متقاضی' },
    phone: { type: Type.STRING, description: 'شماره تماس متقاضی فقط با ارقام انگلیسی مثل 09151234567' },
    type: { type: Type.STRING, description: 'نوع ملک مدنظر دقیقاً مطابق یکی از گزینه‌های مجاز' },
    deal: { type: Type.STRING, description: 'نوع معامله مدنظر دقیقاً مطابق یکی از گزینه‌های مجاز' },
    budget: {
      type: Type.NUMBER,
      description: 'حداکثر بودجه خرید یا حداکثر مبلغ رهن/ودیعه به تومان (عدد صحیح کامل)',
    },
    rent: {
      type: Type.NUMBER,
      description: 'حداکثر اجاره ماهیانه به تومان (برای رهن و اجاره، در غیر این صورت 0)',
    },
    area: { type: Type.NUMBER, description: 'متراژ مدنظر به مترمربع (عدد)' },
    buildYear: { type: Type.STRING, description: 'سال ساخت مدنظر به شمسی (مثلاً 1400 یا خالی)' },
    margin: { type: Type.STRING, description: 'حاشیه مدنظر به متر یا خالی' },
    streetWidth: { type: Type.STRING, description: 'عرض معبر مدنظر به متر یا خالی' },
    features: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'امکانات مورد نیاز که در لیست امکانات مجاز وجود دارند',
    },
    featuresCustom: {
      type: Type.STRING,
      description: 'سایر امکانات مورد نیاز خارج از لیست مجاز (با ویرگول فارسی)',
    },
    desc: { type: Type.STRING, description: 'مناطق مدنظر، تعداد خواب، طبقه، شرایط پرداخت و سایر یادداشت‌ها' },
  },
  required: [
    'name',
    'phone',
    'type',
    'deal',
    'budget',
    'rent',
    'area',
    'buildYear',
    'margin',
    'streetWidth',
    'features',
    'featuresCustom',
    'desc',
  ],
};

function countFilledFields(mode: 'property' | 'request', data: Record<string, unknown>): number {
  const keys =
    mode === 'property'
      ? [
          'ownerName',
          'ownerPhone',
          'title',
          'type',
          'deal',
          'price',
          'rent',
          'area',
          'address',
          'buildYear',
          'margin',
          'streetWidth',
          'features',
          'featuresCustom',
          'colleagueName',
          'desc',
        ]
      : [
          'name',
          'phone',
          'type',
          'deal',
          'budget',
          'rent',
          'area',
          'buildYear',
          'margin',
          'streetWidth',
          'features',
          'featuresCustom',
          'desc',
        ];

  let count = 0;
  for (const k of keys) {
    const val = data[k];
    if (typeof val === 'number' && val > 0) count++;
    else if (typeof val === 'string' && val.trim().length > 0) count++;
    else if (Array.isArray(val) && val.length > 0) count++;
  }
  return count;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiAvailable: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Fast Audio-to-Persian-Text Transcription Endpoint (for immediate live preview after recording)
  app.post('/api/voice/transcribe', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error: 'سرویس تبدیل صوت به متن ابری پیکربندی نشده است.',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const audioBase64Raw = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      if (!audioBase64Raw) {
        res.status(400).json({ error: 'هیچ فایل صوتی برای تبدیل به متن ارسال نشده است.' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const transcript = await transcribeAudioWithGemini(ai, audioBase64Raw, body.mimeType);
      if (!transcript) {
        res.status(422).json({
          error: 'گفتار واضحی در فایل صوتی تشخیص داده نشد. لطفاً نزدیک‌تر به میکروفون صحبت کنید.',
        });
        return;
      }

      res.json({ transcript });
    } catch (err) {
      if (err instanceof AudioValidationError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('[/api/voice/transcribe] error:', err);
      res.status(500).json({
        error: 'خطا در تبدیل صوت به متن رخ داد. لطفاً دوباره امتحان کنید یا از دیکته زنده استفاده نمایید.',
      });
    }
  });

  // Hybrid Cloud AI Voice Parsing Proxy (keeps GEMINI_API_KEY strictly server-side)
  app.post('/api/voice/parse', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(503).json({
          error: 'سرویس هوش مصنوعی ابری در حال حاضر پیکربندی نشده است. می‌توانید از تحلیل سریع آفلاین استفاده کنید.',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const mode = body.mode === 'request' ? 'request' : body.mode === 'property' ? 'property' : null;
      if (!mode) {
        res.status(400).json({ error: 'نوع فرم (ملک یا متقاضی) نامعتبر است.' });
        return;
      }

      const audioBase64Raw = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const clientTranscript = typeof body.transcript === 'string' ? body.transcript.trim().slice(0, 6000) : '';

      if (!audioBase64Raw && !clientTranscript) {
        res.status(400).json({ error: 'هیچ فایل صوتی یا متنی برای تحلیل ارسال نشده است.' });
        return;
      }

      const propertyTypes = sanitizeStringList(body.propertyTypes, [
        'آپارتمان',
        'ویلایی',
        'زمین',
        'مغازه و تجاری',
        'اداری',
        'باغ و ویلا',
      ]);
      const dealTypes = sanitizeStringList(body.dealTypes, [
        'فروش',
        'رهن و اجاره',
        'رهن کامل',
        'پیش‌فروش',
        'معاوضه',
        'مشارکت در ساخت',
      ]);
      const featuresList = sanitizeStringList(body.features, [
        'آسانسور',
        'پارکینگ',
        'انباری',
        'تراس / بالکن',
        'پکیج',
        'کولر گازی',
        'سند تک‌برگ',
      ]);

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      let finalTranscript = clientTranscript;
      const skipTranscribe = Boolean(body.skipTranscribe) && Boolean(clientTranscript);

      // Step 1: High-accuracy Persian transcription if audio was supplied and not already transcribed
      if (audioBase64Raw && !skipTranscribe) {
        try {
          const transcribed = await transcribeAudioWithGemini(ai, audioBase64Raw, body.mimeType);
          if (transcribed) {
            finalTranscript = transcribed;
          }
        } catch (err) {
          if (err instanceof AudioValidationError) {
            res.status(err.status).json({ error: err.message });
            return;
          }
          // If client already has edited text, allow continuing; otherwise bubble error
          if (!finalTranscript) {
            throw err;
          }
        }
      }

      if (!finalTranscript) {
        res.status(422).json({
          error: 'گفتار قابل تشخیصی در فایل صوتی یافت نشد. لطفاً با صدای واضح‌تر صحبت کنید و دوباره امتحان کنید.',
        });
        return;
      }

      // Step 2: Structured JSON extraction via gemini-4-hydrogen
      const systemInstruction = `تو یک دستیار متخصص تحلیل اطلاعات آژانس املاک ایران هستی.
متن فارسی گفتاری کاربر را تحلیل کن و فیلدهای ساختاریافته را دقیقاً مطابق اسکیمای JSON برگردان.

قوانین بسیار مهم:
1. واحد تمام قیمت‌ها، بودجه، رهن و اجاره حتماً «تومان» به صورت عدد صحیح کامل باشد.
   - مثال: «چهار میلیارد و دویست» یا «۴ میلیارد و ۲۰۰ میلیون» -> 4200000000
   - مثال: «پونصد تومن رهن» یا «پانصد میلیون رهن» -> 500000000
   - مثال: «دوازده تومن اجاره» یا «۱۲ میلیون اجاره» -> 12000000
   - اگر مبلغ به «ریال» گفته شد، به تومان (تقسیم بر ۱۰) تبدیل کن.
2. نوع ملک (type) باید دقیقاً یکی از این گزینه‌ها باشد: ${JSON.stringify(propertyTypes)}
3. نوع معامله (deal) باید دقیقاً یکی از این گزینه‌ها باشد: ${JSON.stringify(dealTypes)}
4. آرایه features فقط باید شامل مواردی از این لیست باشد که در متن به آن‌ها اشاره شده: ${JSON.stringify(featuresList)}
   سایر امکانات اضافی خارج از این لیست را در featuresCustom با ویرگول فارسی بنویس.
5. شماره تلفن‌ها را بدون خط تیره و فقط با ارقام انگلیسی (مثل 09151234567) بنویس.
6. اگر عنوان صریحی برای ملک گفته نشد، یک عنوان حرفه‌ای و کوتاه از ترکیب نوع ملک، متراژ و محدوده بساز (مثلاً «آپارتمان ۱۲۰ متری وکیل‌آباد»).
7. اگر سال ساخت با عبارت «نوساز» یا «کلید نخورده» بیان شد، سال 1404 یا 1405 قرار بده. اگر سال ساخت ۲ رقمی بود (مثل «ساخت ۹۸») به ۴ رقمی شمسی («1398») تبدیل کن.
8. برای فیلدهایی که در متن نیامده‌اند، مقدار خالی "" یا 0 یا آرایه خالی [] قرار بده و هرگز اطلاعات ساختگی نساز.`;

      const extractionResp = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `نوع فرم: ${mode === 'property' ? 'ثبت فایل ملک جدید' : 'ثبت متقاضی و مشتری جدید'}\n\nمتن گفتار:\n${finalTranscript}`,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: mode === 'property' ? PROPERTY_RESPONSE_SCHEMA : REQUEST_RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      const rawJson = (extractionResp.text || '').trim();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        res.status(502).json({
          error: 'پاسخ هوش مصنوعی ساختار معتبری نداشت. می‌توانید از دکمه تحلیل آفلاین استفاده کنید.',
          transcript: finalTranscript,
        });
        return;
      }

      const rawFeatures = Array.isArray(parsed.features)
        ? parsed.features
            .filter((f): f is string => typeof f === 'string')
            .map((f) => f.trim())
            .filter((f) => featuresList.includes(f))
        : [];
      const uniqueFeatures = Array.from(new Set(rawFeatures));

      const cleanPhone = (v: unknown) =>
        toEnglishDigits(sanitizeText(v, 30)).replace(/[^0-9+]/g, '').slice(0, 15);

      const cleanYear = (v: unknown) => {
        const digits = toEnglishDigits(sanitizeText(v, 10)).replace(/[^0-9]/g, '');
        if (digits.length === 2) {
          const num = parseInt(digits, 10);
          return num <= 10 ? `14${digits}` : `13${digits}`;
        }
        return digits.slice(0, 4);
      };

      const draft =
        mode === 'property'
          ? {
              ownerName: sanitizeText(parsed.ownerName, 100),
              ownerPhone: cleanPhone(parsed.ownerPhone),
              title: sanitizeText(parsed.title, 140),
              type: pickClosestOption(sanitizeText(parsed.type, 60), propertyTypes),
              deal: pickClosestOption(sanitizeText(parsed.deal, 60), dealTypes),
              price: sanitizeNumber(parsed.price),
              rent: sanitizeNumber(parsed.rent),
              area: sanitizeNumber(parsed.area),
              address: sanitizeText(parsed.address, 250),
              buildYear: cleanYear(parsed.buildYear),
              margin: toEnglishDigits(sanitizeText(parsed.margin, 20)).replace(/[^0-9.]/g, ''),
              streetWidth: toEnglishDigits(sanitizeText(parsed.streetWidth, 20)).replace(/[^0-9.]/g, ''),
              features: uniqueFeatures,
              featuresCustom: sanitizeText(parsed.featuresCustom, 200),
              colleagueName: sanitizeText(parsed.colleagueName, 100),
              colleaguePhone: cleanPhone(parsed.colleaguePhone),
              colleagueOffice: sanitizeText(parsed.colleagueOffice, 140),
              desc: sanitizeText(parsed.desc, 600),
            }
          : {
              name: sanitizeText(parsed.name, 100),
              phone: cleanPhone(parsed.phone),
              type: pickClosestOption(sanitizeText(parsed.type, 60), propertyTypes),
              deal: pickClosestOption(sanitizeText(parsed.deal, 60), dealTypes),
              budget: sanitizeNumber(parsed.budget),
              rent: sanitizeNumber(parsed.rent),
              area: sanitizeNumber(parsed.area),
              buildYear: cleanYear(parsed.buildYear),
              margin: toEnglishDigits(sanitizeText(parsed.margin, 20)).replace(/[^0-9.]/g, ''),
              streetWidth: toEnglishDigits(sanitizeText(parsed.streetWidth, 20)).replace(/[^0-9.]/g, ''),
              features: uniqueFeatures,
              featuresCustom: sanitizeText(parsed.featuresCustom, 200),
              desc: sanitizeText(parsed.desc, 600),
            };

      res.json({
        transcript: finalTranscript,
        draft,
        extractedFieldsCount: countFilledFields(mode, draft),
        engine: 'cloud-ai',
      });
    } catch (err) {
      console.error('[/api/voice/parse] error:', err);
      res.status(500).json({
        error:
          'خطا در ارتباط با سرویس تحلیل صوتی ابری رخ داد. می‌توانید با یک لمس از تحلیل سریع آفلاین استفاده کنید.',
      });
    }
  });

  const httpServer = http.createServer(app);

  // Dev vs Production Vite / Static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Filelinx server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Filelinx server:', err);
  process.exit(1);
});
