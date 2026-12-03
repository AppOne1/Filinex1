import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Database,
  Download,
  KeyRound,
  Layers,
  Mail,
  Palette,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
  Type,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Agent, AppConfig, AppFont, AppTheme, SessionUser, UserRole } from '../types';
import { toFaDigits } from '../utils/format';

interface SettingsViewProps {
  config: AppConfig;
  deviceId: string;
  agents: Agent[];
  currentUser: SessionUser;
  isPro: boolean;
  font: AppFont;
  theme: AppTheme;
  darkMode: boolean;
  onSaveAgencyInfo: (name: string, phone: string, address: string) => void;
  onAddConfigItem: (key: 'features' | 'propertyTypes' | 'dealTypes', value: string) => void;
  onRemoveConfigItem: (key: 'features' | 'propertyTypes' | 'dealTypes', index: number) => void;
  onAddAgent: (name: string, username: string, pass: string, role: UserRole) => Promise<boolean>;
  onRemoveAgent: (id: number) => void;
  onActivatePro: (licenseKey: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onChangeFont: (font: AppFont) => void;
  onChangeTheme: (theme: AppTheme) => void;
  onToggleDarkMode: () => void;
  onShowPrivacyNotice?: () => void;
  notify?: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

type CategoryTab = 'features' | 'propertyTypes' | 'dealTypes';

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  deviceId,
  agents,
  currentUser,
  isPro,
  font,
  theme,
  darkMode,
  onSaveAgencyInfo,
  onAddConfigItem,
  onRemoveConfigItem,
  onAddAgent,
  onRemoveAgent,
  onActivatePro,
  onExportBackup,
  onImportBackup,
  onChangeFont,
  onChangeTheme,
  onToggleDarkMode,
  onShowPrivacyNotice,
  notify,
}) => {
  const [agencyName, setAgencyName] = useState(config.agencyName);
  const [agencyPhone, setAgencyPhone] = useState(config.agencyPhone);
  const [agencyAddress, setAgencyAddress] = useState(config.agencyAddress);

  const [activeCatTab, setActiveCatTab] = useState<CategoryTab>('features');
  const [newCatValue, setNewCatValue] = useState('');

  const [agentName, setAgentName] = useState('');
  const [agentUsername, setAgentUsername] = useState('');
  const [agentPass, setAgentPass] = useState('');
  const [agentRole, setAgentRole] = useState<UserRole>('agent');

  const [licenseKey, setLicenseKey] = useState('');
  const [copiedDeviceId, setCopiedDeviceId] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setAgencyName(config.agencyName);
    setAgencyPhone(config.agencyPhone);
    setAgencyAddress(config.agencyAddress);
  }, [config]);

  const isAdmin = currentUser.role === 'admin';

  const handleCopyDeviceId = async () => {
    try {
      await navigator.clipboard.writeText(deviceId);
      setCopiedDeviceId(true);
      notify?.('success', 'شناسه اختصاصی دستگاه کپی شد', 'این شناسه را جهت دریافت کد فعال‌سازی نسخه پرو ارسال نمایید.');
      window.setTimeout(() => setCopiedDeviceId(false), 2200);
    } catch {
      notify?.('info', 'شناسه دستگاه شما', deviceId);
    }
  };

  const handleAgentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onAddAgent(agentName, agentUsername, agentPass, agentRole);
    if (ok) {
      setAgentName('');
      setAgentUsername('');
      setAgentPass('');
      setAgentRole('agent');
    }
  };

  const categoryMeta: Record<
    CategoryTab,
    { label: string; placeholder: string; items: string[] }
  > = {
    features: {
      label: 'امکانات ملک',
      placeholder: 'امکان جدید (مثال: روف گاردن)...',
      items: config.features,
    },
    propertyTypes: {
      label: 'انواع ملک',
      placeholder: 'نوع ملک جدید (مثال: باغ‌ویلا)...',
      items: config.propertyTypes,
    },
    dealTypes: {
      label: 'انواع معامله',
      placeholder: 'نوع معامله جدید (مثال: معاوضه)...',
      items: config.dealTypes,
    },
  };

  const currentCat = categoryMeta[activeCatTab];

  const handleAddCategoryItem = () => {
    if (!newCatValue.trim()) return;
    onAddConfigItem(activeCatTab, newCatValue.trim());
    setNewCatValue('');
  };

  return (
    <div className="space-y-3">
      {/* Compact Header */}
      <div className="surface-3d border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white">
            تنظیمات پیشرفته سیستم
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            مدیریت آژانس، دسته‌بندی‌ها، مشاورین، ظاهر، شناسه دستگاه، اشتراک پرو و پشتیبان‌گیری
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
          {onShowPrivacyNotice && (
            <button
              type="button"
              onClick={onShowPrivacyNotice}
              data-tooltip="مشاهده مجدد اطلاعیه دسترسی‌ها و حریم خصوصی"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>حریم خصوصی و دسترسی‌ها</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1 num-3d">
            <Phone className="w-3.5 h-3.5 text-emerald-600" />
            <strong>۰۹۱۵۵۳۰۴۲۴۸</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Mail className="w-3.5 h-3.5 text-blue-600" />
            <strong>alavinia.sh@gmail.com</strong>
          </span>
        </div>
      </div>

      {/* Main Compact 2-Column Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
        {/* 1. Pro License + Unique Device ID (Prominent First Card) */}
        <div className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white">
              <span className="w-6 h-6 rounded-lg bg-amber-500/15 flex items-center justify-center">
                <KeyRound className="w-3.5 h-3.5 text-amber-500" />
              </span>
              <span>شناسه اختصاصی دستگاه و اشتراک پرو</span>
            </div>
            <span
              className={`text-[11px] font-extrabold ${
                isPro
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {isPro ? 'نسخه پرو فعال' : 'رایگان (سقف ۵ ملک و ۵ متقاضی)'}
            </span>
          </div>

          {/* Dedicated Device ID Box */}
          <div className="p-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/35 border border-indigo-200/80 dark:border-indigo-800/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-900 dark:text-indigo-200">
                <Smartphone className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>شناسه اختصاصی این دستگاه:</span>
              </div>
              <button
                type="button"
                onClick={handleCopyDeviceId}
                data-tooltip="کپی شناسه اختصاصی دستگاه برای ارسال به پشتیبانی"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shrink-0"
              >
                {copiedDeviceId ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>کپی شناسه</span>
                  </>
                )}
              </button>
            </div>

            <div
              dir="ltr"
              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 font-mono text-sm font-black tracking-widest text-center text-indigo-700 dark:text-indigo-300 select-all"
            >
              {deviceId}
            </div>

            <p className="text-[10px] text-indigo-800/85 dark:text-indigo-300/85 leading-relaxed">
              هر دستگاه شناسه منحصربه‌فرد خود را دارد. برای دریافت کد فعال‌سازی دائمی نسخه پرو، این شناسه را به پشتیبانی (۰۹۱۵۵۳۰۴۲۴۸) ارسال نمایید.
            </p>
          </div>

          {isPro ? (
            <div className="flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800 p-2.5 rounded-xl font-bold">
              <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>نسخه پرو برای این دستگاه به‌صورت دائمی و بدون محدودیت فعال است.</span>
            </div>
          ) : (
            <div className="flex gap-1.5">
              <input
                type="text"
                dir="ltr"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder="PRO-XXXX-XXXX"
                className="flex-1 px-2.5 py-1.5 text-xs font-mono text-left rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
              <button
                type="button"
                data-tooltip="ثبت کد لایسنس اختصاصی و بازکردن نسخه پرو"
                onClick={() => {
                  onActivatePro(licenseKey);
                  setLicenseKey('');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-extrabold whitespace-nowrap"
              >
                فعال‌سازی پرو
              </button>
            </div>
          )}
        </div>

        {/* 2. Agency Info */}
        <div className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white">
              <span className="w-6 h-6 rounded-lg bg-blue-500/15 flex items-center justify-center">
                <Building2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              </span>
              <span>اطلاعات آژانس املاک</span>
            </div>
            {isAdmin && (
              <button
                type="button"
                data-tooltip="ذخیره تغییرات مشخصات آژانس"
                onClick={() => onSaveAgencyInfo(agencyName, agencyPhone, agencyAddress)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg accent-bg text-white text-[11px] font-bold"
              >
                <Save className="w-3 h-3" />
                <span>ذخیره</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                نام آژانس
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                تلفن آژانس
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={agencyPhone}
                onChange={(e) => setAgencyPhone(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-60 num-3d"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                آدرس دفتر آژانس
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={agencyAddress}
                onChange={(e) => setAgencyAddress(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </div>
          </div>
        </div>

        {/* 3. Appearance: Font & Theme */}
        <div className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white">
              <span className="w-6 h-6 rounded-lg bg-fuchsia-500/15 flex items-center justify-center">
                <Palette className="w-3.5 h-3.5 text-fuchsia-600 dark:text-fuchsia-400" />
              </span>
              <span>ظاهر، رنگ و تایپوگرافی</span>
            </div>
            <button
              type="button"
              data-tooltip="تغییر حالت روشنایی و تاریکی محیط نرم‌افزار"
              onClick={onToggleDarkMode}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              {darkMode ? 'تغییر به حالت روشن' : 'تغییر به حالت شب'}
            </button>
          </div>

          <div className="space-y-2">
            <div>
              <div className="flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                <Type className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                <span>فونت برنامه</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'vazirmatn', label: 'وزیرمتن' },
                    { id: 'sahel', label: 'ساحل' },
                    { id: 'shabnam', label: 'شبنم' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-tooltip={`انتخاب فونت ${f.label}`}
                    onClick={() => onChangeFont(f.id)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                      font === f.id
                        ? 'menu-item-active-3d border-transparent'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                پوسته رنگی اصلی
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'default', label: 'آبی کلاسیک' },
                    { id: 'space', label: 'بنفش کهکشانی' },
                    { id: 'sunset', label: 'نارنجی غروب' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-tooltip={`انتخاب پوسته رنگی ${t.label}`}
                    onClick={() => onChangeTheme(t.id)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border ${
                      theme === t.id
                        ? 'menu-item-active-3d border-transparent'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 4. Dynamic Categories + Backup */}
        <div className="space-y-3">
          {/* Dynamic Categories */}
          <div className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white">
                <span className="w-6 h-6 rounded-lg bg-cyan-500/15 flex items-center justify-center">
                  <Layers className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                </span>
                <span>امکانات، انواع ملک و معاملات</span>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['features', 'propertyTypes', 'dealTypes'] as CategoryTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    data-tooltip={`مدیریت لیست ${categoryMeta[tab].label}`}
                    onClick={() => {
                      setActiveCatTab(tab);
                      setNewCatValue('');
                    }}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap ${
                      activeCatTab === tab
                        ? 'accent-bg text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {categoryMeta[tab].label} ({toFaDigits(categoryMeta[tab].items.length)})
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto py-0.5">
              {currentCat.items.map((item, idx) => (
                <div
                  key={`${activeCatTab}-${item}-${idx}`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    data-tooltip={`حذف «${item}»`}
                    onClick={() => onRemoveConfigItem(activeCatTab, idx)}
                    className="text-rose-500 hover:text-rose-700 p-0.5 rounded"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={newCatValue}
                onChange={(e) => setNewCatValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newCatValue.trim()) {
                    e.preventDefault();
                    handleAddCategoryItem();
                  }
                }}
                placeholder={currentCat.placeholder}
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
              <button
                type="button"
                data-tooltip="افزودن مورد جدید به لیست"
                onClick={handleAddCategoryItem}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن</span>
              </button>
            </div>
          </div>

          {/* Backup & Restore */}
          <div className="surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white">
                <span className="w-6 h-6 rounded-lg bg-emerald-500/15 flex items-center justify-center">
                  <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                </span>
                <span>پشتیبان‌گیری و بازیابی</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-tooltip="دانلود فایل پشتیبان کامل از تمامی اطلاعات"
                  onClick={onExportBackup}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                >
                  <Download className="w-3 h-3" />
                  <span>دانلود پشتیبان</span>
                </button>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      data-tooltip="بازیابی اطلاعات از فایل پشتیبان .flnx"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
                    >
                      <Upload className="w-3 h-3" />
                      <span>بازیابی</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".flnx,.json,.txt"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onImportBackup(file);
                        e.target.value = '';
                      }}
                    />
                  </>
                )}
              </div>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              خروجی کامل پایگاه داده با فرمت .flnx — هنگام بازیابی، ساختار فایل بررسی و جایگزین می‌شود.
            </p>
          </div>
        </div>

        {/* 5. Agents Manager (Admin Only - Full Width Compact Row) */}
        {isAdmin && (
          <div className="lg:col-span-2 surface-3d border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white">
                <span className="w-6 h-6 rounded-lg bg-violet-500/15 flex items-center justify-center">
                  <Users className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                </span>
                <span>مدیریت مشاورین و سطوح دسترسی ({toFaDigits(agents.length)})</span>
              </div>
            </div>

            {agents.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {agents.map((a) => (
                  <div
                    key={a.id}
                    className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-[11px]"
                  >
                    <span className="font-extrabold text-slate-900 dark:text-white">{a.name}</span>
                    <span className="text-slate-400">({a.username})</span>
                    <span className="font-bold text-violet-600 dark:text-violet-400">
                      {a.role === 'admin' ? 'مدیر' : 'مشاور'}
                    </span>
                    <button
                      type="button"
                      data-tooltip={`حذف مشاور ${a.name}`}
                      onClick={() => a.id && onRemoveAgent(a.id)}
                      className="p-0.5 rounded text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleAgentSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-end"
            >
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  نام مشاور
                </label>
                <input
                  type="text"
                  required
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="نام و نام خانوادگی"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  نام کاربری
                </label>
                <input
                  type="text"
                  required
                  value={agentUsername}
                  onChange={(e) => setAgentUsername(e.target.value)}
                  placeholder="username"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  رمز عبور
                </label>
                <input
                  type="password"
                  required
                  value={agentPass}
                  onChange={(e) => setAgentPass(e.target.value)}
                  placeholder="حداقل ۴ کاراکتر"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  سطح دسترسی
                </label>
                <select
                  value={agentRole}
                  onChange={(e) => setAgentRole(e.target.value as UserRole)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="agent">مشاور (فقط فایل‌های خود)</option>
                  <option value="admin">مدیر (دسترسی کامل)</option>
                </select>
              </div>
              <button
                type="submit"
                data-tooltip="ایجاد حساب مشاور جدید"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg accent-bg text-white text-xs font-bold h-[32px]"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>افزودن مشاور</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
