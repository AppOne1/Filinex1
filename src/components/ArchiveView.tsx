import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  Eye,
  Image as ImageIcon,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { Property } from '../types';
import { formatMoneyDisplay, isRentDeal, toEnDigits, toFaDigits } from '../utils/format';
import { VoiceNotePlayer } from './VoiceNotePlayer';

interface ArchiveViewProps {
  properties: Property[];
  onRestoreProperty: (id: number) => void;
  onDeleteProperty: (id: number) => void;
  onViewDetail: (prop: Property) => void;
  onOpenGallery?: (images: string[], startIndex: number) => void;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  properties,
  onRestoreProperty,
  onDeleteProperty,
  onViewDetail,
  onOpenGallery,
}) => {
  const [search, setSearch] = useState('');

  const archived = useMemo(() => {
    const q = toEnDigits(search).trim().toLowerCase();
    return properties
      .filter((p) => p.isArchived)
      .filter((p) => {
        if (!q) return true;
        return toEnDigits(
          `${p.title} ${p.address} ${p.ownerName} ${p.ownerPhone} ${p.type} ${p.deal} ${p.desc}`
        )
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => (b.id || 0) - (a.id || 0));
  }, [properties, search]);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white">بایگانی املاک</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 num-3d">
            {toFaDigits(archived.length)} فایل بایگانی‌شده با اطلاعات کامل
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در عنوان، مالک، آدرس..."
            className="w-full pr-8 pl-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {archived.length === 0 ? (
        <div className="surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl py-10 text-center px-4">
          <Archive className="w-8 h-8 text-orange-500 dark:text-orange-400 mx-auto mb-2" />
          <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
            بایگانی املاک خالی است.
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            از منوی سه نقطه روی هر فایل ملک می‌توانید آن را با تمام مشخصات به بایگانی منتقل کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {archived.map((p) => {
            const imgs = p.images || [];
            const rentDeal = isRentDeal(p.deal);
            const allFeatures = [
              ...(p.features || []),
              ...(p.featuresCustom ? p.featuresCustom.split('،').map((s) => s.trim()) : []),
            ].filter(Boolean);

            return (
              <div
                key={p.id}
                className="surface-3d surface-3d-hover border border-slate-200/90 dark:border-slate-800 rounded-xl flex flex-col justify-between"
              >
                <div className="p-3 space-y-2">
                  {/* Header Badges & Title */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold mb-1">
                      <div className="flex items-center gap-1">
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                          بایگانی
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {p.type}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md accent-soft-bg accent-text">
                          {p.deal}
                        </span>
                      </div>
                      {p.date && (
                        <span className="inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400 num-3d">
                          <Calendar className="w-2.5 h-2.5 text-indigo-500 dark:text-indigo-400" />
                          {toFaDigits(p.date)}
                        </span>
                      )}
                    </div>
                    <h3
                      onClick={() => onViewDetail(p)}
                      data-tooltip={`مشاهده جزئیات فایل بایگانی‌شده: ${p.title || 'بدون عنوان'}`}
                      className="text-xs font-black text-slate-900 dark:text-white cursor-pointer hover:underline truncate"
                    >
                      {p.title || 'بدون عنوان'}
                    </h3>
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
                        onClick={() => onOpenGallery?.(imgs, 0)}
                        data-tooltip="مشاهده گالری تصاویر فایل"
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

                  {/* Full Property Specs */}
                  <div className="space-y-1 text-[11px]">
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

                    <div className="flex flex-wrap items-center justify-between gap-1 text-slate-600 dark:text-slate-300 font-semibold num-3d">
                      <span>متراژ: {toFaDigits(p.area || 0)} مترمربع</span>
                      {p.buildYear && <span>ساخت: {toFaDigits(p.buildYear)}</span>}
                    </div>

                    {(p.margin || p.streetWidth) && (
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400 num-3d">
                        {p.margin && <span>حاشیه: {toFaDigits(p.margin)} متر</span>}
                        {p.streetWidth && <span>معبر: {toFaDigits(p.streetWidth)} متر</span>}
                      </div>
                    )}

                    {/* Address with explicit label */}
                    <div className="flex items-start gap-1 text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                      <MapPin className="w-3 h-3 text-rose-500 shrink-0 mt-0.5" />
                      <p className="line-clamp-2 leading-snug">
                        <span className="font-bold text-slate-700 dark:text-slate-200">آدرس: </span>
                        <span>{p.address || 'ثبت نشده'}</span>
                      </p>
                    </div>

                    {/* Features Chips */}
                    {allFeatures.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {allFeatures.slice(0, 4).map((f, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                          >
                            {f}
                          </span>
                        ))}
                        {allFeatures.length > 4 && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-500 num-3d">
                            +{toFaDigits(allFeatures.length - 4)}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Colleague Info if present */}
                    {p.colleagueName && (
                      <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2 py-1 rounded-md truncate">
                        همکار معرف: {p.colleagueName}{' '}
                        {p.colleagueOffice ? `(${p.colleagueOffice})` : ''}{' '}
                        {p.colleaguePhone ? `- ${toFaDigits(p.colleaguePhone)}` : ''}
                      </div>
                    )}

                    {/* Description if present */}
                    {p.desc && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">
                        <span className="font-bold">توضیحات: </span>
                        {p.desc}
                      </p>
                    )}
                  </div>

                  {/* Playable Voice Note inside archived card if attached */}
                  {p.voiceNote && <VoiceNotePlayer voiceNote={p.voiceNote} compact />}
                </div>

                {/* Footer Actions */}
                <div className="px-2.5 py-2 bg-slate-100/70 dark:bg-slate-800/60 border-t border-slate-200/70 dark:border-slate-800 rounded-b-xl flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-tooltip="مشاهده جزئیات کامل فایل"
                      aria-label="جزئیات کامل فایل"
                      onClick={() => onViewDetail(p)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    {imgs.length > 0 && onOpenGallery && (
                      <button
                        type="button"
                        data-tooltip="گالری تصاویر فایل"
                        aria-label="گالری تصاویر"
                        onClick={() => onOpenGallery(imgs, 0)}
                        className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-tooltip="بازگردانی فایل به لیست فعال املاک"
                      onClick={() => p.id && onRestoreProperty(p.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>بازگردانی</span>
                    </button>
                    <button
                      type="button"
                      data-tooltip="حذف دائمی این فایل از سیستم"
                      aria-label="حذف دائم"
                      onClick={() => p.id && onDeleteProperty(p.id)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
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
