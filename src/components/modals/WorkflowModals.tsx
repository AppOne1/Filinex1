import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSignature,
  History,
  Info,
  Play,
  Printer,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AlarmItem,
  AlarmSoundType,
  AppConfig,
  ClientRequest,
  CrmLog,
  Property,
  TriggeredAlarmAlert,
} from '../../types';
import { previewAlarmSound } from '../../services/audio';
import { calculateCommission, CommissionResult } from '../../utils/commission';
import {
  formatMoneyDisplay,
  formatMoneyInput,
  getPersianDateTime,
  isRentDeal,
  normalizePersianDate,
  normalizeTime,
  parseMoney,
  toFaDigits,
} from '../../utils/format';
import { MatchResult } from '../../utils/matching';
import { VoiceNotePlayer } from '../VoiceNotePlayer';
import { ModalShell } from './ModalShell';

const inputClass =
  'w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';
const labelClass = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1';

/* ===================== ContractModal ===================== */
export const ContractModal: React.FC<{
  open: boolean;
  property: Property | null;
  onClose: () => void;
  onRegisterTransaction: (prop: Property, result: CommissionResult) => void;
  onPrintReceipt: (prop: Property, result: CommissionResult) => void;
}> = ({ open, property, onClose, onRegisterTransaction, onPrintReceipt }) => {
  const [isAgreed, setIsAgreed] = useState(false);
  const [agreedStr, setAgreedStr] = useState('');

  useEffect(() => {
    if (open) {
      setIsAgreed(false);
      setAgreedStr('');
    }
  }, [open, property?.id]);

  const result = useMemo<CommissionResult | null>(() => {
    if (!property) return null;
    const rentMode = isRentDeal(property.deal);
    return calculateCommission({
      mode: rentMode ? 'rent' : 'sale',
      price: property.price,
      deposit: property.price,
      rent: property.rent,
      isAgreed,
      agreedPerParty: parseMoney(agreedStr),
    });
  }, [property, isAgreed, agreedStr]);

  if (!property || !result) return null;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="نهایی‌سازی قرارداد و محاسبه کمیسیون"
      icon={<FileSignature className="w-4 h-4 text-teal-600" />}
      maxWidthClass="max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={() => onPrintReceipt(property, result)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>پرینت رسید</span>
          </button>
          <button
            type="button"
            onClick={() => onRegisterTransaction(property, result)}
            className="px-4 py-2 rounded-xl accent-bg text-white text-xs font-bold"
          >
            ثبت تراکنش مالی
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
          <div className="text-sm font-extrabold text-slate-900 dark:text-white">
            {property.title}
          </div>
          <div className="text-slate-500 dark:text-slate-400">
            مالک: {property.ownerName} ({toFaDigits(property.ownerPhone)}) · {property.deal} ·{' '}
            {toFaDigits(property.area)} مترمربع
          </div>
          <div className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {isRentDeal(property.deal) ? 'رهن:' : 'قیمت:'} {formatMoneyDisplay(property.price)} تومان
            {isRentDeal(property.deal) && property.rent > 0
              ? ` · اجاره: ${formatMoneyDisplay(property.rent)} تومان`
              : ''}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={isAgreed}
            onChange={(e) => setIsAgreed(e.target.checked)}
            className="w-4 h-4 accent-violet-600"
          />
          <span>محاسبه با مبلغ توافقی</span>
        </label>

        {isAgreed && (
          <div>
            <label className={labelClass}>مبلغ توافقی هر طرف (تومان)</label>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={agreedStr}
              onChange={(e) => setAgreedStr(formatMoneyInput(e.target.value))}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
        )}

        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 divide-y divide-emerald-100 dark:divide-emerald-900/60">
          {result.rows.map((row, idx) => (
            <div
              key={idx}
              className={`py-2 flex items-center justify-between gap-2 text-xs ${
                row.highlight === 'total'
                  ? 'font-black text-sm text-emerald-700 dark:text-emerald-400 pt-3'
                  : row.highlight === 'warning'
                  ? 'text-amber-700 dark:text-amber-400 font-bold'
                  : row.highlight === 'accent'
                  ? 'font-extrabold text-slate-900 dark:text-white'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <div>
                <span>{row.label}</span>
                {row.note && (
                  <span className="block text-[10px] text-rose-600 dark:text-rose-400 font-bold">
                    {row.note}
                  </span>
                )}
              </div>
              <span className="tabular-nums whitespace-nowrap">
                {formatMoneyDisplay(row.value)} تومان
              </span>
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
};

/* ===================== PrintableReceipt (Safe React, zero innerHTML!) ===================== */
export const PrintableReceipt: React.FC<{
  property: Property | null;
  result: CommissionResult | null;
  config: AppConfig;
}> = ({ property, result, config }) => {
  if (!property || !result) return null;

  return (
    <div id="filelinx-print-root" className="hidden print:block text-black bg-white" dir="rtl">
      <div className="text-center border-b-2 border-black pb-4 mb-5">
        <h1 className="text-xl font-black">{config.agencyName || 'املاک فایلینکس'}</h1>
        <p className="text-xs mt-1">
          تلفن: {config.agencyPhone || '—'} | آدرس: {config.agencyAddress || '—'}
        </p>
        <h2 className="text-base font-bold mt-2">صورتحساب کمیسیون مشاور املاک</h2>
      </div>

      <table className="w-full border-collapse text-xs mb-5">
        <tbody>
          <tr>
            <td className="border border-slate-500 p-2 font-bold w-1/3 bg-slate-100">عنوان ملک</td>
            <td className="border border-slate-500 p-2">{property.title}</td>
          </tr>
          <tr>
            <td className="border border-slate-500 p-2 font-bold bg-slate-100">مالک</td>
            <td className="border border-slate-500 p-2">
              {property.ownerName} ({toFaDigits(property.ownerPhone)})
            </td>
          </tr>
          <tr>
            <td className="border border-slate-500 p-2 font-bold bg-slate-100">نوع معامله</td>
            <td className="border border-slate-500 p-2">{property.deal}</td>
          </tr>
          <tr>
            <td className="border border-slate-500 p-2 font-bold bg-slate-100">آدرس</td>
            <td className="border border-slate-500 p-2">{property.address}</td>
          </tr>
        </tbody>
      </table>

      <div className="border border-slate-500 rounded-lg p-3 mb-8">
        {result.rows.map((r, i) => (
          <div
            key={i}
            className="flex justify-between py-1.5 border-b border-dashed border-slate-300 last:border-b-0 text-xs"
          >
            <span className={r.highlight === 'total' ? 'font-black' : ''}>{r.label}</span>
            <span className="font-bold tabular-nums">{formatMoneyDisplay(r.value)} تومان</span>
          </div>
        ))}
      </div>

      <div className="flex justify-between mt-12 text-xs">
        <div className="w-2/5 text-center border-t-2 border-black pt-2 font-bold">
          مهر و امضای مدیریت آژانس
        </div>
        <div className="w-2/5 text-center border-t-2 border-black pt-2 font-bold">
          امضای طرفین قرارداد
        </div>
      </div>
    </div>
  );
};

/* ===================== DetailModal ===================== */
export const DetailModal: React.FC<{
  open: boolean;
  property: Property | null;
  request: ClientRequest | null;
  onClose: () => void;
  onEditProperty: (p: Property) => void;
  onEditRequest: (r: ClientRequest) => void;
  onOpenGallery: (images: string[], idx: number) => void;
}> = ({
  open,
  property,
  request,
  onClose,
  onEditProperty,
  onEditRequest,
  onOpenGallery,
}) => {
  if (!open || (!property && !request)) return null;

  const isProp = Boolean(property);
  const rows: Array<{ label: string; value: string }> = property
    ? [
        { label: 'عنوان فایل', value: property.title },
        {
          label: 'مالک',
          value: `${property.ownerName}${property.ownerPhone ? ` (${toFaDigits(property.ownerPhone)})` : ''}`,
        },
        { label: 'نوع ملک', value: property.type },
        { label: 'نوع معامله', value: property.deal },
        {
          label: isRentDeal(property.deal) ? 'مبلغ رهن' : 'قیمت کل',
          value: `${formatMoneyDisplay(property.price)} تومان`,
        },
        ...(property.rent > 0
          ? [{ label: 'اجاره ماهیانه', value: `${formatMoneyDisplay(property.rent)} تومان` }]
          : []),
        { label: 'متراژ', value: `${toFaDigits(property.area)} مترمربع` },
        { label: 'آدرس', value: property.address },
        { label: 'سال ساخت', value: toFaDigits(property.buildYear || '—') },
        { label: 'تاریخ ثبت', value: toFaDigits(property.date || '—') },
        { label: 'حاشیه ملک', value: property.margin ? `${toFaDigits(property.margin)} متر` : '—' },
        {
          label: 'عرض معبر',
          value: property.streetWidth ? `${toFaDigits(property.streetWidth)} متر` : '—',
        },
        {
          label: 'وضعیت',
          value:
            property.status === 'active'
              ? 'فعال'
              : property.status === 'inactive'
              ? 'غیرفعال'
              : 'در حال بررسی',
        },
        ...(property.colleagueName
          ? [
              {
                label: 'همکار معرف',
                value: `${property.colleagueName} ${property.colleaguePhone ? `(${toFaDigits(property.colleaguePhone)})` : ''} ${property.colleagueOffice || ''}`,
              },
            ]
          : []),
        { label: 'توضیحات', value: property.desc || '—' },
      ]
    : request
    ? [
        { label: 'نام مشتری', value: request.name },
        { label: 'شماره تماس', value: toFaDigits(request.phone) },
        { label: 'نوع ملک', value: request.type },
        { label: 'نوع معامله', value: request.deal },
        {
          label: isRentDeal(request.deal) ? 'حداکثر رهن' : 'حداکثر بودجه',
          value: `${formatMoneyDisplay(request.budget)} تومان`,
        },
        ...(request.rent > 0
          ? [{ label: 'اجاره مدنظر', value: `${formatMoneyDisplay(request.rent)} تومان` }]
          : []),
        { label: 'متراژ مدنظر', value: `${toFaDigits(request.area)} مترمربع` },
        { label: 'سال ساخت مدنظر', value: toFaDigits(request.buildYear || '—') },
        { label: 'تاریخ ثبت', value: toFaDigits(request.date || '—') },
        { label: 'یادداشت', value: request.desc || '—' },
      ]
    : [];

  const features = (property?.features || request?.features || []).concat(
    (property?.featuresCustom || request?.featuresCustom || '')
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean)
  );

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={isProp ? 'جزئیات کامل فایل ملک' : 'جزئیات کامل متقاضی'}
      icon={<Info className="w-4 h-4 accent-text" />}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            بستن
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              if (property) onEditProperty(property);
              else if (request) onEditRequest(request);
            }}
            className="px-4 py-2 rounded-xl accent-bg text-white text-xs font-bold"
          >
            ویرایش
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {(property?.voiceNote || request?.voiceNote) && (
          <VoiceNotePlayer voiceNote={property?.voiceNote || request?.voiceNote} />
        )}

        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-3">
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 font-bold text-slate-600 dark:text-slate-300">
                {r.label}
              </div>
              <div className="col-span-2 p-2.5 text-slate-900 dark:text-white tabular-nums">
                {r.value}
              </div>
            </div>
          ))}
        </div>

        {features.length > 0 && (
          <div>
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              امکانات
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {features.join(' · ')}
            </div>
          </div>
        )}

        {property && property.images && property.images.length > 0 && (
          <div>
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              تصاویر ملک
            </div>
            <div className="flex flex-wrap gap-2">
              {property.images.map((src, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onOpenGallery(property.images, idx)}
                  className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
                >
                  <img src={src} alt={`تصویر ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

/* ===================== SearchResultsModal (Smart Matching) ===================== */
export const SearchResultsModal: React.FC<{
  open: boolean;
  title: string;
  mode: 'requests' | 'properties';
  requestMatches: MatchResult<ClientRequest>[];
  propertyMatches: MatchResult<Property>[];
  onClose: () => void;
  onSelectProperty: (p: Property) => void;
  onSelectRequest: (r: ClientRequest) => void;
}> = ({
  open,
  title,
  mode,
  requestMatches,
  propertyMatches,
  onClose,
  onSelectProperty,
  onSelectRequest,
}) => {
  const count = mode === 'requests' ? requestMatches.length : propertyMatches.length;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={title}
      icon={<Sparkles className="w-4 h-4 text-pink-600" />}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
        >
          بستن
        </button>
      }
    >
      {count === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
          مورد منطبقی با شرایط نوع ملک، نوع معامله، متراژ (±۲۵٪) و بودجه یافت نشد.
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {toFaDigits(count)} مورد منطبق یافت شد (مرتب‌شده بر اساس میزان تطابق)
          </div>

          {mode === 'requests'
            ? requestMatches.map(({ item: r, score, reasons }) => (
                <div
                  key={r.id}
                  onClick={() => {
                    onClose();
                    onSelectRequest(r);
                  }}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 cursor-pointer flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {r.name} ·{' '}
                      <span className="font-normal text-slate-500 tabular-nums">
                        {toFaDigits(r.phone)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                      بودجه: {formatMoneyDisplay(r.budget)} تومان
                      {r.rent > 0 ? ` · اجاره: ${formatMoneyDisplay(r.rent)}` : ''} · متراژ:{' '}
                      {toFaDigits(r.area)} متر
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      {reasons.join(' · ')}
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {toFaDigits(score)}٪
                    </div>
                    <div className="text-[10px] text-slate-400">تطابق</div>
                  </div>
                </div>
              ))
            : propertyMatches.map(({ item: p, score, reasons }) => (
                <div
                  key={p.id}
                  onClick={() => {
                    onClose();
                    onSelectProperty(p);
                  }}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 cursor-pointer flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {p.title}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                      قیمت: {formatMoneyDisplay(p.price)} تومان
                      {p.rent > 0 ? ` · اجاره: ${formatMoneyDisplay(p.rent)}` : ''} · متراژ:{' '}
                      {toFaDigits(p.area)} متر
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{p.address}</div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      {reasons.join(' · ')}
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {toFaDigits(score)}٪
                    </div>
                    <div className="text-[10px] text-slate-400">تطابق</div>
                  </div>
                </div>
              ))}
        </div>
      )}
    </ModalShell>
  );
};

/* ===================== AlarmModal ===================== */
export const AlarmModal: React.FC<{
  open: boolean;
  entityTitle: string;
  alarms: AlarmItem[];
  onClose: () => void;
  onAddAlarm: (alarm: Omit<AlarmItem, 'id' | 'isTriggered'>) => Promise<void>;
  onDeleteAlarm: (alarmId: string) => Promise<void>;
}> = ({ open, entityTitle, alarms, onClose, onAddAlarm, onDeleteAlarm }) => {
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [soundType, setSoundType] = useState<AlarmSoundType>('classic');

  useEffect(() => {
    if (open) {
      const now = getPersianDateTime();
      setTitle('');
      setDesc('');
      setDate(now.date);
      setTime(now.time);
      setSoundType('classic');
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onAddAlarm({
      title: title.trim(),
      description: desc.trim(),
      date: normalizePersianDate(date),
      time: normalizeTime(time),
      soundType,
    });
    setTitle('');
    setDesc('');
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={`تنظیم آلارم: ${entityTitle}`}
      icon={<Bell className="w-4 h-4 text-amber-500" />}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            بستن
          </button>
          <button
            type="submit"
            form="filelinx-alarm-form"
            className="px-5 py-2 rounded-xl accent-bg text-white text-xs font-bold"
          >
            ذخیره آلارم
          </button>
        </>
      }
    >
      <form id="filelinx-alarm-form" onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className={labelClass}>عنوان آلارم *</label>
          <input
            type="text"
            required
            placeholder="مثال: تماس پیگیری با مالک"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>توضیحات</label>
          <textarea
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>تاریخ شمسی *</label>
            <input
              type="text"
              required
              dir="ltr"
              placeholder="1405/09/01"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>ساعت *</label>
            <input
              type="text"
              required
              dir="ltr"
              placeholder="10:30"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className={labelClass}>آهنگ هشدار</label>
            <button
              type="button"
              onClick={() => previewAlarmSound(soundType)}
              className="inline-flex items-center gap-1 text-[11px] font-bold accent-text hover:underline"
            >
              <Play className="w-3 h-3" />
              <span>پخش نمونه</span>
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'classic', label: 'کلاسیک' },
                { id: 'urgent', label: 'اضطراری' },
                { id: 'gentle', label: 'ملایم' },
                { id: 'melody', label: 'ملودی' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSoundType(s.id)}
                className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                  soundType === s.id
                    ? 'accent-bg text-white border-transparent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
            آلارم‌های ثبت‌شده ({toFaDigits(alarms.length)})
          </div>
          {alarms.length === 0 ? (
            <p className="text-[11px] text-slate-400">آلارمی ثبت نشده است.</p>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {alarms.map((a) => (
                <div
                  key={a.id}
                  className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {a.title} {a.isTriggered ? '(اجرا شده)' : ''}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {toFaDigits(a.date)} ساعت {toFaDigits(a.time)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAlarm(a.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </form>
    </ModalShell>
  );
};

/* ===================== CrmTimelineModal ===================== */
export const CrmTimelineModal: React.FC<{
  open: boolean;
  customerTitle: string;
  logs: CrmLog[];
  onClose: () => void;
  onAddLog: (desc: string) => Promise<void>;
}> = ({ open, customerTitle, logs, onClose, onAddLog }) => {
  const [desc, setDesc] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!desc.trim()) return;
    await onAddLog(desc.trim());
    setDesc('');
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={`پرونده پیگیری (CRM): ${customerTitle}`}
      icon={<History className="w-4 h-4 text-cyan-600" />}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <label className={labelClass}>ثبت رویداد یا تماس جدید</label>
          <textarea
            rows={2}
            required
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="جزئیات تماس، بازدید یا توافق انجام‌شده..."
            className={inputClass}
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl accent-bg text-white text-xs font-bold"
          >
            ثبت در تاریخچه
          </button>
        </form>

        <div className="space-y-2">
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
            تاریخچه رویدادها
          </h4>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              هنوز رویدادی برای این پرونده ثبت نشده است.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-2 border-r border-slate-200 dark:border-slate-700">
              {logs.map((l) => (
                <div
                  key={l.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1"
                >
                  <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                    {toFaDigits(l.date)}
                  </div>
                  <div className="text-slate-800 dark:text-slate-200 leading-relaxed">{l.desc}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

/* ===================== ReminderModal (General Dashboard Reminders - previously dead!) ===================== */
export const ReminderModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSave: (title: string, date: string, time: string) => Promise<void>;
}> = ({ open, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

  useEffect(() => {
    if (open) {
      const now = getPersianDateTime();
      setTitle('');
      setDate(now.date);
      setTime(now.time);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSave(title.trim(), normalizePersianDate(date), normalizeTime(time));
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="ثبت یادآوری جدید"
      icon={<Clock className="w-4 h-4 accent-text" />}
      maxWidthClass="max-w-sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            انصراف
          </button>
          <button
            type="submit"
            form="filelinx-reminder-form"
            className="px-5 py-2 rounded-xl accent-bg text-white text-xs font-bold"
          >
            ذخیره یادآوری
          </button>
        </>
      }
    >
      <form id="filelinx-reminder-form" onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className={labelClass}>عنوان یادآوری *</label>
          <input
            type="text"
            required
            placeholder="مثال: تمدید آگهی‌های هفته"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>تاریخ</label>
            <input
              type="text"
              dir="ltr"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>ساعت</label>
            <input
              type="text"
              dir="ltr"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

/* ===================== AboutModal ===================== */
export const AboutModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  <ModalShell
    open={open}
    onClose={onClose}
    title="درباره فایلینکس"
    icon={<Info className="w-4 h-4 accent-text" />}
    maxWidthClass="max-w-lg"
    footer={
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 rounded-xl accent-bg text-white text-xs font-bold"
      >
        بستن
      </button>
    }
  >
    <div className="space-y-3 text-xs leading-7 text-slate-700 dark:text-slate-300">
      <p>
        <strong>فایلینکس</strong> یک سامانه جامع و مستقل برای مدیریت فایل‌های املاک، متقاضیان،
        تطبیق هوشمند، پرونده پیگیری مشتریان (CRM)، محاسبه کمیسیون، گزارش فصلی ارزش افزوده و امور
        مالی آژانس‌های املاک است.
      </p>
      <p>
        تمامی اطلاعات به صورت امن در پایگاه داده محلی مرورگر (IndexedDB) ذخیره می‌شوند و قابلیت
        پشتیبان‌گیری و بازیابی کامل دارند.
      </p>
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-center text-slate-500">
        طراحی و توسعه اختصاصی توسط <strong>سید حسن علوی</strong>
        <br />
        پشتیبانی: 09155304248 · alavinia.sh@gmail.com
      </div>
    </div>
  </ModalShell>
);

/* ===================== LightboxModal ===================== */
export const LightboxModal: React.FC<{
  images: string[];
  index: number;
  onClose: () => void;
  onChangeIndex: (next: number) => void;
}> = ({ images, index, onClose, onChangeIndex }) => {
  useEffect(() => {
    if (images.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // Fixed RTL arrow navigation: Right arrow = previous, Left arrow = next
      if (e.key === 'ArrowRight') onChangeIndex((index - 1 + images.length) % images.length);
      if (e.key === 'ArrowLeft') onChangeIndex((index + 1) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [images, index, onClose, onChangeIndex]);

  if (images.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
      >
        <X className="w-5 h-5" />
      </button>

      {images.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => onChangeIndex((index - 1 + images.length) % images.length)}
            className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => onChangeIndex((index + 1) % images.length)}
            className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        </>
      )}

      <img
        src={images[index]}
        alt={`تصویر ${index + 1}`}
        className="max-w-[90vw] max-h-[80vh] object-contain rounded-xl"
      />
      <div className="mt-3 text-xs text-white/75 tabular-nums">
        {toFaDigits(index + 1)} از {toFaDigits(images.length)}
      </div>
    </div>
  );
};

/* ===================== ConfirmDialog ===================== */
export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  message,
  confirmText = 'تایید',
  danger = true,
  onCancel,
  onConfirm,
}) => (
  <ModalShell
    open={open}
    onClose={onCancel}
    title={title}
    icon={<AlertTriangle className="w-4 h-4 text-amber-500" />}
    maxWidthClass="max-w-sm"
    footer={
      <>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
        >
          انصراف
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`px-4 py-2 rounded-xl text-white text-xs font-bold ${
            danger ? 'bg-rose-600 hover:bg-rose-700' : 'accent-bg'
          }`}
        >
          {confirmText}
        </button>
      </>
    }
  >
    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
  </ModalShell>
);

/* ===================== ActiveAlarmAlertModal ===================== */
export const ActiveAlarmAlertModal: React.FC<{
  alert: TriggeredAlarmAlert | null;
  onDismiss: () => void;
}> = ({ alert, onDismiss }) => {
  if (!alert) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 rounded-2xl p-6 text-center shadow-2xl space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
          <Volume2 className="w-7 h-7" />
        </div>
        <div>
          <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
            زمان یادآور فرا رسید
          </div>
          <h3 className="text-base font-black text-slate-900 dark:text-white mt-1">
            {alert.alarm.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            مربوط به: {alert.entityTitle}
          </p>
          {alert.alarm.description && (
            <p className="text-xs text-slate-700 dark:text-slate-300 mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              {alert.alarm.description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
        >
          قطع آلارم و تایید
        </button>
      </div>
    </div>
  );
};
