import React, { useMemo, useState } from 'react';
import {
  Bell,
  Eye,
  History,
  Pencil,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { AppConfig, ClientRequest } from '../types';
import { formatMoneyDisplay, isRentDeal, toEnDigits, toFaDigits } from '../utils/format';

interface RequestsViewProps {
  requests: ClientRequest[];
  config: AppConfig;
  onAddRequest: () => void;
  onEditRequest: (req: ClientRequest) => void;
  onDeleteRequest: (id: number) => void;
  onViewDetail: (req: ClientRequest) => void;
  onOpenMatch: (req: ClientRequest) => void;
  onOpenAlarm: (req: ClientRequest) => void;
  onOpenCrm: (req: ClientRequest) => void;
}

export const RequestsView: React.FC<RequestsViewProps> = ({
  requests,
  config,
  onAddRequest,
  onEditRequest,
  onDeleteRequest,
  onViewDetail,
  onOpenMatch,
  onOpenAlarm,
  onOpenCrm,
}) => {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterDeal, setFilterDeal] = useState('');

  const filtered = useMemo(() => {
    const q = toEnDigits(search).trim().toLowerCase();
    return requests
      .filter((r) => {
        if (q) {
          const hay = toEnDigits(`${r.name} ${r.phone} ${r.desc} ${r.type} ${r.deal}`).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (filterType && r.type !== filterType) return false;
        if (filterDeal && r.deal !== filterDeal) return false;
        return true;
      })
      .sort((a, b) => (b.id || 0) - (a.id || 0));
  }, [requests, search, filterType, filterDeal]);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            مشتریان و متقاضیان
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 num-3d">
            مجموع {toFaDigits(filtered.length)} متقاضی ثبت‌شده
          </p>
        </div>

        <button
          type="button"
          onClick={onAddRequest}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg accent-bg text-white text-xs font-bold whitespace-nowrap"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>ثبت متقاضی جدید</span>
        </button>
      </div>

      {/* Filters */}
      <div className="surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در نام، تلفن یا یادداشت..."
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
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl py-10 text-center px-4">
          <Users className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
            متقاضی یافت نشد.
          </p>
          <button
            type="button"
            onClick={onAddRequest}
            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg accent-bg text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت اولین متقاضی</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((r) => {
            const activeAlarms = (r.alarms || []).filter((a) => !a.isTriggered).length;
            const rentDeal = isRentDeal(r.deal);

            return (
              <div
                key={r.id}
                className="surface-3d surface-3d-hover border border-slate-200/90 dark:border-slate-800 rounded-xl flex flex-col justify-between"
              >
                <div className="p-3 space-y-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold mb-1">
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {r.type}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md accent-soft-bg accent-text">
                        {r.deal}
                      </span>
                    </div>
                    <h3
                      onClick={() => onViewDetail(r)}
                      className="text-xs font-black text-slate-900 dark:text-white cursor-pointer hover:underline truncate"
                    >
                      {r.name}
                    </h3>
                    <div className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 mt-1 num-3d">
                      <Phone className="w-3 h-3 text-emerald-500" />
                      <span>تلفن: {toFaDigits(r.phone)}</span>
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px]">
                    <div className="flex items-baseline justify-between gap-1.5">
                      <span className="text-slate-500 dark:text-slate-400 font-semibold">
                        {rentDeal ? 'حداکثر رهن:' : 'حداکثر بودجه:'}
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white num-3d">
                        {formatMoneyDisplay(r.budget)}{' '}
                        <span className="text-[10px] font-medium text-slate-500">تومان</span>
                      </span>
                    </div>
                    {rentDeal && r.rent > 0 && (
                      <div className="flex items-baseline justify-between gap-1.5">
                        <span className="text-slate-500 dark:text-slate-400 font-semibold">
                          اجاره مدنظر:
                        </span>
                        <span className="text-[11px] font-black text-amber-700 dark:text-amber-400 num-3d">
                          {formatMoneyDisplay(r.rent)} تومان
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 font-semibold num-3d">
                      <span>متراژ مدنظر: {toFaDigits(r.area)} مترمربع</span>
                      {r.buildYear && <span>ساخت: {toFaDigits(r.buildYear)}</span>}
                    </div>
                  </div>

                  {r.desc && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1 leading-snug pt-0.5 border-t border-slate-100 dark:border-slate-800/80">
                      <span className="font-bold">توضیح: </span>
                      {r.desc}
                    </p>
                  )}
                </div>

                <div className="px-2.5 py-2 bg-slate-100/70 dark:bg-slate-800/60 border-t border-slate-200/70 dark:border-slate-800 rounded-b-xl flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="جزئیات متقاضی"
                      onClick={() => onViewDetail(r)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="جستجوی فایل‌های منطبق"
                      onClick={() => onOpenMatch(r)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-pink-600 dark:text-pink-400 hover:bg-pink-50 dark:hover:bg-pink-950/50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={`آلارم (${activeAlarms})`}
                      onClick={() => onOpenAlarm(r)}
                      className={`relative p-1.5 rounded-lg bg-white dark:bg-slate-900 ${
                        activeAlarms > 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <Bell className="w-3.5 h-3.5" />
                      {activeAlarms > 0 && (
                        <span className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center num-3d">
                          {toFaDigits(activeAlarms)}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="پرونده پیگیری (CRM)"
                      onClick={() => onOpenCrm(r)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="ویرایش"
                      onClick={() => onEditRequest(r)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="حذف"
                      onClick={() => r.id && onDeleteRequest(r.id)}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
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
