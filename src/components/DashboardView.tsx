import React, { useMemo } from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Layers,
  Mic,
  Plus,
  Tags,
  Trash2,
  Users,
} from 'lucide-react';
import { ClientRequest, GeneralReminder, Property } from '../types';
import { getPersianDateTime, isRentDeal, toFaDigits } from '../utils/format';

interface DashboardViewProps {
  properties: Property[];
  requests: ClientRequest[];
  reminders: GeneralReminder[];
  onOpenNewProperty: () => void;
  onOpenNewRequest: () => void;
  onOpenVoiceProperty: () => void;
  onOpenVoiceRequest: () => void;
  onOpenNewReminder: () => void;
  onToggleReminderDone: (reminder: GeneralReminder) => void;
  onDeleteReminder: (id: number) => void;
  onDismissEntityAlarm: (type: 'property' | 'request', entityId: number, alarmId: string) => void;
  onNavigateProperties: () => void;
  onNavigateRequests: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  properties,
  requests,
  reminders,
  onOpenNewProperty,
  onOpenNewRequest,
  onOpenVoiceProperty,
  onOpenVoiceRequest,
  onOpenNewReminder,
  onToggleReminderDone,
  onDeleteReminder,
  onDismissEntityAlarm,
  onNavigateProperties,
  onNavigateRequests,
}) => {
  const activeProperties = useMemo(
    () => properties.filter((p) => !p.isArchived),
    [properties]
  );

  const saleActiveCount = useMemo(
    () =>
      activeProperties.filter(
        (p) => p.deal?.includes('فروش') && !p.deal?.includes('پیش') && p.status !== 'inactive'
      ).length,
    [activeProperties]
  );

  const todayDate = getPersianDateTime().date;

  // Unified reminders list (Properties + Requests + General Reminders)
  const unifiedAlarms = useMemo(() => {
    const list: Array<{
      key: string;
      sourceType: 'property' | 'request' | 'general';
      entityId: number;
      alarmId?: string;
      title: string;
      subtitle: string;
      date: string;
      time: string;
      isToday: boolean;
      done?: boolean;
      rawReminder?: GeneralReminder;
    }> = [];

    for (const p of activeProperties) {
      for (const a of p.alarms || []) {
        if (!a.isTriggered && p.id) {
          list.push({
            key: `prop-${p.id}-${a.id}`,
            sourceType: 'property',
            entityId: p.id,
            alarmId: a.id,
            title: a.title,
            subtitle: `فایل: ${p.title}`,
            date: a.date,
            time: a.time,
            isToday: a.date === todayDate,
          });
        }
      }
    }

    for (const r of requests) {
      for (const a of r.alarms || []) {
        if (!a.isTriggered && r.id) {
          list.push({
            key: `req-${r.id}-${a.id}`,
            sourceType: 'request',
            entityId: r.id,
            alarmId: a.id,
            title: a.title,
            subtitle: `متقاضی: ${r.name}`,
            date: a.date,
            time: a.time,
            isToday: a.date === todayDate,
          });
        }
      }
    }

    for (const rem of reminders) {
      if (rem.id && !rem.done) {
        list.push({
          key: `gen-${rem.id}`,
          sourceType: 'general',
          entityId: rem.id,
          title: rem.title,
          subtitle: 'یادآوری عمومی',
          date: rem.date || todayDate,
          time: rem.time || '',
          isToday: !rem.date || rem.date === todayDate,
          done: rem.done,
          rawReminder: rem,
        });
      }
    }

    return list.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [activeProperties, requests, reminders, todayDate]);

  const todayAlarmsCount = useMemo(
    () => unifiedAlarms.filter((a) => a.isToday).length,
    [unifiedAlarms]
  );

  // Deal Share Breakdown (Compact Side-by-Side Boxes)
  const chartData = useMemo(() => {
    let sale = 0;
    let rent = 0;
    let presale = 0;
    let other = 0;

    for (const p of activeProperties) {
      const d = p.deal || '';
      if (d.includes('پیش')) presale++;
      else if (isRentDeal(d)) rent++;
      else if (d.includes('فروش')) sale++;
      else other++;
    }

    const total = sale + rent + presale + other;
    const segments = [
      {
        id: 'sale',
        label: 'فروش',
        count: sale,
        color: '#2563eb',
        badgeBg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
        barColor: 'bg-gradient-to-l from-blue-600 to-blue-400',
      },
      {
        id: 'rent',
        label: 'رهن و اجاره',
        count: rent,
        color: '#059669',
        badgeBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        barColor: 'bg-gradient-to-l from-emerald-600 to-emerald-400',
      },
      {
        id: 'presale',
        label: 'پیش‌فروش',
        count: presale,
        color: '#d97706',
        badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        barColor: 'bg-gradient-to-l from-amber-600 to-amber-400',
      },
      {
        id: 'other',
        label: 'سایر معاملات',
        count: other,
        color: '#7c3aed',
        badgeBg: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
        barColor: 'bg-gradient-to-l from-violet-600 to-violet-400',
      },
    ];

    return { segments, total };
  }, [activeProperties]);

  return (
    <div className="space-y-3.5">
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            داشبورد خلاصه وضعیت
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            نمای کلی فایل‌های فعال، متقاضیان، تفکیک معاملات و پیگیری‌ها
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenVoiceProperty}
            data-tooltip="ثبت سریع ملک جدید با دیکته صوتی فارسی"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white text-xs font-extrabold whitespace-nowrap shadow-sm"
          >
            <Mic className="w-3.5 h-3.5 text-amber-200" />
            <span>ثبت صوتی ملک</span>
          </button>
          <button
            type="button"
            onClick={onOpenVoiceRequest}
            data-tooltip="ثبت سریع متقاضی جدید با دیکته صوتی فارسی"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-b from-violet-500 to-violet-600 hover:from-violet-600 hover:to-violet-700 text-white text-xs font-extrabold whitespace-nowrap shadow-sm"
          >
            <Mic className="w-3.5 h-3.5 text-amber-200" />
            <span>ثبت صوتی متقاضی</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewProperty}
            data-tooltip="باز کردن فرم ثبت دستی فایل ملک"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-bold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت فایل جدید</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewRequest}
            data-tooltip="باز کردن فرم ثبت دستی متقاضی"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>ثبت متقاضی</span>
          </button>
        </div>
      </div>

      {/* Compact 4 KPI Mini-Boxes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={onNavigateProperties}
          data-tooltip="مشاهده لیست کل فایل‌های فعال املاک"
          className="surface-3d surface-3d-hover text-right border border-slate-200/90 dark:border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
              کل فایل‌های فعال
            </div>
            <div className="text-lg font-black text-slate-900 dark:text-white num-3d mt-0.5 leading-tight">
              {toFaDigits(activeProperties.length)}
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-blue-500/15 border border-blue-500/25 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
        </button>

        <button
          type="button"
          onClick={onNavigateRequests}
          data-tooltip="مشاهده لیست مشتریان و متقاضیان ثبت‌شده"
          className="surface-3d surface-3d-hover text-right border border-slate-200/90 dark:border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
              مشتریان و متقاضیان
            </div>
            <div className="text-lg font-black text-slate-900 dark:text-white num-3d mt-0.5 leading-tight">
              {toFaDigits(requests.length)}
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
        </button>

        <div
          data-tooltip="تعداد فایل‌های فعال آماده برای فروش"
          className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
              فایل‌های آماده فروش
            </div>
            <div className="text-lg font-black text-slate-900 dark:text-white num-3d mt-0.5 leading-tight">
              {toFaDigits(saleActiveCount)}
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
            <Tags className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
        </div>

        <div
          data-tooltip="تعداد یادآوری‌ها و آلارم‌های برنامه‌ریزی‌شده برای امروز"
          className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
              یادآوری‌های امروز
            </div>
            <div className="text-lg font-black text-slate-900 dark:text-white num-3d mt-0.5 leading-tight">
              {toFaDigits(todayAlarmsCount)}
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
        </div>
      </div>

      {/* Deal Share Breakdown: Side-by-Side Compact Mini-Boxes */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
            <Layers className="w-3.5 h-3.5 accent-text" />
            <span>تفکیک سهم معاملات</span>
          </div>
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 num-3d">
            مجموع: {toFaDigits(chartData.total)} فایل
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {chartData.segments.map((seg) => {
            const pct =
              chartData.total > 0 ? Math.round((seg.count / chartData.total) * 100) : 0;
            return (
              <div
                key={seg.id}
                data-tooltip={`سهم معاملات ${seg.label}: ${toFaDigits(seg.count)} فایل (${toFaDigits(pct)}٪)`}
                className="surface-3d surface-3d-hover border border-slate-200/90 dark:border-slate-800 rounded-xl p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                    {seg.label}
                  </span>
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded-md border num-3d ${seg.badgeBg}`}
                  >
                    {toFaDigits(pct)}٪
                  </span>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-base font-black text-slate-900 dark:text-white num-3d">
                    {toFaDigits(seg.count)}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    فایل ثبت‌شده
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${seg.barColor}`}
                    style={{ width: `${Math.max(pct, seg.count > 0 ? 8 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact Active Reminders & Alarms Card */}
      <div className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5">
        <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-amber-500" />
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
              یادآوری‌ها و آلارم‌های فعال ({toFaDigits(unifiedAlarms.length)})
            </h3>
          </div>
          <button
            type="button"
            onClick={onOpenNewReminder}
            data-tooltip="افزودن یادآوری عمومی جدید در داشبورد"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg accent-bg text-white text-[11px] font-bold"
          >
            <Plus className="w-3 h-3" />
            <span>یادآوری جدید</span>
          </button>
        </div>

        {unifiedAlarms.length === 0 ? (
          <div className="py-5 text-center flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="w-4 h-4 text-sky-500 dark:text-sky-400" />
            <span>هیچ یادآوری یا آلارم فعالی ثبت نشده است.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-48 overflow-y-auto pl-1">
            {unifiedAlarms.map((item) => (
              <div
                key={item.key}
                className="px-2.5 py-2 rounded-lg bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </span>
                    {item.isToday && (
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                        امروز
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 num-3d">
                    <span className="truncate">{item.subtitle}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {toFaDigits(item.date)} {item.time ? `ساعت ${toFaDigits(item.time)}` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {item.sourceType === 'general' && item.rawReminder ? (
                    <>
                      <button
                        type="button"
                        data-tooltip="علامت زدن این یادآوری به عنوان انجام‌شده"
                        aria-label="انجام شد"
                        onClick={() => onToggleReminderDone(item.rawReminder!)}
                        className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-tooltip="حذف این یادآوری"
                        aria-label="حذف"
                        onClick={() => onDeleteReminder(item.entityId)}
                        className="p-1.5 rounded-lg text-rose-500 dark:text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-tooltip="علامت زدن این آلارم به عنوان انجام‌شده"
                      aria-label="انجام شد"
                      onClick={() =>
                        onDismissEntityAlarm(
                          item.sourceType as 'property' | 'request',
                          item.entityId,
                          item.alarmId!
                        )
                      }
                      className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
