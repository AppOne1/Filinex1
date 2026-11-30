import {
  Agent,
  AppConfig,
  BankCard,
  ClientRequest,
  CrmLog,
  GeneralReminder,
  Property,
  Transaction,
  UserAccount,
} from '../types';
import { getPersianDateTime } from '../utils/format';

export const DB_NAME = 'FilelinxDB_v4';
export const DB_VERSION = 1;

export const STORE_NAMES = [
  'settings',
  'config',
  'properties',
  'requests',
  'bankCards',
  'transactions',
  'crmLogs',
  'reminders',
  'agents',
  'users',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

export function initDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const database = (e.target as IDBOpenDBRequest).result;
      for (const store of STORE_NAMES) {
        if (!database.objectStoreNames.contains(store)) {
          database.createObjectStore(store, { keyPath: 'id', autoIncrement: true });
        }
      }
    };
    req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
    req.onerror = () => {
      dbPromise = null;
      reject(new Error('خطا در باز کردن پایگاه داده مرورگر (IndexedDB)'));
    };
  });
  return dbPromise;
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function getById<T>(store: StoreName, id: number): Promise<T | undefined> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function sanitizeForStore<T>(data: T): T {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const clone = { ...(data as Record<string, unknown>) };
    if (
      'id' in clone &&
      (clone.id === undefined ||
        clone.id === null ||
        clone.id === '' ||
        (typeof clone.id === 'number' && Number.isNaN(clone.id)))
    ) {
      delete clone.id;
    }
    return clone as T;
  }
  return data;
}

export async function addRecord<T>(store: StoreName, data: T): Promise<number> {
  const db = await initDB();
  const cleanData = sanitizeForStore(data);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).add(cleanData);
    req.onsuccess = () => resolve(req.result as number);
    req.onerror = () => reject(req.error);
  });
}

export async function putRecord<T>(store: StoreName, data: T): Promise<void> {
  const db = await initDB();
  const cleanData = sanitizeForStore(data);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).put(cleanData);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteRecord(store: StoreName, id: number): Promise<void> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function clearStore(store: StoreName): Promise<void> {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function getDefaultConfig(): AppConfig {
  return {
    id: 1,
    agencyName: 'املاک فایلینکس',
    agencyPhone: '09155304248',
    agencyAddress: 'مشهد، بلوار وکیل‌آباد',
    propertyTypes: ['آپارتمان', 'ویلایی', 'تجاری', 'زمین', 'اداری'],
    dealTypes: ['فروش', 'رهن و اجاره', 'پیش‌فروش', 'مشارکت در ساخت'],
    features: ['آسانسور', 'پارکینگ', 'انباری', 'بالکن', 'استخر', 'نگهبانی ۲۴ ساعته', 'سیستم هوشمند'],
    proUnlocked: false,
  };
}

export async function ensureConfig(): Promise<AppConfig> {
  const existing = await getById<AppConfig>('config', 1);
  if (existing) {
    return {
      ...getDefaultConfig(),
      ...existing,
      id: 1,
    };
  }
  const def = getDefaultConfig();
  await putRecord('config', def);
  return def;
}

export async function exportFullBackup(): Promise<Record<string, unknown[]>> {
  const payload: Record<string, unknown[]> = {};
  for (const store of STORE_NAMES) {
    payload[store] = await getAll(store);
  }
  return payload;
}

export async function importFullBackup(rawJson: string): Promise<void> {
  const parsed = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('ساختار فایل پشتیبان نامعتبر است');
  }
  const hasKnownStore = STORE_NAMES.some((s) => Array.isArray(parsed[s]));
  if (!hasKnownStore) {
    throw new Error('فایل انتخاب‌شده مربوط به فایلینکس نیست');
  }

  for (const store of STORE_NAMES) {
    if (Array.isArray(parsed[store])) {
      await clearStore(store);
      for (const item of parsed[store]) {
        if (item && typeof item === 'object') {
          await putRecord(store, item);
        }
      }
    }
  }
}

export async function seedDemoWorkspace(username: string): Promise<void> {
  const existingProps = await getAll<Property>('properties');
  if (existingProps.length > 0) return;

  const { date } = getPersianDateTime();

  const demoProps: Omit<Property, 'id'>[] = [
    {
      ownerName: 'مهندس محمدرضا کاظمی',
      ownerPhone: '09151112233',
      title: 'آپارتمان تک‌واحدی مدرن الهیه',
      type: 'آپارتمان',
      deal: 'فروش',
      price: 8_500_000_000,
      rent: 0,
      area: 165,
      address: 'بلوار الهیه، رحمانیه ۱۲، پلاک ۴۴',
      features: ['آسانسور', 'پارکینگ', 'انباری', 'بالکن', 'سیستم هوشمند'],
      featuresCustom: 'کابینت چوب، داکت اسپلیت',
      buildYear: '1403',
      date,
      margin: '12',
      streetWidth: '20',
      colleagueName: '',
      colleaguePhone: '',
      colleagueOffice: '',
      desc: 'نورگیر عالی از دو جهت، سند ملکی آماده انتقال، بدون مشرف.',
      images: [],
      status: 'active',
      isArchived: false,
      createdBy: username,
      alarms: [
        {
          id: 'demo-alarm-1',
          title: 'پیگیری بازدید عصر با مالک',
          description: 'هماهنگی کلید برای بازدید ساعت ۱۸',
          date,
          time: '17:30',
          soundType: 'classic',
          isTriggered: false,
        },
      ],
    },
    {
      ownerName: 'خانم سارا رضایی',
      ownerPhone: '09154445566',
      title: 'واحد دوخوابه بازسازی‌شده سجاد',
      type: 'آپارتمان',
      deal: 'رهن و اجاره',
      price: 500_000_000,
      rent: 18_000_000,
      area: 115,
      address: 'بلوار سجاد، بزرگمهر شمالی ۸',
      features: ['آسانسور', 'پارکینگ', 'انباری'],
      featuresCustom: 'پکیج رادیاتور، کف پارکت',
      buildYear: '1398',
      date,
      margin: '10',
      streetWidth: '16',
      colleagueName: 'املاک پارس',
      colleaguePhone: '09159998877',
      colleagueOffice: 'حاشیه سجاد',
      desc: 'تخلیه آماده تحویل، قابل تبدیل جزئی.',
      images: [],
      status: 'review',
      isArchived: false,
      createdBy: username,
      alarms: [],
    },
    {
      ownerName: 'آقای حسین مرادی',
      ownerPhone: '09157778899',
      title: 'ویلایی ۲۵۰ متری مناسب سکونت و ساخت',
      type: 'ویلایی',
      deal: 'فروش',
      price: 16_200_000_000,
      rent: 0,
      area: 250,
      address: 'احمدآباد، خیابان ابوذر غفاری',
      features: ['پارکینگ', 'انباری', 'بالکن'],
      featuresCustom: 'حیاط مشجر، دو طبقه مستقل',
      buildYear: '1394',
      date,
      margin: '10',
      streetWidth: '12',
      colleagueName: '',
      colleaguePhone: '',
      colleagueOffice: '',
      desc: 'تراکم متوسط، دسترسی سریع به مترو.',
      images: [],
      status: 'active',
      isArchived: false,
      createdBy: username,
      alarms: [],
    },
  ];

  const propIds: number[] = [];
  for (const p of demoProps) {
    propIds.push(await addRecord('properties', p));
  }

  const demoRequests: Omit<ClientRequest, 'id'>[] = [
    {
      name: 'دکتر امیرحسین نوری',
      phone: '09123456789',
      type: 'آپارتمان',
      deal: 'فروش',
      budget: 9_000_000_000,
      rent: 0,
      area: 160,
      buildYear: '1400 به بالا',
      date,
      margin: '10',
      streetWidth: '16',
      features: ['آسانسور', 'پارکینگ', 'انباری'],
      featuresCustom: 'ترجیحاً طبقه سوم به بالا',
      desc: 'مناطق الهیه یا وکیل‌آباد، خرید نقدی آماده قرارداد.',
      createdBy: username,
      alarms: [],
    },
    {
      name: 'آقای مهدی کریمی',
      phone: '09351234567',
      type: 'آپارتمان',
      deal: 'رهن و اجاره',
      budget: 600_000_000,
      rent: 20_000_000,
      area: 110,
      buildYear: '1395 به بالا',
      date,
      margin: '',
      streetWidth: '',
      features: ['آسانسور', 'پارکینگ'],
      featuresCustom: '',
      desc: 'خانواده ۳ نفره، محدوده سجاد یا ملک‌آباد.',
      createdBy: username,
      alarms: [],
    },
  ];

  for (const r of demoRequests) {
    await addRecord('requests', r);
  }

  const cardId = await addRecord<Omit<BankCard, 'id'>>('bankCards', {
    title: 'حساب اصلی دفتر (بانک ملت)',
    number: '6104-3378-1122-4455',
    owner: 'مدیریت املاک فایلینکس',
    balance: 145_000_000,
    note: 'حساب واریز کمیسیون‌های فروش و اجاره',
  });

  await addRecord<Omit<Transaction, 'id'>>('transactions', {
    cardId,
    cardTitle: 'حساب اصلی دفتر (بانک ملت)',
    type: 'درآمد',
    amount: 25_500_000,
    title: 'کمیسیون قرارداد آپارتمان الهیه',
    propertyId: propIds[0],
    propertyName: 'آپارتمان تک‌واحدی مدرن الهیه',
    colleagueStatus: '-',
    vatAmount: 2_550_000,
    date,
  });

  await addRecord<Omit<GeneralReminder, 'id'>>('reminders', {
    title: 'بررسی اظهارنامه ارزش افزوده فصلی',
    time: '11:00',
    date,
    done: false,
  });

  await addRecord<Omit<CrmLog, 'id'>>('crmLogs', {
    entityId: `property_${propIds[0]}`,
    desc: 'تماس با مالک و تایید قیمت نهایی فایل انجام شد.',
    date: `${date} 10:15`,
  });
}

export type { Agent, UserAccount };
