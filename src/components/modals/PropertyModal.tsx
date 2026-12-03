import React, { useEffect, useRef, useState } from 'react';
import { Building2, Camera, Mic, Plus, Sparkles, X } from 'lucide-react';
import { AppConfig, Property, PropertyStatus, VoiceDraftPayload, VoiceNote } from '../../types';
import {
  compressImageFile,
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

interface PropertyModalProps {
  open: boolean;
  editingProperty: Property | null;
  initialDraft?: VoiceDraftPayload<Property> | null;
  config: AppConfig;
  currentUsername: string;
  onClose: () => void;
  onSave: (data: Omit<Property, 'id'> & { id?: number }) => Promise<void>;
  onQuickAddFeature: (feature: string) => void;
  onSwitchToVoice?: () => void;
  notify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export const PropertyModal: React.FC<PropertyModalProps> = ({
  open,
  editingProperty,
  initialDraft,
  config,
  currentUsername,
  onClose,
  onSave,
  onQuickAddFeature,
  onSwitchToVoice,
  notify,
}) => {
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState('');
  const [deal, setDeal] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [rentStr, setRentStr] = useState('');
  const [area, setArea] = useState('');
  const [status, setStatus] = useState<PropertyStatus>('active');
  const [address, setAddress] = useState('');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [quickFeature, setQuickFeature] = useState('');
  const [featuresCustom, setFeaturesCustom] = useState('');
  const [buildYear, setBuildYear] = useState('');
  const [date, setDate] = useState('');
  const [margin, setMargin] = useState('');
  const [streetWidth, setStreetWidth] = useState('');
  const [colleagueName, setColleagueName] = useState('');
  const [colleaguePhone, setColleaguePhone] = useState('');
  const [colleagueOffice, setColleagueOffice] = useState('');
  const [desc, setDesc] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [voiceNote, setVoiceNote] = useState<VoiceNote | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Reset form cleanly whenever modal opens or target property / voice draft changes
  useEffect(() => {
    if (!open) return;
    if (editingProperty) {
      setOwnerName(editingProperty.ownerName || '');
      setOwnerPhone(editingProperty.ownerPhone || '');
      setTitle(editingProperty.title || '');
      setType(editingProperty.type || config.propertyTypes[0] || '');
      setDeal(editingProperty.deal || config.dealTypes[0] || '');
      setPriceStr(editingProperty.price ? formatMoney(editingProperty.price) : '');
      setRentStr(editingProperty.rent ? formatMoney(editingProperty.rent) : '');
      setArea(editingProperty.area ? String(editingProperty.area) : '');
      setStatus(editingProperty.status || 'active');
      setAddress(editingProperty.address || '');
      setSelectedFeatures(editingProperty.features || []);
      setFeaturesCustom(editingProperty.featuresCustom || '');
      setBuildYear(editingProperty.buildYear || '');
      setDate(editingProperty.date || getPersianDateTime().date);
      setMargin(editingProperty.margin || '');
      setStreetWidth(editingProperty.streetWidth || '');
      setColleagueName(editingProperty.colleagueName || '');
      setColleaguePhone(editingProperty.colleaguePhone || '');
      setColleagueOffice(editingProperty.colleagueOffice || '');
      setDesc(editingProperty.desc || '');
      setImages(editingProperty.images || []);
      setVoiceNote(editingProperty.voiceNote);
    } else if (initialDraft) {
      const f = initialDraft.fields;
      setOwnerName(f.ownerName || '');
      setOwnerPhone(f.ownerPhone || '');
      setTitle(f.title || '');
      setType(f.type || config.propertyTypes[0] || '');
      setDeal(f.deal || config.dealTypes[0] || '');
      setPriceStr(f.price ? formatMoney(f.price) : '');
      setRentStr(f.rent ? formatMoney(f.rent) : '');
      setArea(f.area ? String(f.area) : '');
      setStatus('active');
      setAddress(f.address || '');
      setSelectedFeatures(f.features || []);
      setFeaturesCustom(f.featuresCustom || '');
      setBuildYear(f.buildYear || '');
      setDate(getPersianDateTime().date);
      setMargin(f.margin || '');
      setStreetWidth(f.streetWidth || '');
      setColleagueName(f.colleagueName || '');
      setColleaguePhone(f.colleaguePhone || '');
      setColleagueOffice(f.colleagueOffice || '');
      setDesc(f.desc || '');
      setImages([]);
      setVoiceNote(initialDraft.voiceNote);
    } else {
      setOwnerName('');
      setOwnerPhone('');
      setTitle('');
      setType(config.propertyTypes[0] || '');
      setDeal(config.dealTypes[0] || '');
      setPriceStr('');
      setRentStr('');
      setArea('');
      setStatus('active');
      setAddress('');
      setSelectedFeatures([]);
      setFeaturesCustom('');
      setBuildYear('');
      setDate(getPersianDateTime().date);
      setMargin('');
      setStreetWidth('');
      setColleagueName('');
      setColleaguePhone('');
      setColleagueOffice('');
      setDesc('');
      setImages([]);
      setVoiceNote(undefined);
    }
    setQuickFeature('');
  }, [open, editingProperty, initialDraft, config.propertyTypes, config.dealTypes]);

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
    if (!selectedFeatures.includes(val)) {
      setSelectedFeatures((prev) => [...prev, val]);
    }
    if (!config.features.includes(val)) {
      onQuickAddFeature(val);
    }
    setQuickFeature('');
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = 4 - images.length;
    if (remaining <= 0) {
      notify('warning', 'حداکثر ۴ تصویر مجاز است');
      return;
    }

    setUploading(true);
    try {
      const nextImages: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const compressed = await compressImageFile(file);
        nextImages.push(compressed);
      }
      setImages((prev) => [...prev, ...nextImages].slice(0, 4));
    } catch (err) {
      notify('error', 'خطا در پردازش تصویر', err instanceof Error ? err.message : undefined);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericArea = parseFloat(toEnDigits(area)) || 0;
    if (numericArea <= 0) {
      notify('warning', 'متراژ معتبر وارد کنید');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        ...(editingProperty?.id != null ? { id: editingProperty.id } : {}),
        ownerName: ownerName.trim(),
        ownerPhone: toEnDigits(ownerPhone).trim(),
        title: title.trim(),
        type,
        deal,
        price: parseMoney(priceStr),
        rent: showRent ? parseMoney(rentStr) : 0,
        area: numericArea,
        status,
        address: address.trim(),
        features: selectedFeatures,
        featuresCustom: featuresCustom.trim(),
        buildYear: toEnDigits(buildYear).trim(),
        date: date.trim() || getPersianDateTime().date,
        margin: toEnDigits(margin).trim(),
        streetWidth: toEnDigits(streetWidth).trim(),
        colleagueName: colleagueName.trim(),
        colleaguePhone: toEnDigits(colleaguePhone).trim(),
        colleagueOffice: colleagueOffice.trim(),
        desc: desc.trim(),
        images,
        isArchived: editingProperty?.isArchived ?? false,
        createdBy: editingProperty?.createdBy ?? currentUsername,
        alarms: editingProperty?.alarms ?? [],
        ...(voiceNote ? { voiceNote } : {}),
      });
      onClose();
    } catch (err) {
      notify(
        'error',
        'خطا در ذخیره فایل ملک',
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
      title={editingProperty ? 'ویرایش فایل ملک' : 'ثبت فایل ملک جدید'}
      icon={<Building2 className="w-4 h-4 accent-text" />}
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
            form="filelinx-property-form"
            disabled={saving || uploading}
            className="px-5 py-2 rounded-xl accent-bg text-white text-xs font-bold disabled:opacity-60"
          >
            {saving ? 'در حال ذخیره...' : 'ذخیره فایل'}
          </button>
        </>
      }
    >
      <form id="filelinx-property-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Voice Draft Summary Banner & Quick Switch */}
        {!editingProperty && initialDraft ? (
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
            {!editingProperty && onSwitchToVoice && (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/25">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Mic className="w-4 h-4 accent-text shrink-0" />
                  <span>فرصت تایپ ندارید؟ مشخصات ملک را صوتی بگویید تا فرم خودکار پر شود.</span>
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

        {/* Owner */}
        <div className="space-y-3">
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1.5">
            اطلاعات مالک
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>نام مالک *</label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>تلفن مالک *</label>
              <input
                type="text"
                required
                dir="ltr"
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                className={`${inputClass} text-right tabular-nums`}
              />
            </div>
          </div>
        </div>

        {/* Core Info */}
        <div className="space-y-3">
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1.5">
            مشخصات اصلی ملک
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>عنوان فایل *</label>
              <input
                type="text"
                required
                placeholder="مثال: آپارتمان تک‌واحدی الهیه"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>نوع ملک</label>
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
                {showRent ? 'مبلغ رهن / ودیعه (تومان) *' : 'قیمت کل (تومان) *'}
              </label>
              <input
                type="text"
                required
                inputMode="numeric"
                dir="ltr"
                placeholder="5,000,000,000"
                value={priceStr}
                onChange={(e) => setPriceStr(formatMoneyInput(e.target.value))}
                className={`${inputClass} text-right tabular-nums`}
              />
            </div>
            {showRent && (
              <div>
                <label className={labelClass}>اجاره ماهیانه (تومان)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  placeholder="15,000,000"
                  value={rentStr}
                  onChange={(e) => setRentStr(formatMoneyInput(e.target.value))}
                  className={`${inputClass} text-right tabular-nums`}
                />
              </div>
            )}
            <div>
              <label className={labelClass}>متراژ (مترمربع) *</label>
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
              <label className={labelClass}>وضعیت فایل</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PropertyStatus)}
                className={inputClass}
              >
                <option value="active">فعال</option>
                <option value="review">در حال بررسی</option>
                <option value="inactive">غیرفعال</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>آدرس ملک *</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Features */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1.5">
            امکانات
          </h4>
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
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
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
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div>
            <label className={labelClass}>سایر امکانات (با ویرگول جدا کنید)</label>
            <input
              type="text"
              value={featuresCustom}
              onChange={(e) => setFeaturesCustom(e.target.value)}
              placeholder="کابینت چوب، داکت اسپلیت"
              className={inputClass}
            />
          </div>
        </div>

        {/* Extra specs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className={labelClass}>سال ساخت</label>
            <input
              type="text"
              placeholder="1403"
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
          <div>
            <label className={labelClass}>حاشیه ملک (متر)</label>
            <input
              type="text"
              value={margin}
              onChange={(e) => setMargin(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>عرض معبر (متر)</label>
            <input
              type="text"
              value={streetWidth}
              onChange={(e) => setStreetWidth(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Colleague */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-extrabold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1.5">
            مشخصات همکار معرف (اختیاری)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>نام همکار</label>
              <input
                type="text"
                value={colleagueName}
                onChange={(e) => setColleagueName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>تلفن همکار</label>
              <input
                type="text"
                dir="ltr"
                value={colleaguePhone}
                onChange={(e) => setColleaguePhone(e.target.value)}
                className={`${inputClass} text-right`}
              />
            </div>
            <div>
              <label className={labelClass}>آدرس دفتر همکار</label>
              <input
                type="text"
                value={colleagueOffice}
                onChange={(e) => setColleagueOffice(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Images (Compressed automatically!) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
            <h4 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 accent-text" />
              <span>تصاویر ملک (حداکثر ۴ تصویر - فشرده‌سازی خودکار)</span>
            </h4>
            {uploading && <span className="text-[11px] accent-text font-bold">در حال فشرده‌سازی...</span>}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handlePhotoChange}
          />
          <div className="flex flex-wrap gap-2.5">
            {images.map((src, idx) => (
              <div
                key={idx}
                className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
              >
                <img src={src} alt={`تصویر ${idx + 1}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute top-1 left-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            {images.length < 4 && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 text-slate-400 hover:text-blue-600 flex flex-col items-center justify-center gap-1 transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span className="text-[10px] font-bold">افزودن</span>
              </button>
            )}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className={labelClass}>توضیحات تکمیلی</label>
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
