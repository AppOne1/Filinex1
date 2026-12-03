import React from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  HardDrive,
  Lock,
  Mic,
  ShieldCheck,
} from 'lucide-react';

interface BazaarPrivacyGateProps {
  onAccept: () => void;
}

export const BAZAAR_PRIVACY_STORAGE_KEY = 'flx_bazaar_privacy_accepted_v1';

export const BazaarPrivacyGate: React.FC<BazaarPrivacyGateProps> = ({ onAccept }) => {
  return (
    <div
      dir="rtl"
      className="min-h-screen w-full flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-4"
    >
      <div className="w-full max-w-lg surface-3d border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                اطلاعیه دسترسی‌ها و حریم خصوصی فایلینکس
              </h1>
            </div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              شفافیت کامل پیش از شروع کار با نرم‌افزار
            </p>
          </div>
        </div>

        {/* Core Required Statement for Cafe Bazaar Compliance */}
        <div className="p-4 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/80 text-xs sm:text-[13px] leading-7 font-bold text-emerald-950 dark:text-emerald-100">
          هرگونه دسترسی که نرم‌افزار <strong>فایلینکس</strong> درخواست می‌کند صرفاً جهت عملکرد بهتر و
          ارائه امکانات کاربردی نرم‌افزار می‌باشد و{' '}
          <span className="underline decoration-emerald-500 underline-offset-4">
            هیچ‌گونه اطلاعات آماری، شخصی یا محرمانه‌ای جمع‌آوری و یا سوءاستفاده نمی‌گردد.
          </span>
        </div>

        {/* Explicit Permission Breakdown (On-Demand Only) */}
        <div className="space-y-2.5">
          <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
            جزئیات دسترسی‌های اختیاری (فقط در لحظه استفاده توسط شما):
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs">
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <div className="w-8 h-8 rounded-lg bg-rose-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <Mic className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <div className="font-extrabold text-slate-900 dark:text-white">
                  میکروفون (ثبت صوتی و دیکته فارسی)
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                  تنها زمانی که خودتان دکمه ثبت صوتی را لمس کنید فعال می‌شود تا اطلاعات ملک یا متقاضی سریع ثبت گردد.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <div className="w-8 h-8 rounded-lg bg-blue-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <HardDrive className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <div className="font-extrabold text-slate-900 dark:text-white">
                  حافظه و گالری (تصاویر ملک و پشتیبان‌گیری)
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                  صرفاً برای انتخاب عکس ملک‌ها، بارگذاری فایل صوتی و ذخیره یا بازیابی فایل پشتیبان (.flnx) روی دستگاه شما.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
              <div className="w-8 h-8 rounded-lg bg-amber-500/15 flex items-center justify-center shrink-0 mt-0.5">
                <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <div className="font-extrabold text-slate-900 dark:text-white">
                  هشدار و یادآورهای محلی
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                  فقط برای پخش زنگ یادآوری قرارهای بازدید و پیگیری مشتریانی که خودتان تنظیم کرده‌اید.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Local Storage Assurance */}
        <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
          <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span>
            کلیه فایل‌های املاک، مشتریان و حساب‌های مالی شما به‌صورت کاملاً محلی روی گوشی خودتان ذخیره می‌شود.
          </span>
        </div>

        {/* Accept Action */}
        <button
          type="button"
          onClick={onAccept}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-600 hover:to-emerald-800 text-white text-sm font-black flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>متوجه شدم و ورود به نرم‌افزار فایلینکس</span>
        </button>
      </div>
    </div>
  );
};
