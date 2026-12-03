import React, { useMemo, useState } from 'react';
import {
  Archive,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FileSignature,
  History,
  Image as ImageIcon,
  MapPin,
  Mic,
  MoreVertical,
  Pencil,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  XCircle,
} from 'lucide-react';
import { AppConfig, Property, PropertyStatus } from '../types';
import {
  formatMoneyDisplay,
  formatMoneyInput,
  isRentDeal,
  parseMoney,
  toEnDigits,
  toFaDigits,
} from '../utils/format';
import { VoiceNotePlayer } from './VoiceNotePlayer';

interface PropertiesViewProps {
  properties: Property[];
  config: AppConfig;
  isPro: boolean;
  onAddProperty: () => void;
  onVoiceAddProperty: () => void;
  onEditProperty: (prop: Property) => void;
  onDeleteProperty: (id: number) => void;
  onArchiveProperty: (id: number) => void;
  onChangeStatus: (id: number, status: PropertyStatus) => void;
  onViewDetail: (prop: Property) => void;
  onOpenGallery: (images: string[], startIndex: number) => void;
  onOpenMatch: (prop: Property) => void;
  onOpenAlarm: (prop: Property) => void;
  onOpenContract: (prop: Property) => void;
  onOpenCrm: (prop: Property) => void;
}

const STATUS_META: Record<
  PropertyStatus,
  { label: string; textClass: string; badgeClass: string; icon: React.ReactNode }
> = {
  active: {
    label: 'فعال',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    icon: <CheckCircle2 className="w-3 h-3" />,
  },
  review: {
    label: 'در حال بررسی',
    textClass: 'text-amber-700 dark:text-amber-400',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    icon: <Clock className="w-3 h-3" />,
  },
  inactive: {
    label: 'غیرفعال',
    textClass: 'text-rose-700 dark:text-rose-400',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    icon: <XCircle className="w-3 h-3" />,
  },
};

export const PropertiesView: React.FC<PropertiesViewProps> = ({
  properties,
  config,
  isPro,
  onAddProperty,
  onVoiceAddProperty,
  onEditProperty,
  onDeleteProperty,
  onArchiveProperty,
  onChangeStatus,
  onViewDetail,
  onOpenGallery,
  onOpenMatch,
  onOpenAlarm,
  onOpenContract,
  onOpenCrm,
}) => {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterDeal, setFilterDeal] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'priceAsc' | 'priceDesc' | 'areaDesc'>('newest');
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  const activeList = useMemo(() => properties.filter((p) => !p.isArchived), [properties]);

  const filtered = useMemo(() => {
    const q = toEnDigits(search).trim().toLowerCase();
    const min = parseMoney(minPrice);
    const max = parseMoney(maxPrice);

    const res = activeList.filter((p) => {
      if (q) {
        const hay = toEnDigits(
          `${p.title} ${p.address} ${p.ownerName} ${p.ownerPhone} ${p.type} ${p.deal}`
        ).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterType && p.type !== filterType) return false;
      if (filterDeal && p.deal !== filterDeal) return false;
      if (filterStatus && p.status !== filterStatus) return false;
      if (min > 0 && (Number(p.price) || 0) < min) return false;
      if (max > 0 && (Number(p.price) || 0) > max) return false;
      return true;
    });

    return [...res].sort((a, b) => {
      if (sortBy === 'priceAsc') return (a.price || 0) - (b.price || 0);
      if (sortBy === 'priceDesc') return (b.price || 0) - (a.price || 0);
      if (sortBy === 'areaDesc') return (b.area || 0) - (a.area || 0);
      return (b.id || 0) - (a.id || 0);
    });
  }, [activeList, search, filterType, filterDeal, filterStatus, minPrice, maxPrice, sortBy]);

  const hasFilters = Boolean(
    search || filterType || filterDeal || filterStatus || minPrice || maxPrice
  );

  return (
    <div className="space-y-3.5" onClick={() => openMenuId !== null && setOpenMenuId(null)}>
      {/* Compact Top Heading + Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white">فایل‌های املاک</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 num-3d">
            نمایش {toFaDigits(filtered.length)} از {toFaDigits(activeList.length)} فایل
            {!isPro && ' · محدودیت نسخه رایگان: حداکثر ۵ فایل فعال'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onVoiceAddProperty}
            data-tooltip="ثبت هوشمند ملک با دیکته صوتی فارسی"
            aria-label="ثبت صوتی ملک"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white text-xs font-extrabold whitespace-nowrap shadow-sm"
          >
            <Mic className="w-3.5 h-3.5 text-amber-200" />
            <span>ثبت صوتی ملک</span>
          </button>
          <button
            type="button"
            onClick={onAddProperty}
            data-tooltip="باز کردن فرم ثبت فایل ملک جدید"
            aria-label="ثبت فایل جدید"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg accent-bg text-white text-xs font-bold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت فایل جدید</span>
          </button>
        </div>
      </div>

      {/* Compact Filter Toolbar */}
      <div className="surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در عنوان، آدرس، مالک یا تلفن..."
              className="w-full pr-8 pl-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
          >
            <option value="">همه انواع ملک</option>
            {config.propertyTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={filterDeal}
            onChange={(e) => setFilterDeal(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
          >
            <option value="">همه معاملات</option>
            {config.dealTypes.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <input
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={minPrice}
            onChange={(e) => setMinPrice(formatMoneyInput(e.target.value))}
            placeholder="حداقل قیمت (تومان)"
            className="px-2.5 py-1.5 text-xs text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 num-3d"
          />

          <input
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={maxPrice}
            onChange={(e) => setMaxPrice(formatMoneyInput(e.target.value))}
            placeholder="حداکثر قیمت (تومان)"
            className="px-2.5 py-1.5 text-xs text-right rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 num-3d"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {[
              { id: '', label: 'همه' },
              { id: 'active', label: 'فعال' },
              { id: 'review', label: 'در حال بررسی' },
              { id: 'inactive', label: 'غیرفعال' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors whitespace-nowrap ${
                  filterStatus === tab.id
                    ? 'accent-bg text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilterType('');
                  setFilterDeal('');
                  setFilterStatus('');
                  setMinPrice('');
                  setMaxPrice('');
                }}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/30"
              >
                پاک‌سازی فیلترها
              </button>
            )}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <option value="newest">جدیدترین</option>
              <option value="priceAsc">ارزان‌ترین</option>
              <option value="priceDesc">گران‌ترین</option>
              <option value="areaDesc">بزرگ‌ترین متراژ</option>
            </select>
          </div>
        </div>
      </div>

      {/* Compact Properties Grid */}
      {filtered.length === 0 ? (
        <div className="surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl py-10 text-center px-4">
          <Building2 className="w-8 h-8 text-blue-500 dark:text-blue-400 mx-auto mb-2" />
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {hasFilters ? 'فایلی با فیلترهای انتخابی یافت نشد.' : 'هنوز فایل ملکی ثبت نشده است.'}
          </p>
          {!hasFilters && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onVoiceAddProperty}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-b from-rose-500 to-rose-600 text-white text-xs font-extrabold"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>ثبت صوتی اولین ملک</span>
              </button>
              <button
                type="button"
                onClick={onAddProperty}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg accent-bg text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>ثبت دستی اولین ملک</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((p) => {
            const statusInfo = STATUS_META[p.status] || STATUS_META.active;
            const activeAlarms = (p.alarms || []).filter((a) => !a.isTriggered).length;
            const imgs = p.images || [];
            const rentDeal = isRentDeal(p.deal);

            return (
              <div
                key={p.id}
                className="surface-3d surface-3d-hover border border-slate-200/90 dark:border-slate-800 rounded-xl flex flex-col justify-between"
              >
                <div className="p-3 space-y-2">
                  {/* Top Row: Status + Type/Deal + Menu */}
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold mb-1">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border ${statusInfo.badgeClass}`}
                        >
                          {statusInfo.icon}
                          <span>{statusInfo.label}</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {p.type}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md accent-soft-bg accent-text">
                          {p.deal}
                        </span>
                      </div>
                      <h3
                        onClick={() => onViewDetail(p)}
                        data-tooltip={`مشاهده جزئیات کامل فایل: ${p.title || 'بدون عنوان'}`}
                        className="text-xs font-black text-slate-900 dark:text-white truncate cursor-pointer hover:underline"
                      >
                        {p.title || 'بدون عنوان'}
                      </h3>
                    </div>

                    {/* Status Switcher Submenu */}
                    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        data-tooltip="منوی تغییر وضعیت و انتقال به بایگانی"
                        aria-label="تغییر وضعیت یا بایگانی"
                        onClick={() => setOpenMenuId(openMenuId === p.id ? null : (p.id ?? null))}
                        className="p-1 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                      {openMenuId === p.id && p.id && (
                        <div className="absolute left-0 top-full mt-1 w-36 surface-3d border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-1 z-30 space-y-0.5">
                          {(['active', 'review', 'inactive'] as PropertyStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              data-tooltip={`تغییر وضعیت ملک به «${STATUS_META[st].label}»`}
                              onClick={() => {
                                onChangeStatus(p.id!, st);
                                setOpenMenuId(null);
                              }}
                              className={`w-full px-2.5 py-1.5 rounded-lg text-right text-[11px] font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 ${STATUS_META[st].textClass}`}
                            >
                              {STATUS_META[st].icon}
                              <span>{STATUS_META[st].label}</span>
                            </button>
                          ))}
                          <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                          <button
                            type="button"
                            data-tooltip="انتقال این فایل ملک به بخش بایگانی"
                            onClick={() => {
                              onArchiveProperty(p.id!);
                              setOpenMenuId(null);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-right text-[11px] font-bold flex items-center gap-1.5 text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40"
                          >
                            <Archive className="w-3 h-3 text-orange-500" />
                            <span>انتقال به بایگانی</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Owner Info + Photo Gallery Thumbnail */}
                  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                    <div className="min-w-0 flex-1 space-y-0.5 text-[11px]">
                      <div className="flex items-center gap-1 text-slate-700 dark:text-slate-200 font-bold truncate">
                        <User className="w-3 h-3 text-blue-500 shrink-0" />
                        <span className="text-slate-500 dark:text-slate-400 font-normal">مالک:</span>
                        <span className="truncate">{p.ownerName || '—'}</span>
                      </div>
                      <div className="flex items-center gap-1 text-slate-600 dark:text-slate-300 font-semibold num-3d truncate">
                        <Phone className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span className="text-slate-500 dark:text-slate-400 font-normal">تلفن:</span>
                        <span className="truncate">{toFaDigits(p.ownerPhone || '—')}</span>
                      </div>
                    </div>

                    {imgs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenGallery(imgs, 0)}
                        data-tooltip="مشاهده گالری تمام تصاویر ملک"
                        aria-label="مشاهده تمام تصاویر"
                        className="relative w-11 h-11 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 group"
                      >
                        <img
                          src={imgs[0]}
                          alt={p.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        {imgs.length > 1 && (
                          <span className="absolute bottom-0.5 left-0.5 bg-slate-900/85 text-white text-[9px] font-black px-1 rounded num-3d">
                            +{toFaDigits(imgs.length - 1)}
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Compact Complete Specifications Box */}
                  <div className="space-y-1 text-[11px] pt-0.5">
                    <div className="flex items-baseline justify-between gap-1.5">
                      <span className="text-slate-500 dark:text-slate-400 font-semibold">
                        {rentDeal ? 'مبلغ رهن:' : 'قیمت کل:'}
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white num-3d">
                        {formatMoneyDisplay(p.price)}{' '}
                        <span className="text-[10px] font-semibold text-slate-500">تومان</span>
                      </span>
                    </div>

                    {rentDeal && p.rent > 0 && (
                      <div className="flex items-baseline justify-between gap-1.5">
                        <span className="text-slate-500 dark:text-slate-400 font-semibold">
                          اجاره ماهیانه:
                        </span>
                        <span className="text-[11px] font-black text-amber-700 dark:text-amber-400 num-3d">
                          {formatMoneyDisplay(p.rent)} تومان
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 font-semibold num-3d">
                      <span>متراژ: {toFaDigits(p.area || 0)} مترمربع</span>
                      {p.buildYear && <span>ساخت: {toFaDigits(p.buildYear)}</span>}
                    </div>

                    {/* Explicit Address Label + Address */}
                    <div className="flex items-start gap-1 text-slate-600 dark:text-slate-300 pt-0.5 border-t border-slate-100 dark:border-slate-800/80">
                      <MapPin className="w-3 h-3 text-rose-500 shrink-0 mt-0.5" />
                      <p className="line-clamp-1 leading-snug">
                        <span className="font-bold text-slate-700 dark:text-slate-200">آدرس: </span>
                        <span>{p.address || 'ثبت نشده'}</span>
                      </p>
                    </div>
                  </div>

                  {/* Playable Voice Note inside card if attached */}
                  {p.voiceNote && <VoiceNotePlayer voiceNote={p.voiceNote} compact />}
                </div>

                {/* Compact 3D Action Footer */}
                <div className="px-2.5 py-2 bg-slate-100/70 dark:bg-slate-800/60 border-t border-slate-200/70 dark:border-slate-800 rounded-b-xl flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-tooltip="مشاهده جزئیات کامل و چاپ برگه ملک"
                      aria-label="جزئیات کامل"
                      onClick={() => onViewDetail(p)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-tooltip={imgs.length > 0 ? 'گالری تصاویر ملک' : 'تصویری ثبت نشده است'}
                      aria-label="گالری تصاویر"
                      disabled={imgs.length === 0}
                      onClick={() => onOpenGallery(imgs, 0)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 disabled:opacity-35"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-tooltip="تطبیق هوشمند این ملک با متقاضیان"
                      aria-label="تطبیق هوشمند"
                      onClick={() => onOpenMatch(p)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-pink-600 dark:text-pink-400 hover:bg-pink-50 dark:hover:bg-pink-950/50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-tooltip={`تنظیم و مشاهده آلارم و یادآور (${toFaDigits(activeAlarms)})`}
                      aria-label="آلارم و یادآور"
                      onClick={() => onOpenAlarm(p)}
                      className="relative p-1.5 rounded-lg bg-white dark:bg-slate-900 text-amber-500 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      {activeAlarms > 0 && (
                        <span className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center num-3d">
                          {toFaDigits(activeAlarms)}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      data-tooltip="نهایی‌سازی قرارداد و ثبت کمیسیون"
                      aria-label="قرارداد و کمیسیون"
                      onClick={() => onOpenContract(p)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50"
                    >
                      <FileSignature className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-tooltip="پرونده پیگیری و تماس‌ها (CRM)"
                      aria-label="پرونده پیگیری"
                      onClick={() => onOpenCrm(p)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-tooltip="ویرایش مشخصات ملک"
                      aria-label="ویرایش"
                      onClick={() => onEditProperty(p)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-orange-500 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/50"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-tooltip="حذف فایل ملک"
                      aria-label="حذف"
                      onClick={() => p.id && onDeleteProperty(p.id)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
