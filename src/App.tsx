import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Moon,
  Palette,
  Plus,
  Sliders,
  Sun,
  UserPlus,
  Users,
  Wallet,
  X,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  ActiveView,
  Agent,
  AlarmItem,
  AppConfig,
  AppFont,
  AppTheme,
  BankCard,
  ClientRequest,
  CrmLog,
  GeneralReminder,
  Property,
  PropertyStatus,
  SessionUser,
  ToastItem,
  Transaction,
  TriggeredAlarmAlert,
  UserAccount,
  UserRole,
  VoiceDraftPayload,
} from './types';
import {
  addRecord,
  deleteRecord,
  ensureConfig,
  exportFullBackup,
  getAll,
  getById,
  getDefaultConfig,
  importFullBackup,
  putRecord,
} from './services/db';
import { startLoopingAlarm } from './services/audio';
import { hashSecret } from './utils/crypto';
import {
  getOrCreateDeviceId,
  isStoredProLicenseValid,
  saveActivatedProLicense,
  verifyProLicenseKey,
} from './utils/deviceLicense';
import { CommissionResult } from './utils/commission';
import {
  getPersianDateTime,
  normalizePersianDate,
  normalizeTime,
  toFaDigits,
} from './utils/format';
import { findMatchingProperties, findMatchingRequests, MatchResult } from './utils/matching';
import { AuthView } from './components/AuthView';
import {
  BAZAAR_PRIVACY_STORAGE_KEY,
  BazaarPrivacyGate,
} from './components/BazaarPrivacyGate';
import { GlobalTooltipLayer } from './components/GlobalTooltipLayer';
import { DashboardView } from './components/DashboardView';
import { PropertiesView } from './components/PropertiesView';
import { RequestsView } from './components/RequestsView';
import { BankingView } from './components/BankingView';
import { ArchiveView } from './components/ArchiveView';
import { SettingsView } from './components/SettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PropertyModal } from './components/modals/PropertyModal';
import { RequestModal } from './components/modals/RequestModal';
import { VoiceCaptureModal } from './components/modals/VoiceCaptureModal';
import {
  BankCardModal,
  CommissionCalcModal,
  FloatingNoteModal,
  SeasonalVATModal,
  TransactionModal,
  TransactionPrefill,
} from './components/modals/BankingModals';
import {
  AboutModal,
  ActiveAlarmAlertModal,
  AlarmModal,
  ConfirmDialog,
  ContractModal,
  CrmTimelineModal,
  DetailModal,
  LightboxModal,
  PrintableReceipt,
  ReminderModal,
  SearchResultsModal,
} from './components/modals/WorkflowModals';

const NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  shortLabel: string;
  tooltip: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColorClass: string;
  iconBgClass: string;
}> = [
  {
    id: 'dashboard',
    label: 'داشبورد آماری',
    shortLabel: 'داشبورد',
    tooltip: 'داشبورد آماری — نمای کلی املاک، متقاضیان و یادآوری‌ها',
    icon: LayoutDashboard,
    iconColorClass: 'text-blue-600 dark:text-blue-400',
    iconBgClass: 'bg-blue-500/12',
  },
  {
    id: 'properties',
    label: 'فایل‌های املاک',
    shortLabel: 'فایل‌ها',
    tooltip: 'فایل‌های املاک — ثبت، جستجو، تطبیق و مدیریت ملک‌ها',
    icon: Building2,
    iconColorClass: 'text-emerald-600 dark:text-emerald-400',
    iconBgClass: 'bg-emerald-500/12',
  },
  {
    id: 'requests',
    label: 'مشتریان و متقاضیان',
    shortLabel: 'متقاضیان',
    tooltip: 'مشتریان و متقاضیان — مدیریت تقاضاها و تطبیق هوشمند',
    icon: Users,
    iconColorClass: 'text-violet-600 dark:text-violet-400',
    iconBgClass: 'bg-violet-500/12',
  },
  {
    id: 'banking',
    label: 'حساب‌ها و مالی',
    shortLabel: 'مالی',
    tooltip: 'حساب‌ها و امور مالی — کارت‌های بانکی، تراکنش‌ها و کمیسیون',
    icon: CreditCard,
    iconColorClass: 'text-amber-600 dark:text-amber-400',
    iconBgClass: 'bg-amber-500/12',
  },
  {
    id: 'archive',
    label: 'بایگانی املاک',
    shortLabel: 'بایگانی',
    tooltip: 'بایگانی املاک — مشاهده و بازگردانی فایل‌های بایگانی‌شده',
    icon: Archive,
    iconColorClass: 'text-orange-600 dark:text-orange-400',
    iconBgClass: 'bg-orange-500/12',
  },
  {
    id: 'settings',
    label: 'تنظیمات پیشرفته',
    shortLabel: 'تنظیمات',
    tooltip: 'تنظیمات پیشرفته — شناسه دستگاه، نسخه پرو، پشتیبان و مشاورین',
    icon: Sliders,
    iconColorClass: 'text-cyan-600 dark:text-cyan-400',
    iconBgClass: 'bg-cyan-500/12',
  },
];

export default function App() {
  // Appearance state
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('flx_dark') === 'true');
  const [font, setFont] = useState<AppFont>(
    () => (localStorage.getItem('flx_font') as AppFont) || 'vazirmatn'
  );
  const [theme, setTheme] = useState<AppTheme>(
    () => (localStorage.getItem('flx_theme') as AppTheme) || 'default'
  );

  // Cafe Bazaar pre-launch permissions & privacy disclosure gate
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BAZAAR_PRIVACY_STORAGE_KEY) === 'accepted';
    } catch {
      return false;
    }
  });

  // Persistent unique Device ID for offline Pro activation
  const [deviceId, setDeviceId] = useState<string>(() => getOrCreateDeviceId());

  // Auth & navigation
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [liveTime, setLiveTime] = useState<string>(() => getPersianDateTime().timeWithSeconds);

  // Draggable Quick Action FAB position (left/top in px, persisted & viewport-clamped)
  const [fabPos, setFabPos] = useState<{ x: number; y: number }>(() => {
    const defaultY =
      typeof window !== 'undefined'
        ? Math.max(80, window.innerHeight - (window.innerWidth < 768 ? 124 : 84))
        : 520;
    try {
      const raw = localStorage.getItem('flx_fab_pos');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return { x: 20, y: defaultY };
  });
  const fabDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  }>({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    originX: 20,
    originY: 520,
  });

  // Data state
  const [config, setConfig] = useState<AppConfig>(getDefaultConfig());
  const [properties, setProperties] = useState<Property[]>([]);
  const [requests, setRequests] = useState<ClientRequest[]>([]);
  const [bankCards, setBankCards] = useState<BankCard[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [crmLogs, setCrmLogs] = useState<CrmLog[]>([]);
  const [reminders, setReminders] = useState<GeneralReminder[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);

  // Modals state
  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [propertyVoiceDraft, setPropertyVoiceDraft] = useState<VoiceDraftPayload<Property> | null>(
    null
  );

  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState<ClientRequest | null>(null);
  const [requestVoiceDraft, setRequestVoiceDraft] =
    useState<VoiceDraftPayload<ClientRequest> | null>(null);

  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceModalMode, setVoiceModalMode] = useState<'property' | 'request'>('property');

  const [bankCardModalOpen, setBankCardModalOpen] = useState(false);
  const [transactionModalOpen, setTransactionModalOpen] = useState(false);
  const [transactionPrefill, setTransactionPrefill] = useState<TransactionPrefill | null>(null);
  const [noteCard, setNoteCard] = useState<BankCard | null>(null);
  const [commissionCalcOpen, setCommissionCalcOpen] = useState(false);
  const [vatReportOpen, setVatReportOpen] = useState(false);

  const [contractProp, setContractProp] = useState<Property | null>(null);
  const [printPayload, setPrintPayload] = useState<{
    property: Property;
    result: CommissionResult;
  } | null>(null);

  const [detailProperty, setDetailProperty] = useState<Property | null>(null);
  const [detailRequest, setDetailRequest] = useState<ClientRequest | null>(null);

  const [matchState, setMatchState] = useState<{
    open: boolean;
    title: string;
    mode: 'requests' | 'properties';
    requestMatches: MatchResult<ClientRequest>[];
    propertyMatches: MatchResult<Property>[];
  }>({
    open: false,
    title: '',
    mode: 'requests',
    requestMatches: [],
    propertyMatches: [],
  });

  const [alarmTarget, setAlarmTarget] = useState<{
    type: 'property' | 'request';
    id: number;
    title: string;
  } | null>(null);

  const [crmTarget, setCrmTarget] = useState<{
    entityId: string;
    title: string;
  } | null>(null);

  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number }>({
    images: [],
    index: 0,
  });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmText?: string;
    danger?: boolean;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const [activeAlarmAlert, setActiveAlarmAlert] = useState<TriggeredAlarmAlert | null>(null);
  const stopAlarmAudioRef = useRef<(() => void) | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Notifications helper
  const notify = useCallback(
    (type: ToastItem['type'], title: string, message?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Sync dark mode, theme, and font classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    localStorage.setItem('flx_dark', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('font-vazirmatn', 'font-sahel', 'font-shabnam');
    root.classList.add(`font-${font}`);
    localStorage.setItem('flx_font', font);
  }, [font]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-space', 'theme-sunset');
    if (theme === 'space') root.classList.add('theme-space');
    if (theme === 'sunset') root.classList.add('theme-sunset');
    localStorage.setItem('flx_theme', theme);
  }, [theme]);

  // Live clock with seconds (updates every 1 second)
  useEffect(() => {
    const updateClock = () => setLiveTime(getPersianDateTime().timeWithSeconds);
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Keep draggable FAB safely inside viewport on resize
  useEffect(() => {
    const clampFab = () => {
      const size = 48;
      const pad = 10;
      const maxX = Math.max(pad, window.innerWidth - size - pad);
      const maxY = Math.max(pad, window.innerHeight - size - (window.innerWidth < 768 ? 64 : pad));
      setFabPos((prev) => ({
        x: Math.min(Math.max(pad, prev.x), maxX),
        y: Math.min(Math.max(pad, prev.y), maxY),
      }));
    };
    clampFab();
    window.addEventListener('resize', clampFab);
    return () => window.removeEventListener('resize', clampFab);
  }, []);

  // Load all data from IndexedDB & synchronize permanent Device ID
  const reloadAllData = useCallback(async () => {
    try {
      const [cfg, props, reqs, cards, txs, logs, rems, ags] = await Promise.all([
        ensureConfig(),
        getAll<Property>('properties'),
        getAll<ClientRequest>('requests'),
        getAll<BankCard>('bankCards'),
        getAll<Transaction>('transactions'),
        getAll<CrmLog>('crmLogs'),
        getAll<GeneralReminder>('reminders'),
        getAll<Agent>('agents'),
      ]);
      const syncedDeviceId = getOrCreateDeviceId(cfg.deviceId);
      setDeviceId(syncedDeviceId);
      let finalCfg = cfg;
      if (cfg.deviceId !== syncedDeviceId) {
        finalCfg = { ...cfg, deviceId: syncedDeviceId };
        await putRecord('config', finalCfg);
      }
      setConfig(finalCfg);
      setProperties(props);
      setRequests(reqs);
      setBankCards(cards);
      setTransactions(txs);
      setCrmLogs(logs);
      setReminders(rems);
      setAgents(ags);
    } catch {
      notify('error', 'خطا در بارگذاری اطلاعات', 'دسترسی به پایگاه داده محلی با مشکل مواجه شد.');
    }
  }, [notify]);

  useEffect(() => {
    if (currentUser) {
      reloadAllData();
    }
  }, [currentUser, reloadAllData]);

  // Pro license check bound to this device's unique Device ID (+ backward-compatible persisted flag)
  const isPro = useMemo(() => {
    if (config.proUnlocked) return true;
    const agencyName = config.agencyName || 'مدیر سیستم';
    if (config.proLicenseKey && verifyProLicenseKey(config.proLicenseKey, deviceId, agencyName)) {
      return true;
    }
    return isStoredProLicenseValid(deviceId, agencyName);
  }, [config, deviceId]);

  // Role-filtered views (agents only see their own files/requests)
  const visibleProperties = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'agent') {
      return properties.filter((p) => p.createdBy === currentUser.username);
    }
    return properties;
  }, [properties, currentUser]);

  const visibleRequests = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'agent') {
      return requests.filter((r) => r.createdBy === currentUser.username);
    }
    return requests;
  }, [requests, currentUser]);

  // Single, leak-free Reminder & Alarm Engine (checks every 15s with normalized Persian dates)
  useEffect(() => {
    if (!currentUser) return;

    const checkAlarms = async () => {
      const now = getPersianDateTime();
      const [allProps, allReqs] = await Promise.all([
        getAll<Property>('properties'),
        getAll<ClientRequest>('requests'),
      ]);

      for (const prop of allProps) {
        if (!prop.id || !prop.alarms?.length) continue;
        let changed = false;
        const updatedAlarms = prop.alarms.map((a) => {
          if (
            !a.isTriggered &&
            normalizePersianDate(a.date) === now.date &&
            normalizeTime(a.time) === now.time
          ) {
            changed = true;
            if (stopAlarmAudioRef.current) stopAlarmAudioRef.current();
            stopAlarmAudioRef.current = startLoopingAlarm(a.soundType);
            setActiveAlarmAlert({
              entityType: 'property',
              entityId: prop.id!,
              entityTitle: prop.title,
              alarm: a,
            });
            return { ...a, isTriggered: true };
          }
          return a;
        });
        if (changed) {
          await putRecord('properties', { ...prop, alarms: updatedAlarms });
          reloadAllData();
        }
      }

      for (const req of allReqs) {
        if (!req.id || !req.alarms?.length) continue;
        let changed = false;
        const updatedAlarms = req.alarms.map((a) => {
          if (
            !a.isTriggered &&
            normalizePersianDate(a.date) === now.date &&
            normalizeTime(a.time) === now.time
          ) {
            changed = true;
            if (stopAlarmAudioRef.current) stopAlarmAudioRef.current();
            stopAlarmAudioRef.current = startLoopingAlarm(a.soundType);
            setActiveAlarmAlert({
              entityType: 'request',
              entityId: req.id!,
              entityTitle: req.name,
              alarm: a,
            });
            return { ...a, isTriggered: true };
          }
          return a;
        });
        if (changed) {
          await putRecord('requests', { ...req, alarms: updatedAlarms });
          reloadAllData();
        }
      }
    };

    const interval = window.setInterval(checkAlarms, 15000);
    return () => {
      window.clearInterval(interval);
      if (stopAlarmAudioRef.current) {
        stopAlarmAudioRef.current();
        stopAlarmAudioRef.current = null;
      }
    };
  }, [currentUser, reloadAllData]);

  /* ===================== Handlers ===================== */

  const askConfirm = (opts: {
    title: string;
    message: string;
    confirmText?: string;
    danger?: boolean;
    onConfirm: () => void;
  }) => {
    setConfirmState({ ...opts, open: true });
  };

  const handleOpenNewProperty = () => {
    const activeCount = properties.filter((p) => !p.isArchived).length;
    if (!isPro && activeCount >= 5) {
      notify(
        'warning',
        'محدودیت نسخه رایگان (۵ فایل)',
        'برای ثبت فایل‌های نامحدود، نسخه پرو را در بخش تنظیمات فعال کنید.'
      );
      return;
    }
    setEditingProperty(null);
    setPropertyVoiceDraft(null);
    setPropertyModalOpen(true);
    setFabOpen(false);
  };

  const handleOpenNewRequest = () => {
    if (!isPro && requests.length >= 5) {
      notify(
        'warning',
        'محدودیت نسخه رایگان (۵ متقاضی)',
        'برای ثبت نامحدود مشتریان و متقاضیان، نسخه پرو را در بخش تنظیمات فعال کنید.'
      );
      return;
    }
    setEditingRequest(null);
    setRequestVoiceDraft(null);
    setRequestModalOpen(true);
    setFabOpen(false);
  };

  const handleOpenVoiceCapture = (mode: 'property' | 'request') => {
    const activePropCount = properties.filter((p) => !p.isArchived).length;
    if (mode === 'property' && !isPro && activePropCount >= 5) {
      notify(
        'warning',
        'محدودیت نسخه رایگان (۵ فایل)',
        'برای ثبت فایل‌های نامحدود، نسخه پرو را در بخش تنظیمات فعال کنید.'
      );
      return;
    }
    if (mode === 'request' && !isPro && requests.length >= 5) {
      notify(
        'warning',
        'محدودیت نسخه رایگان (۵ متقاضی)',
        'برای ثبت نامحدود مشتریان و متقاضیان، نسخه پرو را در بخش تنظیمات فعال کنید.'
      );
      return;
    }
    setVoiceModalMode(mode);
    setVoiceModalOpen(true);
    setFabOpen(false);
  };

  const handleSaveProperty = async (data: Omit<Property, 'id'> & { id?: number }) => {
    if (data.id) {
      await putRecord('properties', data);
      notify('success', 'فایل ملک با موفقیت به‌روزرسانی شد');
    } else {
      const activeCount = properties.filter((p) => !p.isArchived).length;
      if (!isPro && activeCount >= 5) {
        notify(
          'warning',
          'محدودیت نسخه رایگان (۵ فایل)',
          'برای ثبت فایل‌های نامحدود، نسخه پرو را در بخش تنظیمات فعال کنید.'
        );
        return;
      }
      await addRecord('properties', data);
      notify('success', 'فایل ملک جدید ثبت شد');
    }
    await reloadAllData();
  };

  const handleDeleteProperty = (id: number) => {
    askConfirm({
      title: 'حذف فایل ملک',
      message: 'آیا از حذف کامل این فایل ملک اطمینان دارید؟ این عملیات قابل بازگشت نیست.',
      confirmText: 'حذف فایل',
      onConfirm: async () => {
        await deleteRecord('properties', id);
        await reloadAllData();
        notify('success', 'فایل ملک حذف شد');
      },
    });
  };

  const handleArchiveProperty = async (id: number, archived: boolean) => {
    const prop = await getById<Property>('properties', id);
    if (!prop) return;
    await putRecord('properties', { ...prop, isArchived: archived });
    await reloadAllData();
    notify('info', archived ? 'فایل به بایگانی منتقل شد' : 'فایل از بایگانی بازگردانی شد');
  };

  const handleChangePropertyStatus = async (id: number, status: PropertyStatus) => {
    const prop = await getById<Property>('properties', id);
    if (!prop) return;
    await putRecord('properties', { ...prop, status });
    await reloadAllData();
    notify('success', 'وضعیت فایل تغییر یافت');
  };

  const handleSaveRequest = async (data: Omit<ClientRequest, 'id'> & { id?: number }) => {
    if (data.id) {
      await putRecord('requests', data);
      notify('success', 'مشخصات متقاضی به‌روزرسانی شد');
    } else {
      if (!isPro && requests.length >= 5) {
        notify(
          'warning',
          'محدودیت نسخه رایگان (۵ متقاضی)',
          'برای ثبت نامحدود مشتریان و متقاضیان، نسخه پرو را در بخش تنظیمات فعال کنید.'
        );
        return;
      }
      await addRecord('requests', data);
      notify('success', 'متقاضی جدید ثبت شد');
    }
    await reloadAllData();
  };

  const handleDeleteRequest = (id: number) => {
    askConfirm({
      title: 'حذف متقاضی',
      message: 'آیا از حذف این متقاضی اطمینان دارید؟',
      confirmText: 'حذف',
      onConfirm: async () => {
        await deleteRecord('requests', id);
        await reloadAllData();
        notify('success', 'متقاضی حذف شد');
      },
    });
  };

  const handleSaveBankCard = async (card: Omit<BankCard, 'id'>) => {
    await addRecord('bankCards', card);
    await reloadAllData();
    notify('success', 'حساب بانکی جدید ثبت شد');
  };

  const handleDeleteBankCard = (id: number) => {
    askConfirm({
      title: 'حذف حساب بانکی',
      message: 'آیا از حذف این کارت/حساب بانکی اطمینان دارید؟',
      confirmText: 'حذف حساب',
      onConfirm: async () => {
        await deleteRecord('bankCards', id);
        await reloadAllData();
        notify('success', 'حساب بانکی حذف شد');
      },
    });
  };

  const handleSaveCardNote = async (cardId: number, note: string) => {
    const card = await getById<BankCard>('bankCards', cardId);
    if (!card) return;
    await putRecord('bankCards', { ...card, note });
    await reloadAllData();
    notify('success', 'یادداشت حساب ذخیره شد');
  };

  const handleChangeCardColor = async (cardId: number, nextColor: string) => {
    const card = await getById<BankCard>('bankCards', cardId);
    if (!card) return;
    await putRecord('bankCards', { ...card, color: nextColor });
    await reloadAllData();
  };

  const handleSaveTransaction = async (tx: Omit<Transaction, 'id'>) => {
    await addRecord('transactions', tx);
    const card = await getById<BankCard>('bankCards', tx.cardId);
    if (card) {
      const nextBalance = tx.type === 'درآمد' ? card.balance + tx.amount : card.balance - tx.amount;
      await putRecord('bankCards', { ...card, balance: nextBalance });
    }
    await reloadAllData();
    notify('success', 'تراکنش مالی ثبت و موجودی حساب به‌روزرسانی شد');
  };

  // Fixed bug: deleting a transaction automatically reverts the bank card balance!
  const handleDeleteTransaction = (tx: Transaction) => {
    if (!tx.id) return;
    askConfirm({
      title: 'حذف تراکنش مالی',
      message: 'با حذف این تراکنش، مبلغ آن به صورت خودکار به موجودی حساب بانکی بازگردانده می‌شود. ادامه می‌دهید؟',
      confirmText: 'حذف و اصلاح موجودی',
      onConfirm: async () => {
        await deleteRecord('transactions', tx.id!);
        const card = await getById<BankCard>('bankCards', Number(tx.cardId));
        if (card) {
          const revertedBalance =
            tx.type === 'درآمد' ? card.balance - tx.amount : card.balance + tx.amount;
          await putRecord('bankCards', { ...card, balance: revertedBalance });
        }
        await reloadAllData();
        notify('success', 'تراکنش حذف و موجودی حساب اصلاح شد');
      },
    });
  };

  const handleRegisterContractTx = (prop: Property, result: CommissionResult) => {
    setContractProp(null);
    setTransactionPrefill({
      type: 'درآمد',
      title: `کمیسیون قرارداد ${prop.title}`,
      amount: result.grandTotal,
      vatAmount: result.vatTotal,
      propertyId: prop.id,
    });
    setTransactionModalOpen(true);
  };

  const handlePrintContract = (prop: Property, result: CommissionResult) => {
    setPrintPayload({ property: prop, result });
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
      }, 80);
    });
  };

  const handleOpenMatchForProperty = (prop: Property) => {
    const matches = findMatchingRequests(prop, visibleRequests);
    setMatchState({
      open: true,
      title: `متقاضیان منطبق با «${prop.title}»`,
      mode: 'requests',
      requestMatches: matches,
      propertyMatches: [],
    });
  };

  const handleOpenMatchForRequest = (req: ClientRequest) => {
    const matches = findMatchingProperties(req, visibleProperties);
    setMatchState({
      open: true,
      title: `فایل‌های منطبق با «${req.name}»`,
      mode: 'properties',
      requestMatches: [],
      propertyMatches: matches,
    });
  };

  const handleAddAlarm = async (alarm: Omit<AlarmItem, 'id' | 'isTriggered'>) => {
    if (!alarmTarget) return;
    const store = alarmTarget.type === 'property' ? 'properties' : 'requests';
    const record = await getById<Property | ClientRequest>(store, alarmTarget.id);
    if (!record) return;
    const nextAlarm: AlarmItem = {
      ...alarm,
      id: `alm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      isTriggered: false,
    };
    await putRecord(store, { ...record, alarms: [...(record.alarms || []), nextAlarm] });
    await reloadAllData();
    notify('success', 'آلارم با موفقیت ثبت شد');
  };

  const handleDeleteAlarm = async (alarmId: string) => {
    if (!alarmTarget) return;
    const store = alarmTarget.type === 'property' ? 'properties' : 'requests';
    const record = await getById<Property | ClientRequest>(store, alarmTarget.id);
    if (!record) return;
    await putRecord(store, {
      ...record,
      alarms: (record.alarms || []).filter((a) => a.id !== alarmId),
    });
    await reloadAllData();
    notify('info', 'آلارم حذف شد');
  };

  const handleDismissEntityAlarm = async (
    type: 'property' | 'request',
    entityId: number,
    alarmId: string
  ) => {
    const store = type === 'property' ? 'properties' : 'requests';
    const record = await getById<Property | ClientRequest>(store, entityId);
    if (!record) return;
    await putRecord(store, {
      ...record,
      alarms: (record.alarms || []).map((a) =>
        a.id === alarmId ? { ...a, isTriggered: true } : a
      ),
    });
    await reloadAllData();
    notify('success', 'یادآور انجام شد');
  };

  const handleAddCrmLog = async (desc: string) => {
    if (!crmTarget) return;
    const now = getPersianDateTime();
    await addRecord<Omit<CrmLog, 'id'>>('crmLogs', {
      entityId: crmTarget.entityId,
      desc,
      date: `${now.date} ${now.time}`,
    });
    await reloadAllData();
    notify('success', 'رویداد در پرونده مشتری ثبت شد');
  };

  const handleAddGeneralReminder = async (title: string, date: string, time: string) => {
    await addRecord<Omit<GeneralReminder, 'id'>>('reminders', {
      title,
      date,
      time,
      done: false,
    });
    await reloadAllData();
    notify('success', 'یادآوری جدید اضافه شد');
  };

  const handleToggleReminderDone = async (rem: GeneralReminder) => {
    await putRecord('reminders', { ...rem, done: !rem.done });
    await reloadAllData();
    notify('success', 'یادآوری انجام شد');
  };

  const handleDeleteReminder = async (id: number) => {
    await deleteRecord('reminders', id);
    await reloadAllData();
    notify('info', 'یادآوری حذف شد');
  };

  const handleSaveAgencyInfo = async (name: string, phone: string, address: string) => {
    const next: AppConfig = {
      ...config,
      agencyName: name.trim() || 'املاک فایلینکس',
      agencyPhone: phone.trim(),
      agencyAddress: address.trim(),
    };
    await putRecord('config', next);
    setConfig(next);
    notify('success', 'مشخصات آژانس ذخیره شد');
  };

  const handleAddConfigItem = async (
    key: 'features' | 'propertyTypes' | 'dealTypes',
    value: string
  ) => {
    if (config[key].includes(value)) {
      notify('warning', 'این مورد قبلاً وجود دارد');
      return;
    }
    const next: AppConfig = { ...config, [key]: [...config[key], value] };
    await putRecord('config', next);
    setConfig(next);
  };

  const handleRemoveConfigItem = async (
    key: 'features' | 'propertyTypes' | 'dealTypes',
    index: number
  ) => {
    const list = [...config[key]];
    list.splice(index, 1);
    const next: AppConfig = { ...config, [key]: list };
    await putRecord('config', next);
    setConfig(next);
  };

  const handleAddAgent = async (
    name: string,
    username: string,
    pass: string,
    role: UserRole
  ): Promise<boolean> => {
    const cleanUser = username.trim();
    const cleanName = name.trim();
    if (!cleanName || !cleanUser || pass.length < 4) {
      notify('warning', 'اطلاعات ناقص است', 'نام، نام کاربری و رمز عبور (حداقل ۴ کاراکتر) الزامی است.');
      return false;
    }

    const [users, existingAgents] = await Promise.all([
      getAll<UserAccount>('users'),
      getAll<Agent>('agents'),
    ]);
    const duplicate =
      users.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase()) ||
      existingAgents.some((a) => a.username.toLowerCase() === cleanUser.toLowerCase());
    if (duplicate) {
      notify('error', 'نام کاربری تکراری است', 'نام کاربری دیگری انتخاب کنید.');
      return false;
    }

    const passwordHash = await hashSecret(pass);
    await addRecord<Omit<Agent, 'id'>>('agents', {
      name: cleanName,
      username: cleanUser,
      passwordHash,
      role,
    });
    await reloadAllData();
    notify('success', 'مشاور جدید با موفقیت اضافه شد');
    return true;
  };

  const handleRemoveAgent = (id: number) => {
    askConfirm({
      title: 'حذف مشاور',
      message: 'آیا از حذف دسترسی این مشاور اطمینان دارید؟',
      confirmText: 'حذف مشاور',
      onConfirm: async () => {
        await deleteRecord('agents', id);
        await reloadAllData();
        notify('success', 'مشاور حذف شد');
      },
    });
  };

  const handleActivatePro = async (key: string) => {
    const clean = key.trim().toUpperCase();
    if (!clean) {
      notify('warning', 'کد فعال‌سازی وارد نشده است', 'لطفاً کد دریافتی از پشتیبانی را وارد نمایید.');
      return;
    }
    const agencyName = config.agencyName || 'مدیر سیستم';

    if (verifyProLicenseKey(clean, deviceId, agencyName)) {
      saveActivatedProLicense(clean, deviceId);
      const next: AppConfig = {
        ...config,
        deviceId,
        proUnlocked: true,
        proLicenseKey: clean,
      };
      await putRecord('config', next);
      setConfig(next);
      notify(
        'success',
        'نسخه پرو با موفقیت فعال شد',
        'تمامی محدودیت‌ها برای این دستگاه به‌صورت دائمی برداشته شد.'
      );
    } else {
      notify(
        'error',
        'کد فعال‌سازی نامعتبر است',
        'این کد با شناسه اختصاصی دستگاه شما مطابقت ندارد. لطفاً شناسه دستگاه را به پشتیبانی ارسال نمایید.'
      );
    }
  };

  const handleExportBackup = async () => {
    try {
      const data = await exportFullBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `filelinx_backup_${getPersianDateTime().date.replace(/\//g, '-')}.flnx`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify('success', 'فایل پشتیبان دانلود شد');
    } catch {
      notify('error', 'خطا در تهیه فایل پشتیبان');
    }
  };

  const handleImportBackup = (file: File) => {
    askConfirm({
      title: 'بازیابی فایل پشتیبان',
      message: 'با بازیابی این فایل، تمام اطلاعات فعلی جایگزین خواهند شد. آیا ادامه می‌دهید؟',
      confirmText: 'بازیابی اطلاعات',
      onConfirm: async () => {
        try {
          const text = await file.text();
          await importFullBackup(text);
          await reloadAllData();
          notify('success', 'بازیابی اطلاعات با موفقیت انجام شد');
        } catch (err) {
          notify(
            'error',
            'خطا در بازیابی پشتیبان',
            err instanceof Error ? err.message : 'فایل انتخاب‌شده معتبر نیست.'
          );
        }
      },
    });
  };

  const handleCycleTheme = () => {
    const order: AppTheme[] = ['default', 'space', 'sunset'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const handleLogout = () => {
    if (stopAlarmAudioRef.current) {
      stopAlarmAudioRef.current();
      stopAlarmAudioRef.current = null;
    }
    setActiveAlarmAlert(null);
    setCurrentUser(null);
    setActiveView('dashboard');
  };

  // Current alarm modal items
  const currentAlarmList = useMemo<AlarmItem[]>(() => {
    if (!alarmTarget) return [];
    if (alarmTarget.type === 'property') {
      return properties.find((p) => p.id === alarmTarget.id)?.alarms || [];
    }
    return requests.find((r) => r.id === alarmTarget.id)?.alarms || [];
  }, [alarmTarget, properties, requests]);

  const currentCrmLogs = useMemo<CrmLog[]>(() => {
    if (!crmTarget) return [];
    return crmLogs
      .filter((l) => l.entityId === crmTarget.entityId)
      .sort((a, b) => (b.id || 0) - (a.id || 0));
  }, [crmTarget, crmLogs]);

  // Toast overlay (rendered both on Auth and Main)
  const toastOverlay = (
    <div className="fixed bottom-20 md:bottom-5 right-5 z-50 flex flex-col gap-2 max-w-xs w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto surface-3d border border-slate-200 dark:border-slate-700 rounded-xl p-3 flex items-start gap-2.5"
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
          {t.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />}
          {t.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />}
          <div className="flex-1 min-w-0">
            <div className="text-xs font-extrabold text-slate-900 dark:text-white">{t.title}</div>
            {t.message && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                {t.message}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );

  if (!privacyAccepted) {
    return (
      <>
        <BazaarPrivacyGate
          onAccept={() => {
            try {
              localStorage.setItem(BAZAAR_PRIVACY_STORAGE_KEY, 'accepted');
            } catch {
              // ignore
            }
            setPrivacyAccepted(true);
          }}
        />
        {toastOverlay}
      </>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthView onAuthenticated={(u) => setCurrentUser(u)} notify={notify} />
        <GlobalTooltipLayer />
        {toastOverlay}
      </>
    );
  }

  const activeNavTitle = NAV_ITEMS.find((i) => i.id === activeView)?.label || 'داشبورد آماری';

  const handleFabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    fabDragRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: fabPos.x,
      originY: fabPos.y,
    };
  };

  const handleFabPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!fabDragRef.current.active) return;
    const dx = e.clientX - fabDragRef.current.startClientX;
    const dy = e.clientY - fabDragRef.current.startClientY;
    if (!fabDragRef.current.moved && Math.hypot(dx, dy) > 6) {
      fabDragRef.current.moved = true;
      setFabOpen(false);
    }
    if (fabDragRef.current.moved) {
      const size = 48;
      const pad = 10;
      const maxX = Math.max(pad, window.innerWidth - size - pad);
      const maxY = Math.max(pad, window.innerHeight - size - (window.innerWidth < 768 ? 64 : pad));
      const nextX = Math.min(Math.max(pad, fabDragRef.current.originX + dx), maxX);
      const nextY = Math.min(Math.max(pad, fabDragRef.current.originY + dy), maxY);
      setFabPos({ x: nextX, y: nextY });
    }
  };

  const handleFabPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!fabDragRef.current.active) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasDrag = fabDragRef.current.moved;
    fabDragRef.current.active = false;
    fabDragRef.current.moved = false;
    if (wasDrag) {
      try {
        localStorage.setItem('flx_fab_pos', JSON.stringify(fabPos));
      } catch {
        // ignore
      }
    } else {
      setFabOpen((o) => !o);
    }
  };

  const openFabDownward = typeof window !== 'undefined' && fabPos.y < 230;

  return (
    <div className="min-h-screen w-full flex bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 sticky top-0 h-screen surface-3d border-l border-slate-200/90 dark:border-slate-800 transition-all duration-200 z-20 ${
          sidebarCollapsed ? 'w-[70px]' : 'w-56'
        }`}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg accent-bg text-white flex items-center justify-center shrink-0 shadow-sm">
                <Building2 className="w-4 h-4" />
              </div>
              <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                فایلینکس
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            data-tooltip={sidebarCollapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
            aria-label="جمع / باز کردن منو"
            className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 mx-auto md:mx-0"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-2.5 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                data-tooltip={item.tooltip}
                aria-label={item.label}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap ${
                  active
                    ? 'menu-item-active-3d'
                    : 'menu-item-3d bg-white/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                } ${sidebarCollapsed ? 'justify-center px-2' : ''}`}
              >
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? 'bg-white/20 text-white' : `${item.iconBgClass} ${item.iconColorClass}`
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}

          {/* About Filelinx directly underneath Advanced Settings */}
          <div className="pt-1.5 mt-1.5 border-t border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              data-tooltip="درباره نرم‌افزار فایلینکس، توسعه‌دهنده و پشتیبانی"
              aria-label="درباره فایلینکس"
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap menu-item-3d bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${
                sidebarCollapsed ? 'justify-center px-2' : ''
              }`}
            >
              <span className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Info className="w-3.5 h-3.5" />
              </span>
              {!sidebarCollapsed && <span>درباره فایلینکس</span>}
            </button>
          </div>
        </nav>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top 3D Header with Clock (Seconds) & Top-Left Logout */}
        <header className="h-14 surface-3d border-b border-slate-200/90 dark:border-slate-800 px-3 md:px-5 flex items-center justify-between gap-2 shrink-0 sticky top-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <span className="md:hidden text-sm font-black accent-text whitespace-nowrap">
              فایلینکس
            </span>
            <span className="hidden md:inline text-xs font-black text-slate-900 dark:text-white truncate">
              {activeNavTitle}
            </span>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate max-w-[140px] lg:max-w-[220px]">
              {config.agencyName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton />

            {/* Live Clock with Seconds */}
            <div
              dir="ltr"
              data-tooltip="ساعت زنده سیستم"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700 text-[11px] sm:text-xs font-black text-slate-800 dark:text-slate-100 num-3d shadow-inner"
            >
              <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>{toFaDigits(liveTime)}</span>
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              data-tooltip={darkMode ? 'تغییر به حالت روز (روشن)' : 'تغییر به حالت شب (تیره)'}
              aria-label={darkMode ? 'حالت روشن' : 'حالت شب'}
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-600" />
              )}
            </button>

            <button
              type="button"
              onClick={handleCycleTheme}
              data-tooltip="تغییر رنگ پوسته برنامه (آبی / کهکشانی / غروب)"
              aria-label="تغییر رنگ پوسته"
              className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              <Palette className="w-3.5 h-3.5 text-fuchsia-600 dark:text-fuchsia-400" />
            </button>

            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              data-tooltip="درباره فایلینکس و اطلاعات تماس پشتیبانی"
              aria-label="درباره فایلینکس"
              className="md:hidden p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              <Info className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            </button>

            <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />

            {/* User Badge */}
            <div className="hidden sm:flex items-center gap-2">
              <div className="w-7 h-7 rounded-full accent-bg text-white text-[11px] font-black flex items-center justify-center shrink-0">
                {currentUser.name.slice(0, 2)}
              </div>
              <div className="hidden lg:block text-right leading-tight">
                <div className="text-[11px] font-black text-slate-900 dark:text-white">
                  {currentUser.name}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {currentUser.role === 'admin' ? 'مدیر سیستم' : 'مشاور'} ·{' '}
                  <span className={isPro ? 'text-emerald-600 dark:text-emerald-400 font-bold' : ''}>
                    {isPro ? 'نسخه پرو' : 'رایگان'}
                  </span>
                </div>
              </div>
            </div>

            {/* Sleek Top-Left Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              data-tooltip="خروج از حساب کاربری فعلی"
              aria-label="خروج از سیستم"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-600 hover:to-rose-800 text-white text-[11px] font-black whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline sm:inline">خروج</span>
            </button>
          </div>
        </header>

        {/* Active Section */}
        <main className="flex-1 p-3 md:p-4 pb-20 md:pb-6 max-w-7xl w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              properties={visibleProperties}
              requests={visibleRequests}
              reminders={reminders}
              onOpenNewProperty={handleOpenNewProperty}
              onOpenNewRequest={handleOpenNewRequest}
              onOpenVoiceProperty={() => handleOpenVoiceCapture('property')}
              onOpenVoiceRequest={() => handleOpenVoiceCapture('request')}
              onOpenNewReminder={() => setReminderModalOpen(true)}
              onToggleReminderDone={handleToggleReminderDone}
              onDeleteReminder={handleDeleteReminder}
              onDismissEntityAlarm={handleDismissEntityAlarm}
              onNavigateProperties={() => setActiveView('properties')}
              onNavigateRequests={() => setActiveView('requests')}
            />
          )}

          {activeView === 'properties' && (
            <PropertiesView
              properties={visibleProperties}
              config={config}
              isPro={isPro}
              onAddProperty={handleOpenNewProperty}
              onVoiceAddProperty={() => handleOpenVoiceCapture('property')}
              onEditProperty={(p) => {
                setPropertyVoiceDraft(null);
                setEditingProperty(p);
                setPropertyModalOpen(true);
              }}
              onDeleteProperty={handleDeleteProperty}
              onArchiveProperty={(id) => handleArchiveProperty(id, true)}
              onChangeStatus={handleChangePropertyStatus}
              onViewDetail={(p) => {
                setDetailRequest(null);
                setDetailProperty(p);
              }}
              onOpenGallery={(images, index) => setLightbox({ images, index })}
              onOpenMatch={handleOpenMatchForProperty}
              onOpenAlarm={(p) =>
                p.id && setAlarmTarget({ type: 'property', id: p.id, title: p.title })
              }
              onOpenContract={(p) => setContractProp(p)}
              onOpenCrm={(p) =>
                p.id &&
                setCrmTarget({
                  entityId: `property_${p.id}`,
                  title: p.ownerName || p.title,
                })
              }
            />
          )}

          {activeView === 'requests' && (
            <RequestsView
              requests={visibleRequests}
              config={config}
              isPro={isPro}
              onAddRequest={handleOpenNewRequest}
              onVoiceAddRequest={() => handleOpenVoiceCapture('request')}
              onEditRequest={(r) => {
                setRequestVoiceDraft(null);
                setEditingRequest(r);
                setRequestModalOpen(true);
              }}
              onDeleteRequest={handleDeleteRequest}
              onViewDetail={(r) => {
                setDetailProperty(null);
                setDetailRequest(r);
              }}
              onOpenMatch={handleOpenMatchForRequest}
              onOpenAlarm={(r) =>
                r.id && setAlarmTarget({ type: 'request', id: r.id, title: r.name })
              }
              onOpenCrm={(r) =>
                r.id &&
                setCrmTarget({
                  entityId: `request_${r.id}`,
                  title: r.name,
                })
              }
            />
          )}

          {activeView === 'banking' && (
            <BankingView
              bankCards={bankCards}
              transactions={transactions}
              onAddCard={() => setBankCardModalOpen(true)}
              onDeleteCard={handleDeleteBankCard}
              onOpenCardNote={(c) => setNoteCard(c)}
              onChangeCardColor={handleChangeCardColor}
              onAddTransaction={() => {
                setTransactionPrefill(null);
                setTransactionModalOpen(true);
              }}
              onDeleteTransaction={handleDeleteTransaction}
              onOpenCommissionCalc={() => setCommissionCalcOpen(true)}
              onOpenVatReport={() => setVatReportOpen(true)}
            />
          )}

          {activeView === 'archive' && (
            <ArchiveView
              properties={visibleProperties}
              onRestoreProperty={(id) => handleArchiveProperty(id, false)}
              onDeleteProperty={handleDeleteProperty}
              onViewDetail={(p) => {
                setDetailRequest(null);
                setDetailProperty(p);
              }}
              onOpenGallery={(images, index) => setLightbox({ images, index })}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              config={config}
              deviceId={deviceId}
              agents={agents}
              currentUser={currentUser}
              isPro={isPro}
              font={font}
              theme={theme}
              darkMode={darkMode}
              onSaveAgencyInfo={handleSaveAgencyInfo}
              onAddConfigItem={handleAddConfigItem}
              onRemoveConfigItem={handleRemoveConfigItem}
              onAddAgent={handleAddAgent}
              onRemoveAgent={handleRemoveAgent}
              onActivatePro={handleActivatePro}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onChangeFont={setFont}
              onChangeTheme={setTheme}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onShowPrivacyNotice={() => setPrivacyAccepted(false)}
              notify={notify}
            />
          )}
        </main>

        <footer className="hidden md:block text-center py-2 px-4 border-t border-slate-200/80 dark:border-slate-800 text-[10px] text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-900/80">
          © ۱۴۰۵ - طراحی و توسعه اختصاصی توسط <strong>سید حسن علوی</strong> | تمامی حقوق{' '}
          <strong>فایلینکس</strong> محفوظ است.
        </footer>
      </div>

      {/* Draggable Quick Action Floating Button (Touch & Mouse) */}
      <div
        style={{ left: `${fabPos.x}px`, top: `${fabPos.y}px` }}
        className="fixed z-40 select-none"
      >
        <div className="relative">
          {fabOpen && (
            <div
              className={`absolute left-1 flex flex-col gap-2 ${
                openFabDownward ? 'top-14' : 'bottom-14'
              }`}
            >
              <button
                type="button"
                data-tooltip="ثبت صوتی سریع ملک یا متقاضی"
                aria-label="ثبت صوتی سریع"
                onClick={() =>
                  handleOpenVoiceCapture(activeView === 'requests' ? 'request' : 'property')
                }
                className="w-10 h-10 rounded-full bg-gradient-to-b from-rose-500 to-rose-700 text-white shadow-lg flex items-center justify-center"
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-tooltip="ثبت دستی فایل ملک جدید"
                aria-label="ثبت فایل جدید"
                onClick={handleOpenNewProperty}
                className="w-10 h-10 rounded-full bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-lg flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-tooltip="ثبت دستی متقاضی جدید"
                aria-label="ثبت متقاضی جدید"
                onClick={handleOpenNewRequest}
                className="w-10 h-10 rounded-full bg-gradient-to-b from-blue-500 to-blue-700 text-white shadow-lg flex items-center justify-center"
              >
                <UserPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-tooltip="ثبت تراکنش مالی جدید"
                aria-label="ثبت تراکنش مالی"
                onClick={() => {
                  setTransactionPrefill(null);
                  setTransactionModalOpen(true);
                  setFabOpen(false);
                }}
                className="w-10 h-10 rounded-full bg-gradient-to-b from-amber-500 to-amber-700 text-white shadow-lg flex items-center justify-center"
              >
                <Wallet className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-tooltip="ماشین‌حساب کمیسیون املاک"
                aria-label="ماشین‌حساب کمیسیون"
                onClick={() => {
                  setCommissionCalcOpen(true);
                  setFabOpen(false);
                }}
                className="w-10 h-10 rounded-full bg-gradient-to-b from-violet-500 to-violet-700 text-white shadow-lg flex items-center justify-center"
              >
                <Calculator className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onPointerDown={handleFabPointerDown}
            onPointerMove={handleFabPointerMove}
            onPointerUp={handleFabPointerUp}
            aria-label="دسترسی سریع (قابل جابجایی)"
            data-tooltip="دسترسی سریع (ضربه برای باز کردن، کشیدن برای جابجایی)"
            className="w-12 h-12 rounded-full accent-bg text-white shadow-xl flex items-center justify-center touch-none cursor-grab active:cursor-grabbing ring-2 ring-white/40 dark:ring-slate-900/60"
          >
            {fabOpen ? <X className="w-5 h-5" /> : <Layers className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Bottom 3D Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 h-14 surface-3d border-t border-slate-200 dark:border-slate-800 grid grid-cols-6 gap-1 px-1 py-1 z-30">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              data-tooltip={item.tooltip}
              aria-label={item.label}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-extrabold ${
                active
                  ? 'menu-item-active-3d'
                  : 'text-slate-600 dark:text-slate-400 bg-transparent shadow-none'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-white' : item.iconColorClass}`} />
              <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <VoiceCaptureModal
        open={voiceModalOpen}
        initialMode={voiceModalMode}
        config={config}
        canCreateProperty={isPro || properties.filter((p) => !p.isArchived).length < 5}
        canCreateRequest={isPro || requests.length < 5}
        onClose={() => setVoiceModalOpen(false)}
        onPropertyDraftReady={(draft) => {
          setEditingProperty(null);
          setPropertyVoiceDraft(draft);
          setPropertyModalOpen(true);
          notify(
            'success',
            'اطلاعات ملک از صوت استخراج شد',
            'فیلدها را سریع بررسی کنید و دکمه ذخیره فایل را بزنید.'
          );
        }}
        onRequestDraftReady={(draft) => {
          setEditingRequest(null);
          setRequestVoiceDraft(draft);
          setRequestModalOpen(true);
          notify(
            'success',
            'اطلاعات متقاضی از صوت استخراج شد',
            'فیلدها را سریع بررسی کنید و دکمه ذخیره متقاضی را بزنید.'
          );
        }}
        notify={notify}
      />

      <PropertyModal
        open={propertyModalOpen}
        editingProperty={editingProperty}
        initialDraft={propertyVoiceDraft}
        config={config}
        currentUsername={currentUser.username}
        onClose={() => {
          setPropertyModalOpen(false);
          setEditingProperty(null);
          setPropertyVoiceDraft(null);
        }}
        onSave={handleSaveProperty}
        onQuickAddFeature={(f) => handleAddConfigItem('features', f)}
        onSwitchToVoice={() => {
          setPropertyModalOpen(false);
          setEditingProperty(null);
          setPropertyVoiceDraft(null);
          handleOpenVoiceCapture('property');
        }}
        notify={notify}
      />

      <RequestModal
        open={requestModalOpen}
        editingRequest={editingRequest}
        initialDraft={requestVoiceDraft}
        config={config}
        currentUsername={currentUser.username}
        onClose={() => {
          setRequestModalOpen(false);
          setEditingRequest(null);
          setRequestVoiceDraft(null);
        }}
        onSave={handleSaveRequest}
        onQuickAddFeature={(f) => handleAddConfigItem('features', f)}
        onSwitchToVoice={() => {
          setRequestModalOpen(false);
          setEditingRequest(null);
          setRequestVoiceDraft(null);
          handleOpenVoiceCapture('request');
        }}
        notify={notify}
      />

      <BankCardModal
        open={bankCardModalOpen}
        onClose={() => setBankCardModalOpen(false)}
        onSave={handleSaveBankCard}
      />

      <TransactionModal
        open={transactionModalOpen}
        bankCards={bankCards}
        properties={properties}
        prefill={transactionPrefill}
        onClose={() => {
          setTransactionModalOpen(false);
          setTransactionPrefill(null);
        }}
        onSave={handleSaveTransaction}
        notify={notify}
      />

      <FloatingNoteModal
        open={Boolean(noteCard)}
        card={noteCard}
        onClose={() => setNoteCard(null)}
        onSave={handleSaveCardNote}
      />

      <CommissionCalcModal
        open={commissionCalcOpen}
        onClose={() => setCommissionCalcOpen(false)}
      />

      <SeasonalVATModal
        open={vatReportOpen}
        transactions={transactions}
        onClose={() => setVatReportOpen(false)}
      />

      <ContractModal
        open={Boolean(contractProp)}
        property={contractProp}
        onClose={() => setContractProp(null)}
        onRegisterTransaction={handleRegisterContractTx}
        onPrintReceipt={handlePrintContract}
      />

      <PrintableReceipt
        property={printPayload?.property ?? null}
        result={printPayload?.result ?? null}
        config={config}
      />

      <DetailModal
        open={Boolean(detailProperty || detailRequest)}
        property={detailProperty}
        request={detailRequest}
        onClose={() => {
          setDetailProperty(null);
          setDetailRequest(null);
        }}
        onEditProperty={(p) => {
          setPropertyVoiceDraft(null);
          setEditingProperty(p);
          setPropertyModalOpen(true);
        }}
        onEditRequest={(r) => {
          setRequestVoiceDraft(null);
          setEditingRequest(r);
          setRequestModalOpen(true);
        }}
        onOpenGallery={(images, index) => setLightbox({ images, index })}
      />

      <SearchResultsModal
        open={matchState.open}
        title={matchState.title}
        mode={matchState.mode}
        requestMatches={matchState.requestMatches}
        propertyMatches={matchState.propertyMatches}
        onClose={() => setMatchState((prev) => ({ ...prev, open: false }))}
        onSelectProperty={(p) => {
          setDetailRequest(null);
          setDetailProperty(p);
        }}
        onSelectRequest={(r) => {
          setDetailProperty(null);
          setDetailRequest(r);
        }}
      />

      <AlarmModal
        open={Boolean(alarmTarget)}
        entityTitle={alarmTarget?.title || ''}
        alarms={currentAlarmList}
        onClose={() => setAlarmTarget(null)}
        onAddAlarm={handleAddAlarm}
        onDeleteAlarm={handleDeleteAlarm}
      />

      <CrmTimelineModal
        open={Boolean(crmTarget)}
        customerTitle={crmTarget?.title || ''}
        logs={currentCrmLogs}
        onClose={() => setCrmTarget(null)}
        onAddLog={handleAddCrmLog}
      />

      <ReminderModal
        open={reminderModalOpen}
        onClose={() => setReminderModalOpen(false)}
        onSave={handleAddGeneralReminder}
      />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      <LightboxModal
        images={lightbox.images}
        index={lightbox.index}
        onClose={() => setLightbox({ images: [], index: 0 })}
        onChangeIndex={(next) => setLightbox((prev) => ({ ...prev, index: next }))}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        danger={confirmState.danger}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
        onConfirm={() => {
          const cb = confirmState.onConfirm;
          setConfirmState((prev) => ({ ...prev, open: false }));
          cb();
        }}
      />

      <ActiveAlarmAlertModal
        alert={activeAlarmAlert}
        onDismiss={() => {
          if (stopAlarmAudioRef.current) {
            stopAlarmAudioRef.current();
            stopAlarmAudioRef.current = null;
          }
          setActiveAlarmAlert(null);
        }}
      />

      <GlobalTooltipLayer />
      {toastOverlay}
    </div>
  );
}
