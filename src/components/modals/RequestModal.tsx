import React, { useEffect, useState } from 'react';
import { Mic, Plus, Sparkles, UserPlus } from 'lucide-react';
import { AppConfig, ClientRequest, VoiceDraftPayload, VoiceNote } from '../../types';
import {
  formatMoney,
  formatMoneyInput,
  getPersianDateTime,
  isRentDeal,
  parseMoney,
  toEnDigits,
  toFaDigits,
} from '../../utils/format';
import { VoiceNotePlayer } from '../VoiceNotePlayer';
import { ModalShell } from './ModalShell';

interface RequestModalProps {
  open: boolean;
  editingRequest: ClientRequest | null;
  initialDraft?: VoiceDraftPayload<ClientRequest> | null;
  config: AppConfig;
  currentUsername: string;
  onClose: () => void;
  onSave: (data: Omit<ClientRequest, 'id'> & { id?: number }) => Promise<void>;
  onQuickAddFeature: (feature: string) => void;
  onSwitchToVoice?: () => void;
  notify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export const RequestModal: React.FC<RequestModalProps> = ({
  open,
  editingRequest,
  initialDraft,
  config,
  currentUsername,
  onClose,
  onSave,
  onQuickAddFeature,
  onSwitchToVoice,
  notify,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [type, setType] = useState('');
  const [deal, setDeal] = useState('');
  const [budgetStr, setBudgetStr] = useState('');
  const [rentStr, setRentStr] = useState('');
  const [area, setArea] = useState('');
  const [buildYear, setBuildYear] = useState('');
  const [date, setDate] = useState('');
  const [margin, setMargin] = useState('');
  const [streetWidth, setStreetWidth] = useState('');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [quickFeature, setQuickFeature] = useState('');
  const [featuresCustom, setFeaturesCustom] = useState('');
  const [desc, setDesc] = useState('');
  const [voiceNote, setVoiceNote] = useState<VoiceNote | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingRequest) {
      setName(editingRequest.name || '');
      setPhone(editingRequest.phone || '');
      setType(editingRequest.type || config.propertyTypes[0] || '');
      setDeal(editingRequest.deal || config.dealTypes[0] || '');
      setBudgetStr(editingRequest.budget ? formatMoney(editingRequest.budget) : '');
      setRentStr(editingRequest.rent ? formatMoney(editingRequest.rent) : '');
      setArea(editingRequest.area ? String(editingRequest.area) : '');
      setBuildYear(editingRequest.buildYear || '');
      setDate(editingRequest.date || getPersianDateTime().date);
      setMargin(editingRequest.margin || '');
      setStreetWidth(editingRequest.streetWidth || '');
      setSelectedFeatures(editingRequest.features || []);
      setFeaturesCustom(editingRequest.featuresCustom || '');
      setDesc(editingRequest.desc || '');
      setVoiceNote(editingRequest.voiceNote);
    } else if (initialDraft) {
      const f = initialDraft.fields;
      setName(f.name || '');
      setPhone(f.phone || '');
      setType(f.type || config.propertyTypes[0] || '');
      setDeal(f.deal || config.dealTypes[0] || '');
      setBudgetStr(f.budget ? formatMoney(f.budget) : '');
      setRentStr(f.rent ? formatMoney(f.rent) : '');
      setArea(f.area ? String(f.area) : '');
      setBuildYear(f.buildYear || '');
      setDate(getPersianDateTime().date);
      setMargin(f.margin || '');
      setStreetWidth(f.streetWidth || '');
      setSelectedFeatures(f.features || []);
      setFeaturesCustom(f.featuresCustom || '');
      setDesc(f.desc || '');
      setVoiceNote(initialDraft.voiceNote);
    } else {
      setName('');
      setPhone('');
      setType(config.propertyTypes[0] || '');
      setDeal(config.dealTypes[0] || '');
      setBudgetStr('');
      setRentStr('');
      setArea('');
      setBuildYear('');
      setDate(getPersianDateTime().date);
      setMargin('');
      setStreetWidth('');
      setSelectedFeatures([]);
      setFeaturesCustom('');
      setDesc('');
      setVoiceNote(undefined);
    }
    setQuickFeature('');
  }, [open, editingRequest, initialDraft, config.propertyTypes, config.dealTypes]);

  const showRent = isRentDeal(deal);
  const allFeatureOptions = Array.from(new Set([...config.features, ...selectedFeatures]));

  const toggleFeature = (feat: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  };

  const handleQuickFeature = () => {
    const val = quickFeature.trim();
    if (!val) return;
    if (!selectedFeatures.includes(val)) setSelectedFeatures((prev) => [...prev, val]);
    if (!config.features.includes(val)) onQuickAddFeature(val);
    setQuickFeature('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericArea = parseFloat(toEnDigits(area)) || 0;
    if (numericArea <= 0) {
      notify('warning', 'متراژ مدنظر را به درستی وارد کنید');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        ...(editingRequest?.id != null ? { id: editingRequest.id } : {}),
        name: name.trim(),
        phone: toEnDigits(phone).trim(),
        type,
        deal,
        budget: parseMoney(budgetStr),
        rent: showRent ? parseMoney(rentStr) : 0,
        area: numericArea,
        buildYear: toEnDigits(buildYear).trim(),
        date: date.trim() || getPersianDateTime().date,
        margin: toEnDigits(margin).trim(),
        streetWidth: toEnDigits(streetWidth).trim(),
        features: selectedFeatures,
        featuresCustom: featuresCustom.trim(),
        desc: desc.trim(),
        createdBy: editingRequest?.createdBy ?? currentUsername,
        alarms: editingRequest?.alarms ?? [],
        ...(voiceNote ? { voiceNote } : {}),
      });
      onClose();
    } catch (err) {
      notify(
        'error',
        'خطا در ذخیره متقاضی',
        err instanceof Error ? err.message : 'لطفاً مجدداً تلاش کنید.'
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';
  const labelClass = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1';

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={editingRequest ? 'ویرایش مشخصات متقاضی' : 'ثبت متقاضی جدید'}
      icon={<UserPlus className="w-4 h-4 accent-text" />}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            انصراف
          </button>
          <button
            type="submit"
            form="filelinx-request-form"
            disabled={saving}
            className="px-5 py-2 rounded-xl accent-bg text-white text-xs font-bold disabled:opacity-60"
          >
            {saving ? 'در حال ذخیره...' : 'ذخیره متقاضی'}
          </button>
        </>
      }
    >
      <form id="filelinx-request-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Voice Draft Summary Banner & Quick Switch */}
        {!editingRequest && initialDraft ? (
          <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {toFaDigits(initialDraft.extractedCount)} فیلد از صوت استخراج شد (
                  {initialDraft.engine === 'cloud-ai' ? 'هوش مصنوعی ابری' : 'موتور آفلاین'}) — بررسی و ذخیره تک‌لمسی
                </span>
              </div>
              {onSwitchToVoice && (
                <button
                  type="button"
                  onClick={onSwitchToVoice}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
                >
                  <Mic className="w-3 h-3" />
                  <span>ضبط مجدد</span>
                </button>
              )}
            </div>
            {voiceNote && (
              <VoiceNotePlayer voiceNote={voiceNote} onRemove={() => setVoiceNote(undefined)} />
            )}
          </div>
        ) : (
          <>
            {!editingRequest && onSwitchToVoice && (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/25">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Mic className="w-4 h-4 accent-text shrink-0" />
                  <span>فرصت تایپ ندارید؟ تقاضای مشتری را صوتی بگویید تا فرم خودکار پر شود.</span>
                </div>
                <button
                  type="button"
                  onClick={onSwitchToVoice}
                  className="px-3 py-1.5 rounded-lg accent-bg text-white text-[11px] font-extrabold whitespace-nowrap shrink-0"
                >
                  تکمیل صوتی
                </button>
              </div>
            )}
            {voiceNote && (
              <VoiceNotePlayer voiceNote={voiceNote} onRemove={() => setVoiceNote(undefined)} />
            )}
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>نام مشتری *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>تلفن *</label>
            <input
              type="text"
              required
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>نوع ملک مدنظر</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
              {config.propertyTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>نوع معامله</label>
            <select value={deal} onChange={(e) => setDeal(e.target.value)} className={inputClass}>
              {config.dealTypes.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>
              {showRent ? 'حداکثر رهن / ودیعه (تومان) *' : 'حداکثر بودجه (تومان) *'}
            </label>
            <input
              type="text"
              required
              inputMode="numeric"
              dir="ltr"
              placeholder="5,000,000,000"
              value={budgetStr}
              onChange={(e) => setBudgetStr(formatMoneyInput(e.target.value))}
              className={`${inputClass} text-right tabular-nums`}
            />
          </div>
          {showRent && (
            <div>
              <label className={labelClass}>حداکثر اجاره ماهیانه (تومان)</label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={rentStr}
                onChange={(e) => setRentStr(formatMoneyInput(e.target.value))}
                className={`${inputClass} text-right tabular-nums`}
              />
            </div>
          )}
          <div>
            <label className={labelClass}>متراژ مدنظر (مترمربع) *</label>
            <input
              type="text"
              required
              inputMode="numeric"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>سال ساخت مدنظر</label>
            <input
              type="text"
              value={buildYear}
              onChange={(e) => setBuildYear(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>تاریخ ثبت</label>
            <input
              type="text"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass}>حاشیه</label>
              <input
                type="text"
                value={margin}
                onChange={(e) => setMargin(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>عرض معبر</label>
              <input
                type="text"
                value={streetWidth}
                onChange={(e) => setStreetWidth(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className={labelClass}>امکانات مورد نیاز</label>
          <div className="flex flex-wrap gap-1.5">
            {allFeatureOptions.map((f) => {
              const checked = selectedFeatures.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => toggleFeature(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    checked
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={quickFeature}
              onChange={(e) => setQuickFeature(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleQuickFeature();
                }
              }}
              placeholder="افزودن سریع امکان جدید..."
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleQuickFeature}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <label className={labelClass}>سایر امکانات</label>
          <input
            type="text"
            value={featuresCustom}
            onChange={(e) => setFeaturesCustom(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>یادداشت و مناطق مدنظر</label>
          <textarea
            rows={2}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className={inputClass}
          />
        </div>
      </form>
    </ModalShell>
  );
};
