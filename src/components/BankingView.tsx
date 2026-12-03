import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calculator,
  CreditCard,
  Palette,
  Search,
  StickyNote,
  Trash2,
  Wallet,
} from 'lucide-react';
import { BankCard, Transaction } from '../types';
import { formatMoneyDisplay, toEnDigits, toFaDigits } from '../utils/format';

export const BANK_CARD_THEMES: Array<{
  id: string;
  label: string;
  swatch: string;
  cardClass: string;
}> = [
  {
    id: 'royal',
    label: 'آبی رویال',
    swatch: '#2563eb',
    cardClass:
      'bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900 text-white border-blue-400/40',
  },
  {
    id: 'emerald',
    label: 'سبز زمردی',
    swatch: '#059669',
    cardClass:
      'bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 text-white border-emerald-400/40',
  },
  {
    id: 'violet',
    label: 'بنفش سلطنتی',
    swatch: '#7c3aed',
    cardClass:
      'bg-gradient-to-br from-violet-600 via-purple-700 to-indigo-950 text-white border-violet-400/40',
  },
  {
    id: 'amber',
    label: 'طلایی کهربایی',
    swatch: '#d97706',
    cardClass:
      'bg-gradient-to-br from-amber-500 via-orange-600 to-amber-900 text-white border-amber-300/40',
  },
  {
    id: 'rose',
    label: 'سرخ یاقوتی',
    swatch: '#e11d48',
    cardClass:
      'bg-gradient-to-br from-rose-600 via-pink-700 to-rose-950 text-white border-rose-400/40',
  },
  {
    id: 'cyan',
    label: 'فیروزه‌ای',
    swatch: '#0891b2',
    cardClass:
      'bg-gradient-to-br from-cyan-600 via-sky-700 to-slate-900 text-white border-cyan-300/40',
  },
  {
    id: 'slate',
    label: 'مشکی تیتانیوم',
    swatch: '#334155',
    cardClass:
      'bg-gradient-to-br from-slate-700 via-slate-800 to-slate-950 text-white border-slate-500/40',
  },
  {
    id: 'fuchsia',
    label: 'ارغوانی مدرن',
    swatch: '#c026d3',
    cardClass:
      'bg-gradient-to-br from-fuchsia-600 via-purple-700 to-slate-900 text-white border-fuchsia-400/40',
  },
];

interface BankingViewProps {
  bankCards: BankCard[];
  transactions: Transaction[];
  onAddCard: () => void;
  onDeleteCard: (id: number) => void;
  onOpenCardNote: (card: BankCard) => void;
  onChangeCardColor?: (cardId: number, nextColor: string) => void;
  onAddTransaction: () => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onOpenCommissionCalc: () => void;
  onOpenVatReport: () => void;
}

export const BankingView: React.FC<BankingViewProps> = ({
  bankCards,
  transactions,
  onAddCard,
  onDeleteCard,
  onOpenCardNote,
  onChangeCardColor,
  onAddTransaction,
  onDeleteTransaction,
  onOpenCommissionCalc,
  onOpenVatReport,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'درآمد' | 'هزینه'>('all');

  const totals = useMemo(() => {
    const balance = bankCards.reduce((sum, c) => sum + (Number(c.balance) || 0), 0);
    const income = transactions
      .filter((t) => t.type === 'درآمد')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const expense = transactions
      .filter((t) => t.type === 'هزینه')
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const vat = transactions.reduce((sum, t) => sum + (Number(t.vatAmount) || 0), 0);
    return { balance, income, expense, vat };
  }, [bankCards, transactions]);

  const filteredTransactions = useMemo(() => {
    const q = toEnDigits(search).trim().toLowerCase();
    return [...transactions]
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (q) {
          const hay = toEnDigits(`${t.title} ${t.propertyName} ${t.date}`).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (b.id || 0) - (a.id || 0));
  }, [transactions, search, typeFilter]);

  return (
    <div className="space-y-3.5">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            حساب‌ها و امور مالی
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            مدیریت حساب‌های بانکی رنگی، تراکنش‌ها، کمیسیون و گزارش ارزش افزوده
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onAddCard}
            data-tooltip="افزودن کارت یا حساب بانکی جدید"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-bold whitespace-nowrap"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>حساب جدید</span>
          </button>
          <button
            type="button"
            onClick={onAddTransaction}
            data-tooltip="ثبت تراکنش درآمد، کمیسیون یا هزینه جدید"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            <span>ثبت تراکنش</span>
          </button>
          <button
            type="button"
            onClick={onOpenCommissionCalc}
            data-tooltip="محاسبه سریع کمیسیون خرید، فروش و اجاره"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
            <span>ماشین‌حساب کمیسیون</span>
          </button>
          <button
            type="button"
            onClick={onOpenVatReport}
            data-tooltip="مشاهده و چاپ گزارش مالیات بر ارزش افزوده"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>گزارش ارزش افزوده</span>
          </button>
        </div>
      </div>

      {/* Compact 3D Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div
          data-tooltip="مجموع موجودی فعلی تمام کارت‌ها و حساب‌های بانکی"
          className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
        >
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              مجموع موجودی حساب‌ها
            </div>
            <div className="text-base font-black text-slate-900 dark:text-white num-3d mt-0.5">
              {formatMoneyDisplay(totals.balance)}{' '}
              <span className="text-[10px] font-semibold text-slate-500">تومان</span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-blue-500/15 border border-blue-500/25 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
        </div>

        <div
          data-tooltip="مجموع کل درآمدها و کمیسیون‌های ثبت‌شده"
          className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
        >
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              کل درآمدها و کمیسیون‌ها
            </div>
            <div className="text-base font-black text-emerald-700 dark:text-emerald-400 num-3d mt-0.5">
              {formatMoneyDisplay(totals.income)}{' '}
              <span className="text-[10px] font-semibold text-slate-500">تومان</span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
            <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>

        <div
          data-tooltip="مجموع هزینه‌های ثبت‌شده دفتر املاک"
          className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
        >
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              کل هزینه‌ها
            </div>
            <div className="text-base font-black text-rose-700 dark:text-rose-400 num-3d mt-0.5">
              {formatMoneyDisplay(totals.expense)}{' '}
              <span className="text-[10px] font-semibold text-slate-500">تومان</span>
            </div>
          </div>
          <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
        </div>
      </div>

      {/* Colored 3D Bank Cards Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
            کارت‌ها و حساب‌های بانکی ({toFaDigits(bankCards.length)})
          </h3>
          <span className="text-[10px] text-slate-500 dark:text-slate-400">
            با کلیک روی آیکون پالت می‌توانید رنگ هر کارت را تغییر دهید
          </span>
        </div>

        {bankCards.length === 0 ? (
          <div className="surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            هنوز حساب یا کارت بانکی ثبت نشده است. برای ثبت تراکنش ابتدا یک حساب اضافه کنید.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {bankCards.map((c, idx) => {
              const matchedTheme =
                BANK_CARD_THEMES.find((t) => t.id === c.color) ||
                BANK_CARD_THEMES[(c.id || idx) % BANK_CARD_THEMES.length];

              const handleCycleColor = () => {
                if (!c.id || !onChangeCardColor) return;
                const currentIdx = BANK_CARD_THEMES.findIndex((t) => t.id === matchedTheme.id);
                const nextTheme = BANK_CARD_THEMES[(currentIdx + 1) % BANK_CARD_THEMES.length];
                onChangeCardColor(c.id, nextTheme.id);
              };

              return (
                <div
                  key={c.id}
                  style={{
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 0 rgba(15,23,42,0.35), 0 10px 20px -4px rgba(15,23,42,0.35)',
                  }}
                  className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 transition-transform hover:-translate-y-1 ${matchedTheme.cardClass}`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-black text-white truncate">{c.title}</h4>
                      <CreditCard className="w-4 h-4 text-white/85 shrink-0" />
                    </div>

                    <div
                      dir="ltr"
                      className="text-xs font-mono font-bold text-white/95 text-right tracking-wider num-3d bg-black/20 px-2 py-1 rounded-lg"
                    >
                      {c.number}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-white/85 font-semibold">
                      <span className="truncate">دارنده: {c.owner}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-white font-bold">
                        {matchedTheme.label}
                      </span>
                    </div>

                    {c.note && (
                      <p className="text-[10px] text-white/90 bg-black/25 rounded-lg p-1.5 line-clamp-1">
                        یادداشت: {c.note}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-white/20 flex items-center justify-between gap-1">
                    <div className="text-sm font-black text-white num-3d">
                      {formatMoneyDisplay(c.balance)}{' '}
                      <span className="text-[10px] font-normal text-white/80">تومان</span>
                    </div>

                    <div className="flex items-center gap-1">
                      {onChangeCardColor && (
                        <button
                          type="button"
                          data-tooltip="تغییر رنگ کارت بانکی"
                          aria-label="تغییر رنگ کارت"
                          onClick={handleCycleColor}
                          className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-amber-200"
                        >
                          <Palette className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        data-tooltip="ثبت یا ویرایش یادداشت این حساب"
                        aria-label="یادداشت حساب"
                        onClick={() => onOpenCardNote(c)}
                        className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-sky-200"
                      >
                        <StickyNote className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        data-tooltip="حذف این حساب بانکی"
                        aria-label="حذف حساب"
                        onClick={() => c.id && onDeleteCard(c.id)}
                        className="p-1.5 rounded-lg bg-rose-500/50 hover:bg-rose-500/80 text-white"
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

      {/* Compact Transactions Table */}
      <div className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
            دفتر تراکنش‌ها و کمیسیون‌ها ({toFaDigits(filteredTransactions.length)})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجوی تراکنش..."
                className="pr-8 pl-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['all', 'درآمد', 'هزینه'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition-colors ${
                    typeFilter === t
                      ? 'accent-bg text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {t === 'all' ? 'همه' : t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40 text-[11px]">
                <th className="py-2 px-3 font-bold">نوع</th>
                <th className="py-2 px-3 font-bold">عنوان</th>
                <th className="py-2 px-3 font-bold">مبلغ (تومان)</th>
                <th className="py-2 px-3 font-bold">ارزش افزوده</th>
                <th className="py-2 px-3 font-bold">ملک مرتبط</th>
                <th className="py-2 px-3 font-bold">سهم همکار</th>
                <th className="py-2 px-3 font-bold">تاریخ</th>
                <th className="py-2 px-3 font-bold text-left">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-6 text-center text-slate-400 dark:text-slate-500 text-xs"
                  >
                    تراکنشی یافت نشد.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-2 px-3 font-bold whitespace-nowrap">
                      <span
                        className={
                          t.type === 'درآمد'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }
                      >
                        {t.type}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                      {t.title}
                    </td>
                    <td className="py-2 px-3 font-extrabold text-slate-900 dark:text-white num-3d whitespace-nowrap">
                      {formatMoneyDisplay(t.amount)}
                    </td>
                    <td className="py-2 px-3 text-amber-700 dark:text-amber-400 font-bold num-3d whitespace-nowrap">
                      {t.vatAmount > 0 ? formatMoneyDisplay(t.vatAmount) : '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                      {t.propertyName || '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                      {t.colleagueStatus || '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-500 dark:text-slate-400 num-3d whitespace-nowrap">
                      {toFaDigits(t.date || '—')}
                    </td>
                    <td className="py-2 px-3 text-left">
                      <button
                        type="button"
                        data-tooltip="حذف تراکنش (با اصلاح خودکار موجودی حساب)"
                        aria-label="حذف تراکنش"
                        onClick={() => onDeleteTransaction(t)}
                        className="p-1.5 rounded-lg text-rose-500 dark:text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
