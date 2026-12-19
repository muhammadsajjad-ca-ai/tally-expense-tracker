import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Home,
  List,
  MoreHorizontal,
  Moon,
  PieChart,
  Plus,
  Sun,
} from 'lucide-react';
import type {
  Account,
  AccountType,
  AppData,
  AppLanguage,
  Budget,
  Category,
  CurrencyCode,
  DebtRecord,
  FriendlyToast,
  NavTab,
  ProfileGoal,
  RecurringRule,
  SavingsGoal,
  SmartRule,
  Transaction,
  TransactionType,
  UndoEntry,
} from './types';
import { buildDefaultExchangeRates, buildDefaultUsdRates } from './data/currencies';
import { createEmptyAppData, createSampleAppData, DEFAULT_CATEGORIES } from './data/seed';
import {
  createAutoBackup,
  loadAppData,
  saveAppData,
  wipeAllData,
} from './db/storage';
import {
  advanceDateByFrequency,
  computeBudgetStatuses,
  computeLoggingStreak,
  currentMonthKey,
  learnSmartRule,
  processAutoPostRecurring,
  todayISO,
} from './utils/finance';
import { formatMoney } from './data/currencies';
import { fetchLiveUsdRates, syncLegacyRates } from './utils/fx';
import { isRTL, t } from './utils/i18n';
import { buildPersonalMessage } from './utils/messages';
import { migrateAppData } from './utils/migrate';
import { getProfileDisplayName } from './utils/profile';
import { HomeView } from './components/HomeView';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { ReportsView } from './components/ReportsView';
import { type MoreSection, MoreView } from './components/MoreView';
import { ProfileAvatar } from './components/ProfileAvatar';
import { QuickAddSheet } from './components/QuickAddSheet';
import { OnboardingView, type OnboardingAccount } from './components/OnboardingView';
import { LockScreen } from './components/LockScreen';
import { UndoToast } from './components/UndoToast';
import { PWAInstallButton } from './components/PWAInstallButton';
import { WelcomeGate } from './components/WelcomeGate';
import { DevelopedBy } from './components/DevelopedBy';
import { SyncCard, type SyncStatus } from './components/SyncCard';
import { CalculatorSheet, CurrencyConverterSheet, HomeToolsRow } from './components/ToolsSheets';
import {
  clearSync,
  downloadSyncFile,
  findSyncFile,
  getFileMeta,
  getGoogleUser,
  getToken,
  isSyncConfigured,
  loadSyncState,
  preloadGoogle,
  saveSyncState,
  uploadSyncFile,
  type RemoteFile,
  type SyncPayload,
  type SyncState,
} from './utils/googleSync';

/** Re-lock (ask for the PIN again) when the app comes back after being in the background this long. */
const RELOCK_AFTER_MS = 30 * 1000;

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export default function App() {
  const [data, setData] = useState<AppData | null>(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  // First-time welcome screen (before setup). Returning users go straight to the PIN login.
  const [showWelcome, setShowWelcome] = useState(true);
  const enterApp = useCallback(() => {
    setShowWelcome(false);
    window.scrollTo(0, 0);
  }, []);
  const hiddenAtRef = useRef<number | null>(null);

  // ---------- Google Drive sync ----------
  const [sync, setSync] = useState<SyncState>(() => loadSyncState());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncMsg, setSyncMsg] = useState<string | undefined>();
  const [calcOpen, setCalcOpen] = useState(false);
  const [fxOpen, setFxOpen] = useState(false);
  const [syncChoice, setSyncChoice] = useState<{ remote: SyncPayload; file: RemoteFile; token: string } | null>(null);
  const syncRef = useRef(sync);
  const dataRef = useRef<AppData | null>(null);
  const applyingRemoteRef = useRef(false);
  const bootedRef = useRef(false);
  const updateSync = useCallback((patch: Partial<SyncState>) => {
    const next = { ...syncRef.current, ...patch };
    syncRef.current = next;
    saveSyncState(next);
    setSync(next);
  }, []);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [moreSection, setMoreSection] = useState<MoreSection>('menu');

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [undo, setUndo] = useState<UndoEntry | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [friendlyToast, setFriendlyToast] = useState<FriendlyToast | null>(null);
  const undoTimer = useRef<number | null>(null);
  const noticeTimer = useRef<number | null>(null);
  const friendlyTimer = useRef<number | null>(null);
  const backupCounter = useRef(0);
  const fxTriedRef = useRef(false);

  const showNotice = useCallback((msg: string) => {
    setFriendlyToast(null);
    setNotice(msg);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  const showFriendly = useCallback((toast: FriendlyToast | null, fallbackMsg?: string) => {
    if (!toast) {
      if (fallbackMsg) showNotice(fallbackMsg);
      return;
    }
    setNotice(null);
    setFriendlyToast(toast);
    if (friendlyTimer.current) window.clearTimeout(friendlyTimer.current);
    friendlyTimer.current = window.setTimeout(() => setFriendlyToast(null), 4500);
  }, [showNotice]);

  const showUndo = useCallback((label: string, transactions: Transaction[]) => {
    setUndo({ label, transactions, expiresAt: Date.now() + 6500 });
    if (undoTimer.current) window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndo(null), 6500);
  }, []);

  // Load persisted data from IndexedDB on boot & migrate non-destructively
  useEffect(() => {
    let mounted = true;
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const autostart = params.get('autostart') === '1';
      const shortcutAction = params.get('action');

      let rawLoaded = await loadAppData();
      let loaded: AppData;
      if (!rawLoaded) {
        if (autostart) {
          loaded = createSampleAppData('USD', new Date(), 'en', 'PK');
          await saveAppData(loaded);
          await createAutoBackup(loaded, 'Initial demo snapshot');
        } else {
          loaded = createEmptyAppData('USD', 'en', 'PK');
        }
      } else {
        loaded = migrateAppData(rawLoaded);
        if ((rawLoaded.schemaVersion ?? 1) < (loaded.schemaVersion ?? 2)) {
          await createAutoBackup(rawLoaded, 'Pre-migration snapshot (v1)');
          await saveAppData(loaded);
        }
      }

      // Auto-post due recurring rules
      if (loaded.recurring.length > 0 && loaded.settings.hasCompletedOnboarding) {
        const { updatedRules, generatedTransactions } = processAutoPostRecurring(
          loaded.recurring,
          todayISO()
        );
        if (generatedTransactions.length > 0) {
          const existingIds = new Set(loaded.transactions.map((tx) => tx.id));
          const fresh = generatedTransactions
            .filter((tx) => !existingIds.has(tx.id))
            .map((tx) => {
              const cur = tx.currency ?? loaded.settings.displayCurrency;
              return {
                ...tx,
                currency: cur,
                exchangeRateToUsd: loaded.settings.usdRates[cur] ?? 1,
              };
            });
          if (fresh.length > 0) {
            loaded = {
              ...loaded,
              recurring: updatedRules,
              transactions: [...fresh, ...loaded.transactions],
            };
            await saveAppData(loaded);
          }
        }
      }

      if (!mounted) return;
      setData(loaded);
      // Every open requires the PIN login (PIN is mandatory for all users).
      setLocked(Boolean(loaded.settings.pinHash));
      setLoading(false);

      // Handle PWA home-screen shortcut actions
      if (loaded.settings.hasCompletedOnboarding) {
        if (shortcutAction === 'add-expense') {
          setQuickAddType('expense');
          setQuickAddOpen(true);
        } else if (shortcutAction === 'add-income') {
          setQuickAddType('income');
          setQuickAddOpen(true);
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    preloadGoogle();
  }, []);

  const applyRemote = useCallback(
    async (payload: SyncPayload, file: RemoteFile) => {
      const incoming = migrateAppData(payload.data);
      applyingRemoteRef.current = true;
      await saveAppData(incoming);
      setData(incoming);
      updateSync({
        fileId: file.id,
        lastRemoteModified: file.modifiedTime,
        lastSyncAt: Date.now(),
        lastLocalChangeAt: undefined,
      });
    },
    [updateSync]
  );

  const pushLocal = useCallback(
    async (token: string, fileId?: string) => {
      const d = dataRef.current;
      if (!d || !d.settings.hasCompletedOnboarding || d.settings.isSampleData) return;
      const f = await uploadSyncFile(token, d, fileId ?? syncRef.current.fileId);
      updateSync({ fileId: f.id, lastRemoteModified: f.modifiedTime, lastSyncAt: Date.now(), lastLocalChangeAt: undefined });
    },
    [updateSync]
  );

  /** Two-way sync. `interactive` may open Google's sign-in popup (only from a tap). */
  const syncNow = useCallback(
    async (interactive: boolean) => {
      if (!syncRef.current.connected) return;
      setSyncStatus('syncing');
      setSyncMsg(undefined);
      try {
        const token = await getToken(interactive, syncRef.current.email);
        if (!token) {
          setSyncStatus('error');
          setSyncMsg('Tap "Sync now" to reconnect to Google.');
          return;
        }
        const s = syncRef.current;
        let meta = s.fileId ? await getFileMeta(token, s.fileId) : null;
        if (!meta) meta = await findSyncFile(token);
        const localDirty = Boolean(s.lastLocalChangeAt && (!s.lastSyncAt || s.lastLocalChangeAt > s.lastSyncAt));
        const remoteChanged = Boolean(meta && meta.modifiedTime !== s.lastRemoteModified);
        if (meta && remoteChanged) {
          const remote = await downloadSyncFile(token, meta.id);
          if (!localDirty || remote.savedAt > (s.lastLocalChangeAt ?? 0)) {
            await applyRemote(remote, meta);
          } else {
            await pushLocal(token, meta.id);
          }
        } else if (!meta || localDirty) {
          await pushLocal(token, meta?.id);
        } else {
          updateSync({ lastSyncAt: Date.now() });
        }
        setSyncStatus('idle');
      } catch (e) {
        setSyncStatus('error');
        setSyncMsg(e instanceof Error ? e.message : 'Sync failed.');
      }
    },
    [applyRemote, pushLocal, updateSync]
  );

  /** "Continue with Google" from the welcome screen or the Home card. */
  const connectGoogle = useCallback(async () => {
    if (!isSyncConfigured()) {
      setSyncStatus('error');
      setSyncMsg('Google sync is being switched on and will be available shortly.');
      return;
    }
    setSyncStatus('syncing');
    setSyncMsg(undefined);
    try {
      const token = await getToken(true);
      if (!token) throw new Error('Google sign-in failed.');
      const user = await getGoogleUser(token);
      const file = await findSyncFile(token);
      updateSync({ connected: true, email: user.email, name: user.name, fileId: file?.id });
      const d = dataRef.current;
      const localHasRealData = Boolean(d?.settings.hasCompletedOnboarding && !d.settings.isSampleData);
      if (file) {
        const remote = await downloadSyncFile(token, file.id);
        if (!localHasRealData) {
          await applyRemote(remote, file);
          setShowWelcome(false);
          if (remote.data.settings?.pinHash) setLocked(true);
        } else {
          setSyncChoice({ remote, file, token });
        }
      } else if (localHasRealData) {
        await pushLocal(token);
      } else {
        // New user: continue to setup; data is uploaded once setup is done.
        setShowWelcome(false);
      }
      setSyncStatus('idle');
    } catch (e) {
      setSyncStatus('error');
      setSyncMsg(e instanceof Error ? e.message : 'Google sign-in failed.');
    }
  }, [applyRemote, pushLocal, updateSync]);

  const disconnectGoogle = useCallback(() => {
    clearSync();
    syncRef.current = { connected: false };
    setSync({ connected: false });
    setSyncStatus('idle');
    setSyncMsg(undefined);
  }, []);

  // Auto-sync a few seconds after any change on this device
  useEffect(() => {
    if (!data) return;
    if (!bootedRef.current) {
      bootedRef.current = true;
      return;
    }
    if (applyingRemoteRef.current) {
      applyingRemoteRef.current = false;
      return;
    }
    if (!syncRef.current.connected || !data.settings.hasCompletedOnboarding || data.settings.isSampleData) return;
    updateSync({ lastLocalChangeAt: Date.now() });
    const t = window.setTimeout(() => void syncNow(false), 2500);
    return () => window.clearTimeout(t);
  }, [data, syncNow, updateSync]);

  // Ask for the PIN again when the app returns from the background (e.g. reopened from the home screen).
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        return;
      }
      const hiddenAt = hiddenAtRef.current;
      hiddenAtRef.current = null;
      if (hiddenAt !== null && Date.now() - hiddenAt >= RELOCK_AFTER_MS) {
        // Only takes effect once a PIN exists (render checks pinHash before the lock state).
        setLocked(true);
      }
    };
    const onPageShow = (e: PageTransitionEvent) => {
      // Restored from the back/forward cache: treat as a fresh open.
      if (e.persisted) setLocked(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);

  // Sync theme mode with <html class="dark"> and localStorage
  useEffect(() => {
    if (!data) return;
    const mode = data.settings.theme;
    try {
      localStorage.setItem('tally-theme', mode);
    } catch {}
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    if (mode === 'system') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [data?.settings.theme]);

  // Sync language & RTL dir
  useEffect(() => {
    if (!data) return;
    const lang = data.settings.language || 'en';
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL(lang) ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('tally-lang', lang);
    } catch {}
  }, [data?.settings.language]);

  // Sync accent color CSS variable theme
  useEffect(() => {
    if (!data) return;
    const accent = data.settings.accentColor || 'teal';
    document.documentElement.dataset.accent = accent;
    try {
      localStorage.setItem('tally-accent', accent);
    } catch {}
  }, [data?.settings.accentColor]);

  // Helper to update state & persist offline to IndexedDB
  const commit = useCallback((updater: (prev: AppData) => AppData, backupReason?: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveAppData(next).catch((err) => console.warn('Save failed', err));
      backupCounter.current += 1;
      if (backupReason || backupCounter.current % 15 === 0) {
        createAutoBackup(next, backupReason ?? 'Periodic auto-backup').catch(() => {});
      }
      return next;
    });
  }, []);

  // Live FX auto-refresh once per session when online and cache >24h old
  const refreshLiveRates = useCallback(async (silent = false) => {
    if (!navigator.onLine) {
      if (!silent) showNotice('Offline — using cached exchange rates.');
      return;
    }
    try {
      const result = await fetchLiveUsdRates();
      commit((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          usdRates: result.usdRates,
          exchangeRates: syncLegacyRates(
            prev.settings.displayCurrency || prev.settings.defaultCurrency,
            result.usdRates
          ),
          ratesUpdatedAt: result.updatedAt,
          ratesSource: result.source,
        },
      }));
      if (!silent) showNotice('Exchange rates updated from live API.');
    } catch {
      if (!silent) showNotice('Could not reach FX service — using cached rates.');
    }
  }, [commit, showNotice]);

  useEffect(() => {
    if (!data || fxTriedRef.current || !data.settings.hasCompletedOnboarding) return;
    fxTriedRef.current = true;
    const stale =
      !data.settings.ratesUpdatedAt ||
      Date.now() - data.settings.ratesUpdatedAt > ONE_DAY_MS;
    if (stale && navigator.onLine) {
      refreshLiveRates(true);
    }
  }, [data, refreshLiveRates]);

  // Browser notification checks for due bills & optional daily spending reminder
  useEffect(() => {
    if (!data || !data.settings.hasCompletedOnboarding) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const today = todayISO();
    if (data.settings.lastReminderDate === today) return;

    const messages: string[] = [];
    if (data.settings.billRemindersEnabled) {
      const dueSoon = data.recurring.filter((r) => {
        if (!r.active || r.type !== 'expense') return false;
        const daysAway = Math.ceil(
          (new Date(`${r.nextDueDate}T00:00:00`).getTime() -
            new Date(`${today}T00:00:00`).getTime()) /
            ONE_DAY_MS
        );
        return daysAway >= 0 && daysAway <= (r.reminderDaysBefore ?? 2);
      });
      if (dueSoon.length > 0) {
        messages.push(`Upcoming bill: ${dueSoon[0].title} due ${dueSoon[0].nextDueDate}`);
      }
    }

    if (data.settings.dailyReminderEnabled) {
      const now = new Date();
      const [rh, rm] = (data.settings.dailyReminderTime || '20:00').split(':').map(Number);
      const minsNow = now.getHours() * 60 + now.getMinutes();
      const minsDue = (rh || 20) * 60 + (rm || 0);
      const loggedToday = data.transactions.some((tx) => tx.date === today);
      if (!loggedToday && minsNow >= minsDue) {
        messages.push('Take 5 seconds to log today’s spending in Tally.');
      }
    }

    if (messages.length > 0) {
      try {
        new Notification('Tally Reminder', {
          body: messages.join(' · '),
          icon: './pwa-192x192-v2.png',
        });
      } catch {}
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, lastReminderDate: today },
      }));
    }
  }, [data, commit]);

  const openQuickAdd = (type: TransactionType) => {
    setEditingTx(null);
    setQuickAddType(type);
    setQuickAddOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setQuickAddType(tx.type);
    setQuickAddOpen(true);
  };

  const handleSaveTransaction = (
    payload: Omit<Transaction, 'id' | 'createdAt'>,
    editingId?: string
  ) => {
    commit((prev) => {
      const tx: Transaction = editingId
        ? {
            ...payload,
            id: editingId,
            createdAt: prev.transactions.find((item) => item.id === editingId)?.createdAt ?? Date.now(),
          }
        : {
            ...payload,
            id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: Date.now(),
          };

      const transactions = editingId
        ? prev.transactions.map((item) => (item.id === editingId ? tx : item))
        : [tx, ...prev.transactions];

      // Remember recent categories & amounts for 3-tap logging
      let recentExpenseCategories = prev.settings.recentExpenseCategories;
      let recentIncomeCategories = prev.settings.recentIncomeCategories;
      if (tx.type === 'expense' && tx.categoryId) {
        recentExpenseCategories = [
          tx.categoryId,
          ...recentExpenseCategories.filter((id) => id !== tx.categoryId),
        ].slice(0, 6);
      } else if (tx.type === 'income' && tx.categoryId) {
        recentIncomeCategories = [
          tx.categoryId,
          ...recentIncomeCategories.filter((id) => id !== tx.categoryId),
        ].slice(0, 6);
      }

      const recentAmounts =
        tx.type !== 'transfer'
          ? [tx.amount, ...prev.settings.recentAmounts.filter((a) => a !== tx.amount)].slice(0, 6)
          : prev.settings.recentAmounts;

      // Smart rule learning from user's choices
      let smartRules = prev.smartRules;
      if (tx.type !== 'transfer' && tx.categoryId && tx.note.trim().length >= 3) {
        smartRules = learnSmartRule(smartRules, tx.note, tx.categoryId, tx.type);
      }

      return {
        ...prev,
        transactions,
        smartRules,
        settings: {
          ...prev.settings,
          recentExpenseCategories,
          recentIncomeCategories,
          recentAmounts,
        },
      };
    });

    if (editingId) {
      showNotice('Transaction updated.');
      return;
    }

    if (data) {
      const s = data.settings;
      const displayName = getProfileDisplayName(s);
      const isFirstEntry = data.transactions.length === 0;
      const cur = payload.currency || s.displayCurrency || s.defaultCurrency;
      const formattedAmt = formatMoney(payload.amount, cur);
      const accName = data.accounts.find((a) => a.id === payload.accountId)?.name;
      const catName = payload.categoryId
        ? data.categories.find((c) => c.id === payload.categoryId)?.name
        : undefined;

      if (isFirstEntry) {
        showFriendly(
          buildPersonalMessage('first_entry', s.language, s.messageTone, s.personalMessagesEnabled, {
            name: displayName,
            goal: s.profileGoal,
          }),
          'Saved in a snap.'
        );
        return;
      }

      if (payload.type === 'income') {
        showFriendly(
          buildPersonalMessage('income', s.language, s.messageTone, s.personalMessagesEnabled, {
            name: displayName,
            amount: formattedAmt,
            account: accName,
          }),
          'Income saved.'
        );
        return;
      }

      if (payload.type === 'transfer') {
        showFriendly(
          buildPersonalMessage('transfer', s.language, s.messageTone, s.personalMessagesEnabled, {
            name: displayName,
            amount: formattedAmt,
            account: accName,
          }),
          'Transfer saved.'
        );
        return;
      }

      // Expense: check category budget status or streak milestone
      const nextTxs: Transaction[] = [
        { ...payload, id: 'tmp_preview', createdAt: Date.now() },
        ...data.transactions,
      ];
      const mk = payload.date.slice(0, 7) || currentMonthKey();
      const bStatuses = computeBudgetStatuses(
        mk,
        data.budgets,
        nextTxs,
        data.accounts,
        s.displayCurrency || s.defaultCurrency,
        s.usdRates,
        s.manualRateOverrides
      );
      const catBudget = payload.categoryId
        ? bStatuses.find((st) => st.budget.categoryId === payload.categoryId)
        : undefined;

      if (catBudget && catBudget.state === 'over') {
        showFriendly(
          buildPersonalMessage('over_budget', s.language, s.messageTone, s.personalMessagesEnabled, {
            name: displayName,
            category: catName,
            percent: catBudget.percent,
          }),
          'Expense saved.'
        );
        return;
      }
      if (catBudget && catBudget.state === 'warning') {
        showFriendly(
          buildPersonalMessage('near_budget', s.language, s.messageTone, s.personalMessagesEnabled, {
            name: displayName,
            category: catName,
            amount: formatMoney(Math.max(0, catBudget.remaining), s.displayCurrency || s.defaultCurrency),
            percent: catBudget.percent,
          }),
          'Expense saved.'
        );
        return;
      }

      const nextStreak = computeLoggingStreak(nextTxs, todayISO());
      if ([3, 5, 7, 14, 21, 30, 60, 100].includes(nextStreak)) {
        const prevStreak = computeLoggingStreak(data.transactions, todayISO());
        if (nextStreak > prevStreak) {
          showFriendly(
            buildPersonalMessage('streak', s.language, s.messageTone, s.personalMessagesEnabled, {
              name: displayName,
              streakDays: nextStreak,
            }),
            'Saved in a snap.'
          );
          return;
        }
      }

      showFriendly(
        buildPersonalMessage('expense', s.language, s.messageTone, s.personalMessagesEnabled, {
          name: displayName,
          amount: formattedAmt,
          category: catName,
          percent: catBudget?.percent ?? 0,
        }),
        'Saved in a snap.'
      );
    } else {
      showNotice('Saved in a snap.');
    }
  };

  const handleDeleteTransactions = (ids: string[]) => {
    if (!data || ids.length === 0) return;
    const idSet = new Set(ids);
    const removed = data.transactions.filter((item) => idSet.has(item.id));
    if (removed.length === 0) return;
    commit(
      (prev) => ({
        ...prev,
        transactions: prev.transactions.filter((item) => !idSet.has(item.id)),
      }),
      `Before deleting ${removed.length} transaction(s)`
    );
    showUndo(
      removed.length === 1 ? 'Transaction deleted.' : `${removed.length} transactions deleted.`,
      removed
    );
  };

  const handleUndo = () => {
    if (!undo) return;
    const restore = undo.transactions;
    commit((prev) => {
      const existing = new Set(prev.transactions.map((item) => item.id));
      const toAdd = restore.filter((item) => !existing.has(item.id));
      return {
        ...prev,
        transactions: [...toAdd, ...prev.transactions],
      };
    });
    setUndo(null);
    showNotice('Restored.');
  };

  const handleChangeDisplayCurrency = (code: CurrencyCode) => {
    commit((prev) => {
      const enabled = prev.settings.enabledCurrencies.includes(code)
        ? prev.settings.enabledCurrencies
        : [...prev.settings.enabledCurrencies, code];
      return {
        ...prev,
        settings: {
          ...prev.settings,
          displayCurrency: code,
          enabledCurrencies: enabled,
          exchangeRates: syncLegacyRates(code, prev.settings.usdRates),
        },
      };
    });
    showNotice(`Viewing amounts in ${code}.`);
  };

  const handleOnboardingComplete = (config: {
    language: AppLanguage;
    countryCode: string;
    currency: CurrencyCode;
    accounts: OnboardingAccount[];
    selectedCategoryIds: string[];
    loadSample: boolean;
    profileName?: string;
    profileGoal?: ProfileGoal;
  }) => {
    if (config.loadSample) {
      const sample = createSampleAppData(
        config.currency,
        new Date(),
        config.language,
        config.countryCode
      );
      if (config.profileName?.trim()) sample.settings.profileName = config.profileName.trim();
      if (config.profileGoal) sample.settings.profileGoal = config.profileGoal;
      saveAppData(sample).then(() => createAutoBackup(sample, 'Sample data created'));
      setData(sample);
      showNotice('Welcome! Explore Tally with sample data.');
      return;
    }

    const iconMap: Record<AccountType, string> = {
      bank: 'building-2',
      cash: 'banknote',
      wallet: 'wallet',
      card: 'credit-card',
      savings: 'piggy-bank',
      investment: 'trending-up',
      crypto: 'coins',
    };

    const chosenCats = DEFAULT_CATEGORIES.filter((c) => config.selectedCategoryIds.includes(c.id));
    const empty = createEmptyAppData(config.currency, config.language, config.countryCode);
    const usdRates = buildDefaultUsdRates();
    const next: AppData = {
      ...empty,
      accounts: config.accounts.map((acc, i) => ({
        id: i === 0 ? 'acc_primary' : `acc_${Date.now()}_${i}`,
        name: acc.name,
        bankId: acc.bankId,
        bankLabel: acc.bankLabel,
        countryCode: config.countryCode,
        type: acc.type,
        currency: config.currency,
        initialBalance: acc.startingBalance,
        color: acc.bankColor || '#4F46E5',
        icon: iconMap[acc.type],
        archived: false,
        order: i,
        createdAt: Date.now(),
      })),
      categories: chosenCats.length >= 2 ? chosenCats : DEFAULT_CATEGORIES,
      settings: {
        ...empty.settings,
        defaultCurrency: config.currency,
        displayCurrency: config.currency,
        countryCode: config.countryCode,
        language: config.language,
        usdRates,
        exchangeRates: buildDefaultExchangeRates(config.currency, usdRates),
        hasCompletedOnboarding: true,
        isSampleData: false,
        profileName: config.profileName?.trim() ?? '',
        profileGoal: config.profileGoal ?? '',
      },
    };
    saveAppData(next).then(() => createAutoBackup(next, 'Initial setup'));
    setData(next);
    showNotice('You are all set.');
  };

  const handleClearSampleData = () => {
    commit(
      (prev) => ({
        ...prev,
        transactions: [],
        budgets: [],
        recurring: [],
        goals: [],
        debts: [],
        accounts: prev.accounts.slice(0, 1).map((a) => ({ ...a, initialBalance: 0 })),
        settings: { ...prev.settings, isSampleData: false },
      }),
      'Before clearing sample data'
    );
    showNotice('Sample data cleared. Ready for your real numbers.');
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <img src="./icon-v2.svg" alt="Tally" className="w-10 h-10 rounded-xl" />
          <p className="text-xs font-medium text-[var(--color-text-secondary)]">Loading your ledger…</p>
        </div>
      </div>
    );
  }

  if (!data.settings.hasCompletedOnboarding) {
    if (showWelcome) {
      return (
        <WelcomeGate
          onEnter={enterApp}
          onGoogle={() => void connectGoogle()}
          googleBusy={syncStatus === 'syncing'}
          googleMessage={syncStatus === 'error' ? syncMsg : undefined}
        />
      );
    }
    return <OnboardingView onComplete={handleOnboardingComplete} />;
  }

  // Mandatory PIN: anyone without one (new or existing users) must create it before using the app.
  if (!data.settings.pinHash || !data.settings.pinSalt) {
    return (
      <LockScreen
        mode="setup"
        profileName={data.settings.profileName}
        onUnlock={() => setLocked(false)}
        onPinCreated={(hash, salt) => {
          commit((prev) => ({
            ...prev,
            settings: { ...prev.settings, lockEnabled: true, pinHash: hash, pinSalt: salt },
          }));
          setLocked(false);
          window.scrollTo(0, 0);
          showNotice('PIN created. You will log in with it every time you open Tally.');
        }}
      />
    );
  }

  if (locked) {
    return (
      <LockScreen
        mode="unlock"
        pinHash={data.settings.pinHash}
        pinSalt={data.settings.pinSalt}
        biometricEnabled={Boolean(data.settings.biometricCredentialId)}
        profileName={data.settings.profileName}
        onUnlock={() => {
          setLocked(false);
          window.scrollTo(0, 0);
          if (syncRef.current.connected) void syncNow(true);
        }}
        onResetPinWithGoogle={
          sync.connected
            ? async () => {
                try {
                  localStorage.removeItem('tally-sync-token');
                } catch {}
                const token = await getToken(true);
                if (!token) throw new Error('Google sign-in failed.');
                const user = await getGoogleUser(token);
                if (sync.email && user.email && user.email.toLowerCase() !== sync.email.toLowerCase()) {
                  throw new Error(`Please sign in with ${sync.email}.`);
                }
                commit((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, pinHash: undefined, pinSalt: undefined },
                }));
                setLocked(false);
              }
            : undefined
        }
        onResetApp={async () => {
          clearSync();
          await wipeAllData();
          window.location.reload();
        }}
      />
    );
  }

  const lang = data.settings.language;
  const navItems: { id: NavTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: t(lang, 'home'), icon: Home },
    { id: 'transactions', label: t(lang, 'activity'), icon: List },
    { id: 'budgets', label: t(lang, 'budgets'), icon: PieChart },
    { id: 'reports', label: t(lang, 'reports'), icon: BarChart3 },
    { id: 'more', label: t(lang, 'more'), icon: MoreHorizontal },
  ];

  const isDarkActive = document.documentElement.classList.contains('dark');
  const toggleQuickTheme = () => {
    commit((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: isDarkActive ? 'light' : 'dark',
      },
    }));
  };

  const displayName = getProfileDisplayName(data.settings);

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-text)] flex">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex md:flex-col md:w-60 md:shrink-0 md:sticky md:top-0 md:h-screen border-e border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-5 no-print">
        <div className="flex items-center justify-between px-2 mb-5">
          <div className="flex items-center gap-2.5">
            <img src="./icon-v2.svg" alt="Tally logo" className="w-8 h-8 rounded-lg" />
            <span className="font-display font-bold text-lg tracking-tight text-[var(--color-text)]">
              {t(lang, 'appName')}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleQuickTheme}
            aria-label="Toggle light or dark mode"
            className="min-w-[36px] min-h-[36px] rounded-lg inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-slate-100 dark:hover:bg-[var(--color-surface-elevated)]"
          >
            {isDarkActive ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <button
          type="button"
          onClick={() => openQuickAdd('expense')}
          className="w-full min-h-[44px] mb-4 rounded-xl tally-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          {t(lang, 'quickAdd')}
        </button>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'more') setMoreSection('menu');
                }}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                  active
                    ? 'tally-nav-active font-semibold'
                    : 'text-[var(--color-text-secondary)] hover:bg-slate-100 dark:hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.25 : 1.9} />
                {item.id === 'transactions' ? t(lang, 'transactions') : item.label}
              </button>
            );
          })}
        </nav>

        <div className="pt-3.5 border-t border-[var(--color-border)] space-y-2.5">
          {/* Local Profile shortcut */}
          <button
            type="button"
            onClick={() => {
              setMoreSection('profile');
              setActiveTab('more');
            }}
            data-testid="sidebar-profile-btn"
            className="w-full px-2 py-2 rounded-xl flex items-center gap-2.5 text-start hover:bg-slate-100 dark:hover:bg-[var(--color-surface-elevated)] transition-colors"
          >
            <ProfileAvatar
              name={data.settings.profileName}
              nickname={data.settings.profileNickname}
              photoDataUrl={data.settings.profilePhotoDataUrl}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--color-text)] truncate">
                {displayName || (lang === 'ur' ? 'مقامی پروفائل' : 'Local profile')}
              </div>
              <div className="text-[11px] text-[var(--color-text-secondary)] truncate">
                {lang === 'ur' ? 'اختیاری · صرف اس ڈیوائس پر' : 'Optional · on this device'}
              </div>
            </div>
          </button>

          <PWAInstallButton />
          <p className="px-2 text-[11px] text-[var(--color-text-secondary)] leading-snug">
            {t(lang, 'offlineNote')}
          </p>
          <DevelopedBy className="px-2" />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact mobile-only header */}
        <header className="md:hidden px-4 pt-4 pb-1 flex items-center justify-between no-print">
          <div className="flex items-center gap-2">
            <img src="./icon-v2.svg" alt="Tally logo" className="w-7 h-7 rounded-lg" />
            <span className="font-display font-bold text-lg tracking-tight text-[var(--color-text)]">
              {t(lang, 'appName')}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={toggleQuickTheme}
            aria-label="Toggle light or dark mode"
            className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-elevated)] transition-colors tally-press"
          >
            {isDarkActive ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 md:py-8 pb-28 md:pb-10 overflow-x-hidden">
          {activeTab === 'home' && (
            <HomeView
              data={data}
              belowGreeting={
                <div className="space-y-3">
                  <SyncCard
                    sync={sync}
                    status={syncStatus}
                    message={syncMsg}
                    onConnect={() => void connectGoogle()}
                    onSyncNow={() => void syncNow(true)}
                    onDisconnect={disconnectGoogle}
                  />
                  <HomeToolsRow onCalculator={() => setCalcOpen(true)} onConverter={() => setFxOpen(true)} />
                </div>
              }
              onQuickAdd={openQuickAdd}
              onEditTransaction={openEditTx}
              onChangeDisplayCurrency={handleChangeDisplayCurrency}
              onNavigateTransactions={() => setActiveTab('transactions')}
              onNavigateBudgets={() => setActiveTab('budgets')}
              onNavigateAccounts={() => {
                setMoreSection('accounts');
                setActiveTab('more');
              }}
              onNavigateRecurring={() => {
                setMoreSection('recurring');
                setActiveTab('more');
              }}
              onNavigateCurrencies={() => {
                setMoreSection('currencies');
                setActiveTab('more');
              }}
              onNavigateBackup={() => {
                setMoreSection('backup');
                setActiveTab('more');
              }}
              onNavigateProfile={() => {
                setMoreSection('profile');
                setActiveTab('more');
              }}
              onClearSampleData={handleClearSampleData}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              data={data}
              onQuickAdd={openQuickAdd}
              onEditTransaction={openEditTx}
              onBulkDelete={handleDeleteTransactions}
              onBulkRecategorize={(ids, categoryId) => {
                const idSet = new Set(ids);
                commit((prev) => ({
                  ...prev,
                  transactions: prev.transactions.map((item) =>
                    idSet.has(item.id) && item.type !== 'transfer'
                      ? { ...item, categoryId, splits: undefined }
                      : item
                  ),
                }));
                showNotice(`Updated ${ids.length} transactions.`);
              }}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              data={data}
              onSaveBudget={(budget: Budget) => {
                commit((prev) => {
                  const exists = prev.budgets.some(
                    (b) => b.id === budget.id || b.categoryId === budget.categoryId
                  );
                  return {
                    ...prev,
                    budgets: exists
                      ? prev.budgets.map((b) =>
                          b.id === budget.id || b.categoryId === budget.categoryId ? budget : b
                        )
                      : [...prev.budgets, budget],
                  };
                });
                const s = data.settings;
                showFriendly(
                  buildPersonalMessage('budget_saved', s.language, s.messageTone, s.personalMessagesEnabled, {
                    name: getProfileDisplayName(s),
                  }),
                  'Budget saved.'
                );
              }}
              onDeleteBudget={(id) => {
                commit((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== id) }));
                showNotice('Budget removed.');
              }}
              onSaveGoal={(goal: SavingsGoal) => {
                commit((prev) => ({
                  ...prev,
                  goals: prev.goals.some((g) => g.id === goal.id)
                    ? prev.goals.map((g) => (g.id === goal.id ? goal : g))
                    : [...prev.goals, goal],
                }));
                const s = data.settings;
                const pct = goal.targetAmount > 0 ? Math.round((goal.currentAmount / goal.targetAmount) * 100) : 0;
                showFriendly(
                  buildPersonalMessage(
                    pct >= 50 ? 'goal_milestone' : 'goal_saved',
                    s.language,
                    s.messageTone,
                    s.personalMessagesEnabled,
                    { name: getProfileDisplayName(s), goalName: goal.name, percent: pct }
                  ),
                  'Savings goal saved.'
                );
              }}
              onDeleteGoal={(id) => {
                commit((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
                showNotice('Goal deleted.');
              }}
              onContributeGoal={(goalId, amount) => {
                const existing = data.goals.find((g) => g.id === goalId);
                commit((prev) => ({
                  ...prev,
                  goals: prev.goals.map((g) =>
                    g.id === goalId ? { ...g, currentAmount: g.currentAmount + amount } : g
                  ),
                }));
                if (existing && existing.targetAmount > 0) {
                  const prevPct = Math.round((existing.currentAmount / existing.targetAmount) * 100);
                  const nextPct = Math.min(
                    100,
                    Math.round(((existing.currentAmount + amount) / existing.targetAmount) * 100)
                  );
                  const milestone = [25, 50, 75, 100].find((m) => prevPct < m && nextPct >= m);
                  const s = data.settings;
                  showFriendly(
                    buildPersonalMessage(
                      milestone ? 'goal_milestone' : 'goal_saved',
                      s.language,
                      s.messageTone,
                      s.personalMessagesEnabled,
                      { name: getProfileDisplayName(s), goalName: existing.name, percent: milestone ?? nextPct }
                    ),
                    'Added to savings goal.'
                  );
                } else {
                  showNotice('Added to savings goal.');
                }
              }}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              data={data}
              onChangeDisplayCurrency={handleChangeDisplayCurrency}
              onNotify={showNotice}
            />
          )}

          {activeTab === 'more' && (
            <MoreView
              data={data}
              initialSection={moreSection}
              onSaveAccount={(acc: Account) => {
                commit((prev) => ({
                  ...prev,
                  accounts: prev.accounts.some((a) => a.id === acc.id)
                    ? prev.accounts.map((a) => (a.id === acc.id ? acc : a))
                    : [...prev.accounts, acc],
                  settings: {
                    ...prev.settings,
                    enabledCurrencies: prev.settings.enabledCurrencies.includes(acc.currency)
                      ? prev.settings.enabledCurrencies
                      : [...prev.settings.enabledCurrencies, acc.currency],
                  },
                }));
                showNotice('Account saved.');
              }}
              onDeleteAccount={(id) => {
                commit((prev) => ({
                  ...prev,
                  accounts: prev.accounts.filter((a) => a.id !== id),
                  transactions: prev.transactions.filter(
                    (item) => item.accountId !== id && item.toAccountId !== id
                  ),
                }));
                showNotice('Account deleted.');
              }}
              onMoveAccount={(id, dir) => {
                commit((prev) => {
                  const sorted = prev.accounts.slice().sort((a, b) => a.order - b.order);
                  const idx = sorted.findIndex((a) => a.id === id);
                  const swapIdx = idx + dir;
                  if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return prev;
                  [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
                  const orderMap = new Map(sorted.map((a, i) => [a.id, i]));
                  return {
                    ...prev,
                    accounts: prev.accounts.map((a) => ({
                      ...a,
                      order: orderMap.get(a.id) ?? a.order,
                    })),
                  };
                });
              }}
              onToggleArchiveAccount={(id) => {
                commit((prev) => ({
                  ...prev,
                  accounts: prev.accounts.map((a) =>
                    a.id === id ? { ...a, archived: !a.archived } : a
                  ),
                }));
                showNotice('Account archive status updated.');
              }}
              onChangeCountry={(countryCode) => {
                commit((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, countryCode },
                }));
                showNotice(`Country set to ${countryCode}.`);
              }}
              onToggleCurrency={(code) => {
                commit((prev) => {
                  const cur = prev.settings.enabledCurrencies;
                  const exists = cur.includes(code);
                  if (exists && (code === prev.settings.displayCurrency || cur.length <= 1)) {
                    return prev;
                  }
                  const next = exists ? cur.filter((c) => c !== code) : [...cur, code];
                  return {
                    ...prev,
                    settings: { ...prev.settings, enabledCurrencies: next },
                  };
                });
              }}
              onChangeDisplayCurrency={handleChangeDisplayCurrency}
              onRefreshLiveRates={() => refreshLiveRates(false)}
              onSetManualOverride={(from, to, rate) => {
                commit((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    manualRateOverrides: {
                      ...prev.settings.manualRateOverrides,
                      [`${from}_${to}`]: rate,
                    },
                  },
                }));
                showNotice(`Override saved: 1 ${from} = ${rate} ${to}`);
              }}
              onRemoveManualOverride={(pairKey) => {
                commit((prev) => {
                  const next = { ...prev.settings.manualRateOverrides };
                  delete next[pairKey];
                  return {
                    ...prev,
                    settings: { ...prev.settings, manualRateOverrides: next },
                  };
                });
              }}
              onSaveDebt={(debt: DebtRecord) => {
                commit((prev) => ({
                  ...prev,
                  debts: prev.debts.some((d) => d.id === debt.id)
                    ? prev.debts.map((d) => (d.id === debt.id ? debt : d))
                    : [debt, ...prev.debts],
                }));
                showNotice('Debt record saved.');
              }}
              onDeleteDebt={(id) => {
                commit((prev) => ({ ...prev, debts: prev.debts.filter((d) => d.id !== id) }));
                showNotice('Debt record deleted.');
              }}
              onSaveCategory={(cat: Category) => {
                commit((prev) => ({
                  ...prev,
                  categories: prev.categories.some((c) => c.id === cat.id)
                    ? prev.categories.map((c) => (c.id === cat.id ? cat : c))
                    : [...prev.categories, cat],
                }));
                showNotice('Category saved.');
              }}
              onDeleteCategory={(id) => {
                commit((prev) => ({
                  ...prev,
                  categories: prev.categories.filter((c) => c.id !== id),
                  budgets: prev.budgets.filter((b) => b.categoryId !== id),
                }));
                showNotice('Category deleted.');
              }}
              onMoveCategory={(id, dir) => {
                commit((prev) => {
                  const target = prev.categories.find((c) => c.id === id);
                  if (!target) return prev;
                  const sameKind = prev.categories
                    .filter((c) => c.kind === target.kind)
                    .sort((a, b) => a.order - b.order);
                  const idx = sameKind.findIndex((c) => c.id === id);
                  const swapIdx = idx + dir;
                  if (swapIdx < 0 || swapIdx >= sameKind.length) return prev;
                  const nextKind = [...sameKind];
                  [nextKind[idx], nextKind[swapIdx]] = [nextKind[swapIdx], nextKind[idx]];
                  const orderMap = new Map(nextKind.map((c, i) => [c.id, i]));
                  return {
                    ...prev,
                    categories: prev.categories.map((c) =>
                      orderMap.has(c.id) ? { ...c, order: orderMap.get(c.id)! } : c
                    ),
                  };
                });
              }}
              onSaveRecurring={(rule: RecurringRule) => {
                commit((prev) => ({
                  ...prev,
                  recurring: prev.recurring.some((r) => r.id === rule.id)
                    ? prev.recurring.map((r) => (r.id === rule.id ? rule : r))
                    : [...prev.recurring, rule],
                }));
                showNotice('Recurring rule saved.');
              }}
              onDeleteRecurring={(id) => {
                commit((prev) => ({
                  ...prev,
                  recurring: prev.recurring.filter((r) => r.id !== id),
                }));
                showNotice('Recurring rule deleted.');
              }}
              onPostRecurringNow={(rule) => {
                commit((prev) => {
                  const cur = rule.currency ?? prev.settings.displayCurrency;
                  return {
                    ...prev,
                    transactions: [
                      {
                        id: `tx_rec_${Date.now()}`,
                        type: rule.type,
                        amount: rule.amount,
                        currency: cur,
                        exchangeRateToUsd: prev.settings.usdRates[cur] ?? 1,
                        accountId: rule.accountId,
                        categoryId: rule.categoryId,
                        date: todayISO(),
                        time: '09:00',
                        note: rule.title,
                        tags: rule.isSubscription ? ['subscription', 'recurring'] : ['recurring'],
                        recurringId: rule.id,
                        createdAt: Date.now(),
                      },
                      ...prev.transactions,
                    ],
                    recurring: prev.recurring.map((r) =>
                      r.id === rule.id
                        ? { ...r, nextDueDate: advanceDateByFrequency(r.nextDueDate, r.frequency) }
                        : r
                    ),
                  };
                });
                showNotice(`Posted “${rule.title}” today.`);
              }}
              onAddSmartRule={(rule: SmartRule) => {
                commit((prev) => ({
                  ...prev,
                  smartRules: [
                    rule,
                    ...prev.smartRules.filter(
                      (r) => !(r.keyword === rule.keyword && r.type === rule.type)
                    ),
                  ],
                }));
                showNotice('Smart rule added.');
              }}
              onDeleteSmartRule={(id) => {
                commit((prev) => ({
                  ...prev,
                  smartRules: prev.smartRules.filter((r) => r.id !== id),
                }));
              }}
              onReplaceAllData={(next) => {
                const migrated = migrateAppData(next);
                saveAppData(migrated);
                setData(migrated);
              }}
              onImportMappedTransactions={(txs) => {
                if (txs.length === 0) return;
                commit(
                  (prev) => ({ ...prev, transactions: [...txs, ...prev.transactions] }),
                  'Before statement import'
                );
              }}
              onUpdateSettings={(patch) => {
                commit((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, ...patch },
                }));
              }}
              onWipeAll={async () => {
                await wipeAllData();
                setData(createEmptyAppData('USD', 'en', 'PK'));
                setActiveTab('home');
                setMoreSection('menu');
                showNotice('All local data erased.');
              }}
              onNotify={showNotice}
            />
          )}
        </main>
      </div>

      {/* Mobile Floating "+" Quick Add Button */}
      <button
        type="button"
        onClick={() => openQuickAdd('expense')}
        aria-label="Quick add transaction"
        className="md:hidden fixed bottom-[76px] end-4 z-30 w-14 h-14 rounded-2xl tally-btn-primary shadow-lg flex items-center justify-center active:scale-95 transition-transform no-print"
      >
        <Plus className="w-7 h-7" strokeWidth={2.5} />
      </button>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--color-surface)]/95 backdrop-blur-md border-t border-[var(--color-border)] pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'more') setMoreSection('menu');
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active
                    ? 'text-[var(--color-primary-text)]'
                    : 'text-[var(--color-text-secondary)]'
                }`}
              >
                <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.4 : 1.85} />
                <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Quick Add Sheet */}
      <QuickAddSheet
        open={quickAddOpen}
        initialType={quickAddType}
        editingTransaction={editingTx}
        accounts={data.accounts}
        categories={data.categories}
        smartRules={data.smartRules}
        displayCurrency={data.settings.displayCurrency || data.settings.defaultCurrency}
        enabledCurrencies={data.settings.enabledCurrencies}
        usdRates={data.settings.usdRates}
        manualRateOverrides={data.settings.manualRateOverrides}
        recentExpenseCategories={data.settings.recentExpenseCategories}
        recentIncomeCategories={data.settings.recentIncomeCategories}
        recentAmounts={data.settings.recentAmounts}
        recentTransactions={data.transactions.slice(0, 300)}
        defaultCountry={data.settings.countryCode || 'PK'}
        onAddAccount={(acc) => {
          const id = `acc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const iconMap: Record<AccountType, string> = {
            bank: 'building-2',
            cash: 'banknote',
            wallet: 'wallet',
            card: 'credit-card',
            savings: 'piggy-bank',
            investment: 'trending-up',
            crypto: 'coins',
          };
          commit((prev) => ({
            ...prev,
            accounts: [
              ...prev.accounts,
              {
                id,
                name: acc.name,
                bankId: acc.bankId,
                bankLabel: acc.bankLabel,
                countryCode: acc.countryCode,
                type: acc.type,
                currency: acc.currency,
                initialBalance: acc.startingBalance,
                color: acc.color,
                icon: iconMap[acc.type] ?? 'wallet',
                archived: false,
                order: prev.accounts.length,
                createdAt: Date.now(),
              },
            ],
          }));
          showNotice(`${acc.name} added.`);
          return id;
        }}
        onClose={() => {
          setQuickAddOpen(false);
          setEditingTx(null);
        }}
        onSave={handleSaveTransaction}
        onDelete={(id) => handleDeleteTransactions([id])}
      />

      {calcOpen && <CalculatorSheet onClose={() => setCalcOpen(false)} />}
      {fxOpen && (
        <CurrencyConverterSheet
          usdRates={data.settings.usdRates}
          ratesUpdatedAt={data.settings.ratesUpdatedAt}
          defaultTo={data.settings.displayCurrency || data.settings.defaultCurrency}
          onClose={() => setFxOpen(false)}
          onRatesFetched={(result) =>
            commit((prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                usdRates: result.usdRates,
                exchangeRates: syncLegacyRates(
                  prev.settings.displayCurrency || prev.settings.defaultCurrency,
                  result.usdRates
                ),
                ratesUpdatedAt: result.updatedAt,
                ratesSource: result.source,
              },
            }))
          }
        />
      )}

      {syncChoice && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sync-choice-title"
          data-testid="sync-choice"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--color-surface-elevated)] border border-[var(--color-border)] p-6">
            <h2 id="sync-choice-title" className="text-lg font-semibold text-[var(--color-text)]">
              Tally data found in your Google Drive
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              Your Drive already has Tally data from another device
              {` (${syncChoice.remote.data.transactions.length} transactions, saved ${new Date(syncChoice.remote.savedAt).toLocaleString()})`}.
              Which one do you want to keep?
            </p>
            <div className="mt-5 space-y-2">
              <button
                type="button"
                className="w-full min-h-[46px] rounded-xl tally-btn-primary text-sm font-semibold"
                onClick={async () => {
                  const c = syncChoice;
                  setSyncChoice(null);
                  await applyRemote(c.remote, c.file);
                  showNotice('Now using your Google Drive data. Log in with the PIN from your other device next time.');
                }}
              >
                Use the Google Drive data
              </button>
              <button
                type="button"
                className="w-full min-h-[46px] rounded-xl border border-[var(--color-border)] text-sm font-semibold text-[var(--color-text)]"
                onClick={async () => {
                  const c = syncChoice;
                  setSyncChoice(null);
                  try {
                    setSyncStatus('syncing');
                    await pushLocal(c.token, c.file.id);
                    setSyncStatus('idle');
                    showNotice("This device's data is now saved to Google Drive.");
                  } catch (e) {
                    setSyncStatus('error');
                    setSyncMsg(e instanceof Error ? e.message : 'Sync failed.');
                  }
                }}
              >
                Keep this device&apos;s data (replace Drive copy)
              </button>
              <button
                type="button"
                className="w-full min-h-[40px] text-xs text-[var(--color-text-secondary)] underline"
                onClick={() => {
                  setSyncChoice(null);
                  disconnectGoogle();
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Undo, Friendly Personal Messages & Offline Feedback Toast */}
      <UndoToast
        undo={undo}
        notice={notice}
        friendly={friendlyToast}
        onUndo={handleUndo}
        onDismiss={() => setUndo(null)}
        onDismissFriendly={() => setFriendlyToast(null)}
      />
    </div>
  );
}
