import React, { useEffect, useState } from 'react';
import { Building2, KeyRound, Lock, ShieldQuestion, Sparkles, User, UserPlus } from 'lucide-react';
import { Agent, SessionUser, UserAccount } from '../types';
import { addRecord, getAll, getById, putRecord, seedDemoWorkspace } from '../services/db';
import { hashSecret, verifySecret } from '../utils/crypto';

interface AuthViewProps {
  onAuthenticated: (user: SessionUser, isNewOrDemo?: boolean) => void;
  notify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

type AuthMode = 'login' | 'signup' | 'recovery';

export const AuthView: React.FC<AuthViewProps> = ({ onAuthenticated, notify }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [hasExistingUsers, setHasExistingUsers] = useState<boolean>(true);
  const [loading, setLoading] = useState(false);

  // Login fields
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');

  // Signup fields
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPass, setSignupPass] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');
  const [signupAnswer, setSignupAnswer] = useState('');

  // Recovery fields
  const [recUser, setRecUser] = useState('');
  const [recAnswer, setRecAnswer] = useState('');
  const [recNewPass, setRecNewPass] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [users, agents] = await Promise.all([
          getAll<UserAccount>('users'),
          getAll<Agent>('agents'),
        ]);
        const anyUsers = users.length > 0 || agents.length > 0;
        setHasExistingUsers(anyUsers);
        if (!anyUsers) {
          setMode('signup');
        }
      } catch {
        // Fallback to login screen
      }
    })();
  }, []);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = signupUsername.trim();
    const answer = signupAnswer.trim();

    if (username.length < 3) {
      notify('warning', 'نام کاربری کوتاه است', 'حداقل ۳ کاراکتر وارد کنید.');
      return;
    }
    if (signupPass.length < 4) {
      notify('warning', 'رمز عبور کوتاه است', 'رمز عبور باید حداقل ۴ کاراکتر باشد.');
      return;
    }
    if (signupPass !== signupConfirm) {
      notify('error', 'عدم تطابق رمز عبور', 'رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    if (!answer) {
      notify('warning', 'پاسخ امنیتی الزامی است');
      return;
    }

    setLoading(true);
    try {
      const [users, agents] = await Promise.all([
        getAll<UserAccount>('users'),
        getAll<Agent>('agents'),
      ]);
      const exists =
        users.some((u) => u.username.toLowerCase() === username.toLowerCase()) ||
        agents.some((a) => a.username.toLowerCase() === username.toLowerCase());

      if (exists) {
        notify('error', 'نام کاربری تکراری است', 'این نام کاربری قبلاً ثبت شده است.');
        return;
      }

      const [passwordHash, answerHash] = await Promise.all([
        hashSecret(signupPass),
        hashSecret(answer.toLowerCase()),
      ]);

      await addRecord<Omit<UserAccount, 'id'>>('users', {
        username,
        passwordHash,
        answerHash,
        role: 'admin',
      });

      notify('success', 'حساب کاربری با موفقیت ایجاد شد', 'به فایلینکس خوش آمدید.');
      onAuthenticated({ username, name: username, role: 'admin' }, true);
    } catch {
      notify('error', 'خطا در ثبت‌نام', 'لطفاً مجدداً تلاش کنید.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = loginUser.trim();
    if (!username || !loginPass) return;

    setLoading(true);
    try {
      const [users, agents] = await Promise.all([
        getAll<UserAccount>('users'),
        getAll<Agent>('agents'),
      ]);

      // 1. Check main users
      const matchedUser = users.find((u) => u.username.toLowerCase() === username.toLowerCase());
      if (matchedUser) {
        const res = await verifySecret(loginPass, matchedUser.passwordHash, matchedUser.password);
        if (res.valid) {
          if (res.needsMigration) {
            const passwordHash = await hashSecret(loginPass);
            const answerHash = matchedUser.answer
              ? await hashSecret(matchedUser.answer.toLowerCase())
              : matchedUser.answerHash;
            await putRecord<UserAccount>('users', {
              id: matchedUser.id,
              username: matchedUser.username,
              passwordHash,
              answerHash,
              role: matchedUser.role || 'admin',
            });
          }
          notify('success', 'ورود موفق', `خوش آمدید، ${matchedUser.username}`);
          onAuthenticated({
            username: matchedUser.username,
            name: matchedUser.username,
            role: matchedUser.role || 'admin',
          });
          return;
        }
      }

      // 2. Check legacy settings store (migration from older Filelinx versions)
      const legacy = await getById<{
        id: number;
        username?: string;
        password?: string;
        securityAnswer?: string;
      }>('settings', 1);
      if (legacy && legacy.username && legacy.username.toLowerCase() === username.toLowerCase()) {
        const res = await verifySecret(loginPass, undefined, legacy.password);
        if (res.valid) {
          const passwordHash = await hashSecret(loginPass);
          const answerHash = legacy.securityAnswer
            ? await hashSecret(legacy.securityAnswer.toLowerCase())
            : undefined;
          await addRecord<Omit<UserAccount, 'id'>>('users', {
            username: legacy.username,
            passwordHash,
            answerHash,
            role: 'admin',
          });
          notify('success', 'ورود موفق', 'حساب قدیمی شما به سیستم امن جدید ارتقا یافت.');
          onAuthenticated({
            username: legacy.username,
            name: legacy.username,
            role: 'admin',
          });
          return;
        }
      }

      // 3. Check agents store
      const matchedAgent = agents.find((a) => a.username.toLowerCase() === username.toLowerCase());
      if (matchedAgent) {
        const res = await verifySecret(loginPass, matchedAgent.passwordHash, matchedAgent.password);
        if (res.valid) {
          if (res.needsMigration) {
            const passwordHash = await hashSecret(loginPass);
            await putRecord<Agent>('agents', {
              id: matchedAgent.id,
              name: matchedAgent.name,
              username: matchedAgent.username,
              passwordHash,
              role: matchedAgent.role,
            });
          }
          notify('success', 'ورود موفق', `خوش آمدید، ${matchedAgent.name}`);
          onAuthenticated({
            username: matchedAgent.username,
            name: matchedAgent.name,
            role: matchedAgent.role,
          });
          return;
        }
      }

      notify('error', 'خطای ورود', 'نام کاربری یا رمز عبور اشتباه است.');
    } catch {
      notify('error', 'خطا در بررسی اطلاعات ورود');
    } finally {
      setLoading(false);
    }
  };

  const handleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = recUser.trim();
    const answer = recAnswer.trim().toLowerCase();
    if (recNewPass.length < 4) {
      notify('warning', 'رمز عبور جدید باید حداقل ۴ کاراکتر باشد');
      return;
    }

    setLoading(true);
    try {
      const users = await getAll<UserAccount>('users');
      const user = users.find((u) => u.username.toLowerCase() === username.toLowerCase());
      if (!user) {
        notify('error', 'خطا', 'نام کاربری یا پاسخ امنیتی اشتباه است.');
        return;
      }

      const check = await verifySecret(answer, user.answerHash, user.answer?.toLowerCase());
      if (!check.valid) {
        notify('error', 'خطا', 'نام کاربری یا پاسخ امنیتی اشتباه است.');
        return;
      }

      const passwordHash = await hashSecret(recNewPass);
      const answerHash = user.answerHash || (await hashSecret(answer));
      await putRecord<UserAccount>('users', {
        id: user.id,
        username: user.username,
        passwordHash,
        answerHash,
        role: user.role || 'admin',
      });

      notify('success', 'رمز عبور با موفقیت تغییر کرد', 'اکنون می‌توانید با رمز جدید وارد شوید.');
      setRecUser('');
      setRecAnswer('');
      setRecNewPass('');
      setMode('login');
    } catch {
      notify('error', 'خطا در بازیابی رمز عبور');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLaunch = async () => {
    setLoading(true);
    try {
      await seedDemoWorkspace('مدیر دمو');
      notify('info', 'محیط آزمایشی آماده شد', 'اطلاعات نمونه جهت بررسی امکانات بارگذاری گردید.');
      onAuthenticated({ username: 'مدیر دمو', name: 'مدیر آژانس (دمو)', role: 'admin' }, true);
    } catch {
      notify('error', 'خطا در راه‌اندازی محیط دمو');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-500/15 border border-blue-500/30 text-blue-600 dark:text-blue-400 mb-4">
            <Building2 className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            فایلینکس
          </h1>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
            سیستم جامع مدیریت فایل‌ها، متقاضیان و امور مالی املاک
          </p>
        </div>

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                نام کاربری
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-blue-500 dark:text-blue-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={loginUser}
                  onChange={(e) => setLoginUser(e.target.value)}
                  placeholder="نام کاربری خود را وارد کنید"
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                رمز عبور
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-amber-500 dark:text-amber-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => setMode('recovery')}
                className="text-xs font-semibold accent-text hover:underline"
              >
                فراموشی رمز عبور؟
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl accent-bg text-white text-sm font-bold transition-colors disabled:opacity-60"
            >
              {loading ? 'در حال بررسی...' : 'ورود به سیستم'}
            </button>

            <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400">
              حساب کاربری ندارید؟{' '}
              <button
                type="button"
                onClick={() => setMode('signup')}
                className="font-bold accent-text hover:underline"
              >
                ثبت‌نام کنید
              </button>
            </div>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={handleSignup} className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200 pb-1">
              <UserPlus className="w-4 h-4 accent-text" />
              <span>{hasExistingUsers ? 'ایجاد حساب مدیر جدید' : 'راه‌اندازی اولین حساب مدیریت'}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                نام کاربری
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-blue-500 dark:text-blue-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={signupUsername}
                  onChange={(e) => setSignupUsername(e.target.value)}
                  placeholder="مثال: admin"
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  رمز عبور
                </label>
                <input
                  type="password"
                  required
                  value={signupPass}
                  onChange={(e) => setSignupPass(e.target.value)}
                  placeholder="حداقل ۴ کاراکتر"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  تکرار رمز عبور
                </label>
                <input
                  type="password"
                  required
                  value={signupConfirm}
                  onChange={(e) => setSignupConfirm(e.target.value)}
                  placeholder="تکرار رمز"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                نام اولین مدرسه شما؟ (سوال امنیتی بازیابی رمز)
              </label>
              <div className="relative">
                <ShieldQuestion className="w-4 h-4 text-emerald-500 dark:text-emerald-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={signupAnswer}
                  onChange={(e) => setSignupAnswer(e.target.value)}
                  placeholder="پاسخ امنیتی خود را وارد کنید"
                  className="w-full pr-10 pl-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl accent-bg text-white text-sm font-bold transition-colors disabled:opacity-60"
            >
              {loading ? 'در حال ثبت...' : 'ثبت‌نام و ورود به سیستم'}
            </button>

            {hasExistingUsers && (
              <div className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                حساب کاربری دارید؟{' '}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="font-bold accent-text hover:underline"
                >
                  ورود
                </button>
              </div>
            )}
          </form>
        )}

        {mode === 'recovery' && (
          <form onSubmit={handleRecovery} className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200 pb-1">
              <KeyRound className="w-4 h-4 accent-text" />
              <span>بازیابی رمز عبور</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                نام کاربری
              </label>
              <input
                type="text"
                required
                value={recUser}
                onChange={(e) => setRecUser(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                نام اولین مدرسه شما؟
              </label>
              <input
                type="text"
                required
                value={recAnswer}
                onChange={(e) => setRecAnswer(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                رمز عبور جدید
              </label>
              <input
                type="password"
                required
                value={recNewPass}
                onChange={(e) => setRecNewPass(e.target.value)}
                placeholder="حداقل ۴ کاراکتر"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl accent-bg text-white text-sm font-bold transition-colors disabled:opacity-60"
            >
              {loading ? 'در حال تغییر...' : 'تغییر رمز عبور'}
            </button>

            <div className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
              رمز خود را به خاطر آوردید؟{' '}
              <button
                type="button"
                onClick={() => setMode('login')}
                className="font-bold accent-text hover:underline"
              >
                بازگشت به ورود
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={loading}
            onClick={handleDemoLaunch}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>ورود سریع به محیط نمایشی (با داده‌های نمونه)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
