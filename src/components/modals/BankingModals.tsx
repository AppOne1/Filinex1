import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  BarChart3,
  Calculator,
  CreditCard,
  StickyNote,
} from 'lucide-react';
import { BankCard, Property, Transaction } from '../../types';
import { calculateCommission, RENT_CEILING, SALE_CEILING, VAT_RATE } from '../../utils/commission';
import {
  formatCardNumber,
  formatMoney,
  formatMoneyDisplay,
  formatMoneyInput,
  getPersianDateTime,
  parseMoney,
  toEnDigits,
  toFaDigits,
} from '../../utils/format';
import { ModalShell } from './ModalShell';
import { BANK_CARD_THEMES } from '../BankingView';

const inputClass =
  'w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';
const labelClass = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1';

/* ===================== BankCardModal ===================== */
export const BankCardModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSave: (card: Omit<BankCard, 'id'>) => Promise<void>;
}> = ({ open, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [number, setNumber] = useState('');
  const [owner, setOwner] = useState('');
  const [balanceStr, setBalanceStr] = useState('0');
  const [color, setColor] = useState<string>(BANK_CARD_THEMES[0].id);

  useEffect(() => {
    if (open) {
      setTitle('');
      setNumber('');
      setOwner('');
      setBalanceStr('0');
      setColor(BANK_CARD_THEMES[0].id);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      title: title.trim(),
      number: number.trim(),
      owner: owner.trim(),
      balance: parseMoney(balanceStr),
      note: '',
      color,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="افزودن حساب یا کارت بانکی"
      icon={<CreditCard className="w-4 h-4 text-amber-500" />}
      maxWidthClass="max-w-md"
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
            form="filelinx-card-form"
            className="px-5 py-2 rounded-xl accent-bg text-white text-xs font-bold"
          >
            ذخیره حساب
          </button>
        </>
      }
    >
      <form id="filelinx-card-form" onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className={labelClass}>عنوان حساب / بانک *</label>
          <input
            type="text"
            required
            placeholder="مثال: حساب اصلی دفتر (بانک ملت)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>شماره کارت *</label>
          <input
            type="text"
            required
            dir="ltr"
            placeholder="6104-3378-xxxx-xxxx"
            value={number}
            onChange={(e) => setNumber(formatCardNumber(e.target.value))}
            className={`${inputClass} text-right font-mono tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>نام دارنده حساب *</label>
          <input
            type="text"
            required
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>موجودی اولیه (تومان)</label>
          <input
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={balanceStr}
            onChange={(e) => setBalanceStr(formatMoneyInput(e.target.value))}
            className={`${inputClass} text-right tabular-nums`}
          />
        </div>
        <div>
          <label className={labelClass}>رنگ اختصاصی کارت بانکی</label>
          <div className="grid grid-cols-4 gap-2 pt-1">
            {BANK_CARD_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => setColor(theme.id)}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border transition-all ${
                  color === theme.id
                    ? 'border-slate-900 dark:border-white ring-2 ring-blue-500/40 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: theme.swatch }}
                />
                <span className="truncate">{theme.label}</span>
              </button>
            ))}
          </div>
        </div>
      </form>
    </ModalShell>
  );
};

/* ===================== TransactionModal ===================== */
export interface TransactionPrefill {
  type?: 'درآمد' | 'هزینه';
  title?: string;
  amount?: number;
  vatAmount?: number;
  propertyId?: number;
}

export const TransactionModal: React.FC<{
  open: boolean;
  bankCards: BankCard[];
  properties: Property[];
  prefill?: TransactionPrefill | null;
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id'>) => Promise<void>;
  notify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}> = ({ open, bankCards, properties, prefill, onClose, onSave, notify }) => {
  const [cardId, setCardId] = useState<string>('');
  const [type, setType] = useState<'درآمد' | 'هزینه'>('درآمد');
  const [amountStr, setAmountStr] = useState('');
  const [title, setTitle] = useState('');
  const [propSearch, setPropSearch] = useState('');
  const [propertyId, setPropertyId] = useState<string>('');
  const [colleagueStatus, setColleagueStatus] = useState('پرداخت نشده');
  const [includeVat, setIncludeVat] = useState(true);
  const [explicitVat, setExplicitVat] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setCardId(bankCards[0]?.id ? String(bankCards[0].id) : '');
    setType(prefill?.type || 'درآمد');
    setTitle(prefill?.title || '');
    setAmountStr(prefill?.amount ? formatMoney(prefill.amount) : '');
    setPropertyId(prefill?.propertyId ? String(prefill.propertyId) : '');
    setExplicitVat(prefill?.vatAmount !== undefined ? prefill.vatAmount : null);
    setIncludeVat(prefill?.vatAmount !== undefined ? prefill.vatAmount > 0 : true);
    setPropSearch('');
    setColleagueStatus('پرداخت نشده');
  }, [open, prefill, bankCards]);

  const matchedProps = useMemo(() => {
    const q = toEnDigits(propSearch).trim().toLowerCase();
    if (!q) return properties.slice(0, 30);
    return properties.filter((p) =>
      toEnDigits(`${p.title} ${p.ownerName} ${p.address}`).toLowerCase().includes(q)
    );
  }, [properties, propSearch]);

  const selectedProperty = useMemo(
    () => properties.find((p) => String(p.id) === propertyId),
    [properties, propertyId]
  );

  const parsedAmount = parseMoney(amountStr);
  const calculatedVat =
    type === 'درآمد' && includeVat
      ? explicitVat !== null
        ? explicitVat
        : Math.round(parsedAmount * VAT_RATE)
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericCardId = parseInt(cardId, 10);
    if (!numericCardId || Number.isNaN(numericCardId)) {
      notify('warning', 'حساب بانکی انتخاب نشده', 'ابتدا یک حساب بانکی ثبت کنید.');
      return;
    }
    if (parsedAmount <= 0) {
      notify('warning', 'مبلغ تراکنش باید بیشتر از صفر باشد');
      return;
    }

    const card = bankCards.find((c) => c.id === numericCardId);
    await onSave({
      cardId: numericCardId,
      cardTitle: card?.title || '',
      type,
      amount: parsedAmount,
      title: title.trim(),
      propertyId: selectedProperty?.id ?? null,
      propertyName: selectedProperty?.title || '',
      colleagueStatus: selectedProperty?.colleagueName ? colleagueStatus : '',
      vatAmount: calculatedVat,
      date: getPersianDateTime().date,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="ثبت تراکنش مالی"
      icon={<ArrowDownLeft className="w-4 h-4 text-emerald-600" />}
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
            type="submit"
            form="filelinx-tx-form"
            disabled={bankCards.length === 0}
            className="px-5 py-2 rounded-xl accent-bg text-white text-xs font-bold disabled:opacity-50"
          >
            ثبت سند مالی
          </button>
        </>
      }
    >
      <form id="filelinx-tx-form" onSubmit={handleSubmit} className="space-y-3.5">
        {bankCards.length === 0 && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>ابتدا از بخش حساب‌ها حداقل یک کارت بانکی ثبت کنید.</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>حساب بانکی *</label>
            <select
              value={cardId}
              onChange={(e) => setCardId(e.target.value)}
              className={inputClass}
              required
            >
              {bankCards.length === 0 ? (
                <option value="">حسابی ثبت نشده</option>
              ) : (
                bankCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({formatMoneyDisplay(c.balance)})
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className={labelClass}>نوع تراکنش</label>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value as 'درآمد' | 'هزینه');
                setExplicitVat(null);
              }}
              className={inputClass}
            >
              <option value="درآمد">درآمد / کمیسیون</option>
              <option value="هزینه">هزینه / خروجی</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>مبلغ (تومان) *</label>
            <input
              type="text"
              required
              inputMode="numeric"
              dir="ltr"
              value={amountStr}
              onChange={(e) => {
                setAmountStr(formatMoneyInput(e.target.value));
                setExplicitVat(null);
              }}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>عنوان تراکنش *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {type === 'درآمد' && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={includeVat}
                onChange={(e) => {
                  setIncludeVat(e.target.checked);
                  setExplicitVat(null);
                }}
                className="w-4 h-4 accent-blue-600"
              />
              <span>مشمول مالیات بر ارزش افزوده (۱۰٪)</span>
            </label>
            <span className="text-xs font-extrabold text-amber-700 dark:text-amber-400 tabular-nums">
              {formatMoneyDisplay(calculatedVat)} تومان
            </span>
          </div>
        )}

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
          <label className={labelClass}>اتصال به فایل ملک (اختیاری)</label>
          <input
            type="text"
            value={propSearch}
            onChange={(e) => setPropSearch(e.target.value)}
            placeholder="جستجوی ملک بر اساس عنوان یا مالک..."
            className={inputClass}
          />
          <select
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            className={inputClass}
          >
            <option value="">-- بدون اتصال به ملک --</option>
            {matchedProps.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} ({p.ownerName})
              </option>
            ))}
          </select>
        </div>

        {selectedProperty?.colleagueName && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-2">
            <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
              این ملک دارای همکار معرف ({selectedProperty.colleagueName}) است.
            </div>
            <div>
              <label className={labelClass}>وضعیت تسویه سهم همکار</label>
              <select
                value={colleagueStatus}
                onChange={(e) => setColleagueStatus(e.target.value)}
                className={inputClass}
              >
                <option value="پرداخت نشده">پرداخت نشده</option>
                <option value="پرداخت شده">پرداخت شده</option>
              </select>
            </div>
          </div>
        )}
      </form>
    </ModalShell>
  );
};

/* ===================== FloatingNoteModal ===================== */
export const FloatingNoteModal: React.FC<{
  open: boolean;
  card: BankCard | null;
  onClose: () => void;
  onSave: (cardId: number, note: string) => Promise<void>;
}> = ({ open, card, onClose, onSave }) => {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open && card) setNote(card.note || '');
  }, [open, card]);

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={`یادداشت حساب: ${card?.title || ''}`}
      icon={<StickyNote className="w-4 h-4 text-violet-600" />}
      maxWidthClass="max-w-md"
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
            onClick={async () => {
              if (card?.id) await onSave(card.id, note);
              onClose();
            }}
            className="px-5 py-2 rounded-xl accent-bg text-white text-xs font-bold"
          >
            ذخیره یادداشت
          </button>
        </>
      }
    >
      <textarea
        rows={5}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="توضیحات، شماره شبا یا یادداشت‌های مرتبط با این حساب..."
        className={inputClass}
      />
    </ModalShell>
  );
};

/* ===================== CommissionCalcModal ===================== */
export const CommissionCalcModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const [mode, setMode] = useState<'sale' | 'rent'>('sale');
  const [salePrice, setSalePrice] = useState('');
  const [rentAmount, setRentAmount] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [isAgreed, setIsAgreed] = useState(false);
  const [agreedAmount, setAgreedAmount] = useState('');

  const result = useMemo(
    () =>
      calculateCommission({
        mode,
        price: parseMoney(salePrice),
        rent: parseMoney(rentAmount),
        deposit: parseMoney(depositAmount),
        isAgreed,
        agreedPerParty: parseMoney(agreedAmount),
      }),
    [mode, salePrice, rentAmount, depositAmount, isAgreed, agreedAmount]
  );

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="ماشین‌حساب کمیسیون صنف املاک"
      icon={<Calculator className="w-4 h-4 text-violet-600" />}
      maxWidthClass="max-w-lg"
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
      <div className="space-y-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          {(
            [
              { id: 'sale', label: 'خرید و فروش' },
              { id: 'rent', label: 'رهن و اجاره' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                mode === tab.id
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!isAgreed && mode === 'sale' && (
          <div>
            <label className={labelClass}>مبلغ کل معامله (تومان)</label>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              placeholder="5,000,000,000"
              value={salePrice}
              onChange={(e) => setSalePrice(formatMoneyInput(e.target.value))}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
        )}

        {!isAgreed && mode === 'rent' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>رهن / ودیعه (تومان)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={depositAmount}
                onChange={(e) => setDepositAmount(formatMoneyInput(e.target.value))}
                className={`${inputClass} text-right tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>اجاره ماهیانه (تومان)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={rentAmount}
                onChange={(e) => setRentAmount(formatMoneyInput(e.target.value))}
                className={`${inputClass} text-right tabular-nums`}
              />
            </div>
          </div>
        )}

        <div className="text-[11px] p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900 tabular-nums">
          سقف نرخنامه هر طرف: خرید و فروش {formatMoneyDisplay(SALE_CEILING)} تومان · رهن و اجاره{' '}
          {formatMoneyDisplay(RENT_CEILING)} تومان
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
            <label className={labelClass}>مبلغ کمیسیون توافقی از هر طرف (تومان)</label>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={agreedAmount}
              onChange={(e) => setAgreedAmount(formatMoneyInput(e.target.value))}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
        )}

        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 divide-y divide-emerald-100 dark:divide-emerald-900/60">
          {result.rows.map((row, i) => (
            <div
              key={i}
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

/* ===================== SeasonalVATModal ===================== */
export const SeasonalVATModal: React.FC<{
  open: boolean;
  transactions: Transaction[];
  onClose: () => void;
}> = ({ open, transactions, onClose }) => {
  const seasons = useMemo(() => {
    const base = [
      { name: 'بهار', months: [1, 2, 3], color: 'text-emerald-600 dark:text-emerald-400', total: 0, items: [] as Transaction[] },
      { name: 'تابستان', months: [4, 5, 6], color: 'text-amber-600 dark:text-amber-400', total: 0, items: [] as Transaction[] },
      { name: 'پاییز', months: [7, 8, 9], color: 'text-orange-600 dark:text-orange-400', total: 0, items: [] as Transaction[] },
      { name: 'زمستان', months: [10, 11, 12], color: 'text-blue-600 dark:text-blue-400', total: 0, items: [] as Transaction[] },
    ];

    for (const t of transactions) {
      if (t.type !== 'درآمد' || !(t.vatAmount > 0) || !t.date) continue;
      const parts = toEnDigits(t.date).split('/');
      const m = parseInt(parts[1], 10);
      const bucket = base.find((s) => s.months.includes(m));
      if (bucket) {
        bucket.total += t.vatAmount;
        bucket.items.push(t);
      }
    }
    return base;
  }, [transactions]);

  const allItems = seasons.flatMap((s) =>
    s.items.map((item) => ({ seasonName: s.name, seasonColor: s.color, item }))
  );

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="گزارش فصلی مالیات بر ارزش افزوده"
      icon={<BarChart3 className="w-4 h-4 text-cyan-600" />}
      maxWidthClass="max-w-2xl"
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
      <div className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {seasons.map((s) => (
            <div
              key={s.name}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-center"
            >
              <div className={`text-xs font-extrabold ${s.color}`}>{s.name}</div>
              <div className="text-base font-black text-slate-900 dark:text-white mt-2 tabular-nums">
                {formatMoneyDisplay(s.total)}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">تومان</div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 px-3 font-bold">فصل</th>
                <th className="py-2.5 px-3 font-bold">تاریخ</th>
                <th className="py-2.5 px-3 font-bold">عنوان</th>
                <th className="py-2.5 px-3 font-bold">مبلغ کل</th>
                <th className="py-2.5 px-3 font-bold">ارزش افزوده</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {allItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    تراکنش مشمول ارزش افزوده‌ای ثبت نشده است.
                  </td>
                </tr>
              ) : (
                allItems.map(({ seasonName, seasonColor, item }) => (
                  <tr key={item.id}>
                    <td className={`py-2.5 px-3 font-bold ${seasonColor}`}>{seasonName}</td>
                    <td className="py-2.5 px-3 tabular-nums text-slate-500">
                      {toFaDigits(item.date)}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {formatMoneyDisplay(item.amount)}
                    </td>
                    <td className="py-2.5 px-3 font-extrabold text-amber-700 dark:text-amber-400 tabular-nums">
                      {formatMoneyDisplay(item.vatAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </ModalShell>
  );
};
