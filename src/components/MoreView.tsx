import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronLeft,
  ChevronRight,
  DatabaseBackup,
  Download,
  Fingerprint,
  Globe2,
  HandCoins,
  Languages,
  Lock,
  MessageSquareHeart,
  Moon,
  Palette,
  Repeat,
  ShieldCheck,
  Sparkles,
  Sun,
  Tags,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import type {
  AccentColor,
  Account,
  AppData,
  AppLanguage,
  BackupPayload,
  Category,
  CurrencyCode,
  DebtRecord,
  MessageTone,
  RecurringRule,
  SmartRule,
  ThemeMode,
  Transaction,
} from '../types';
import {
  AccountsManager,
  CategoriesManager,
  CurrenciesManager,
  RecurringManager,
  SmartRulesManager,
} from './MoreSubViews';
import { CSVImportMapper } from './CSVImportMapper';
import { DebtsManager } from './DebtsManager';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileView } from './ProfileView';
import { PWAInstallButton } from './PWAInstallButton';
import { ACCENT_OPTIONS } from '../data/theme';
import { exportTransactionsToCSV, parseCSVRows } from '../utils/finance';
import { decryptJSON, encryptJSON, hashPin } from '../utils/crypto';
import { isBackupOverdue, isRatesStale } from '../utils/fx';
import { t } from '../utils/i18n';
import { EMPTY_PROFILE_PATCH, getProfileDisplayName, hasProfileData } from '../utils/profile';
import {
  type AutoBackupMeta,
  createAutoBackup,
  getAutoBackupById,
  listAutoBackups,
} from '../db/storage';

export type MoreSection =
  | 'menu'
  | 'profile'
  | 'accounts'
  | 'currencies'
  | 'debts'
  | 'categories'
  | 'recurring'
  | 'smart'
  | 'backup'
  | 'privacy';

interface MoreViewProps {
  data: AppData;
  initialSection?: MoreSection;
  onSaveAccount: (acc: Account) => void;
  onDeleteAccount: (id: string) => void;
  onMoveAccount: (id: string, dir: -1 | 1) => void;
  onToggleArchiveAccount: (id: string) => void;
  onChangeCountry: (code: string) => void;
  onToggleCurrency: (code: CurrencyCode) => void;
  onChangeDisplayCurrency: (code: CurrencyCode) => void;
  onRefreshLiveRates: () => Promise<void>;
  onSetManualOverride: (from: CurrencyCode, to: CurrencyCode, rate: number) => void;
  onRemoveManualOverride: (pairKey: string) => void;
  onSaveDebt: (debt: DebtRecord) => void;
  onDeleteDebt: (id: string) => void;
  onSaveCategory: (cat: Category) => void;
  onDeleteCategory: (id: string) => void;
  onMoveCategory: (id: string, dir: -1 | 1) => void;
  onSaveRecurring: (rule: RecurringRule) => void;
  onDeleteRecurring: (id: string) => void;
  onPostRecurringNow: (rule: RecurringRule) => void;
  onAddSmartRule: (rule: SmartRule) => void;
  onDeleteSmartRule: (id: string) => void;
  onReplaceAllData: (next: AppData) => void;
  onImportMappedTransactions: (txs: Transaction[]) => void;
  onUpdateSettings: (patch: Partial<AppData['settings']>) => void;
  onWipeAll: () => void;
  onNotify: (msg: string) => void;
}

/**
 * Lightweight client-side text extraction for uncompressed PDF statements.
 * Scanned/image PDFs or Flate-compressed streams cleanly return null so the UI
 * guides the user to export CSV from their bank app.
 */
async function tryExtractPdfRows(file: File): Promise<string[][] | null> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const text = new TextDecoder('latin1').decode(buf);
  const parenChunks: string[] = [];
  const regex = /\(([^()\\]{3,120})\)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    const clean = m[1].replace(/[^\x20-\x7E]/g, ' ').trim();
    if (clean) parenChunks.push(clean);
  }
  const dateRowRegex = /(\d{4}[-/]\d{1,2}[-/]\d{1,2})/;
  const rows: string[][] = [['Date', 'Description', 'Amount']];
  for (let i = 0; i < parenChunks.length; i++) {
    const dMatch = parenChunks[i].match(dateRowRegex);
    if (!dMatch) continue;
    const desc = parenChunks[i + 1] ?? 'Statement item';
    const amtCandidate = parenChunks.slice(i, i + 4).find((c) => /^-?\d[\d,]*\.\d{2}$/.test(c.replace(/\s/g, '')));
    if (amtCandidate) {
      rows.push([dMatch[1], desc, amtCandidate.replace(/,/g, '')]);
    }
  }
  return rows.length > 1 ? rows : null;
}

export function MoreView({
  data,
  initialSection = 'menu',
  onSaveAccount,
  onDeleteAccount,
  onMoveAccount,
  onToggleArchiveAccount,
  onChangeCountry,
  onToggleCurrency,
  onChangeDisplayCurrency,
  onRefreshLiveRates,
  onSetManualOverride,
  onRemoveManualOverride,
  onSaveDebt,
  onDeleteDebt,
  onSaveCategory,
  onDeleteCategory,
  onMoveCategory,
  onSaveRecurring,
  onDeleteRecurring,
  onPostRecurringNow,
  onAddSmartRule,
  onDeleteSmartRule,
  onReplaceAllData,
  onImportMappedTransactions,
  onUpdateSettings,
  onWipeAll,
  onNotify,
}: MoreViewProps) {
  const lang = data.settings.language;
  const [section, setSection] = useState<MoreSection>(initialSection);
  const [passphrase, setPassphrase] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [autoBackups, setAutoBackups] = useState<AutoBackupMeta[]>([]);
  const [newPin, setNewPin] = useState('');
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [csvMapperRows, setCsvMapperRows] = useState<string[][] | null>(null);
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const jsonFileRef = useRef<HTMLInputElement>(null);
  const csvFileRef = useRef<HTMLInputElement>(null);
  const pdfFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (section === 'backup') {
      listAutoBackups().then(setAutoBackups).catch(() => {});
    }
  }, [section]);

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = async (encrypted: boolean) => {
    const payload: BackupPayload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      data,
    };
    const plain = JSON.stringify(payload, null, 2);
    if (encrypted) {
      if (passphrase.trim().length < 4) {
        onNotify('Enter a passphrase (at least 4 characters) to encrypt.');
        return;
      }
      const enc = await encryptJSON(plain, passphrase.trim());
      downloadBlob(
        enc,
        `tally-backup-encrypted-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json'
      );
      onUpdateSettings({ lastManualBackupAt: Date.now() });
      onNotify('Encrypted backup downloaded.');
    } else {
      downloadBlob(
        plain,
        `tally-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json'
      );
      onUpdateSettings({ lastManualBackupAt: Date.now() });
      onNotify('JSON backup downloaded.');
    }
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      let decoded = raw;
      const probe = JSON.parse(raw) as { encrypted?: boolean };
      if (probe.encrypted) {
        if (!importPassphrase.trim()) {
          onNotify('Enter the backup passphrase below, then choose the encrypted file again.');
          e.target.value = '';
          return;
        }
        decoded = await decryptJSON(raw, importPassphrase.trim());
      }
      const parsed = JSON.parse(decoded) as BackupPayload;
      if (!parsed.data?.accounts || !parsed.data?.transactions) {
        throw new Error('Invalid backup structure');
      }
      onReplaceAllData(parsed.data);
      onNotify('Backup restored successfully (migrated cleanly).');
    } catch {
      onNotify('Could not restore backup. Check the file or passphrase.');
    }
    e.target.value = '';
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rows = parseCSVRows(text);
      if (rows.length < 2) {
        onNotify('CSV file appears empty or has no data rows.');
      } else {
        setCsvMapperRows(rows);
      }
    } catch {
      onNotify('Could not read CSV file.');
    }
    e.target.value = '';
  };

  const handleImportPDF = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await tryExtractPdfRows(file);
      if (rows) {
        setCsvMapperRows(rows);
        onNotify(`Extracted ${rows.length - 1} candidate statement rows — please review mapping.`);
      } else {
        onNotify(
          'This PDF appears scanned or compressed. Please export a CSV statement from your bank app for reliable import.'
        );
      }
    } catch {
      onNotify('Could not parse PDF statement. Try exporting CSV from your bank app.');
    }
    e.target.value = '';
  };

  const requestNotificationPermission = async () => {
    if (typeof Notification === 'undefined') {
      onNotify('Browser notifications are not supported on this device.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      onNotify('Notifications enabled for bill & daily spending reminders.');
    } else {
      onNotify('Notifications permission denied — reminders remain visible inside Tally.');
    }
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      onNotify('PIN must be exactly 4 digits.');
      return;
    }
    const { hash, salt } = await hashPin(newPin);
    onUpdateSettings({ lockEnabled: true, pinHash: hash, pinSalt: salt });
    setNewPin('');
    onNotify('4-digit PIN lock enabled.');
  };

  const handleEnableBiometric = async () => {
    try {
      if (!window.PublicKeyCredential) {
        onNotify('Biometrics / WebAuthn not available on this device.');
        return;
      }
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userId = crypto.getRandomValues(new Uint8Array(16));
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'Tally Personal Finance' },
          user: { id: userId, name: 'local-user', displayName: 'Tally Owner' },
          pubKeyCredParams: [
            { alg: -7, type: 'public-key' },
            { alg: -257, type: 'public-key' },
          ],
          authenticatorSelection: { userVerification: 'preferred' },
          timeout: 30000,
        },
      });
      if (cred) {
        onUpdateSettings({ biometricCredentialId: cred.id });
        onNotify('Biometric unlock configured.');
      }
    } catch {
      onNotify('Biometric setup was canceled or unsupported here.');
    }
  };

  if (section !== 'menu') {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSection('menu')}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white min-h-[36px]"
        >
          <ChevronLeft className="w-4 h-4 rtl:rotate-180" /> Back to {t(lang, 'more')}
        </button>

        {section === 'profile' && (
          <ProfileView
            data={data}
            onUpdateSettings={onUpdateSettings}
            onChangeDisplayCurrency={onChangeDisplayCurrency}
            onNotify={onNotify}
          />
        )}

        {section === 'accounts' && (
          <AccountsManager
            data={data}
            onSaveAccount={onSaveAccount}
            onDeleteAccount={onDeleteAccount}
            onMoveAccount={onMoveAccount}
            onToggleArchiveAccount={onToggleArchiveAccount}
            onChangeCountry={onChangeCountry}
          />
        )}

        {section === 'currencies' && (
          <CurrenciesManager
            data={data}
            onToggleCurrency={onToggleCurrency}
            onChangeDisplayCurrency={onChangeDisplayCurrency}
            onRefreshLiveRates={onRefreshLiveRates}
            onSetManualOverride={onSetManualOverride}
            onRemoveManualOverride={onRemoveManualOverride}
          />
        )}

        {section === 'debts' && (
          <DebtsManager
            data={data}
            onSaveDebt={onSaveDebt}
            onDeleteDebt={onDeleteDebt}
          />
        )}

        {section === 'categories' && (
          <CategoriesManager
            data={data}
            onSaveCategory={onSaveCategory}
            onDeleteCategory={onDeleteCategory}
            onMoveCategory={onMoveCategory}
          />
        )}

        {section === 'recurring' && (
          <RecurringManager
            data={data}
            onSaveRule={onSaveRecurring}
            onDeleteRule={onDeleteRecurring}
            onPostNow={onPostRecurringNow}
          />
        )}

        {section === 'smart' && (
          <SmartRulesManager
            data={data}
            onAddRule={onAddSmartRule}
            onDeleteRule={onDeleteSmartRule}
          />
        )}

        {section === 'backup' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Backup, Restore &amp; Import
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Last manual backup:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {data.settings.lastManualBackupAt
                    ? new Date(data.settings.lastManualBackupAt).toLocaleString()
                    : 'Not yet taken'}
                </strong>
              </p>
            </div>

            {isBackupOverdue(data.settings.lastManualBackupAt) && (
              <div className="px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t(lang, 'backupReminder')}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Export */}
              <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Export your data</h3>
                <button
                  type="button"
                  onClick={() => handleExportJSON(false)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-4 h-4" /> Export JSON backup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const csv = exportTransactionsToCSV(
                      data.transactions,
                      data.accounts,
                      data.categories
                    );
                    downloadBlob(
                      csv,
                      `tally-all-${new Date().toISOString().slice(0, 10)}.csv`,
                      'text/csv;charset=utf-8'
                    );
                    onNotify('CSV exported.');
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-4 h-4" /> Export all transactions (CSV)
                </button>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <label htmlFor="enc-pass" className="block text-[11px] font-medium text-slate-500">
                    Optional AES-GCM encrypted backup
                  </label>
                  <input
                    id="enc-pass"
                    type="password"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder="Passphrase (min 4 chars)"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleExportJSON(true)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-teal-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <Lock className="w-3.5 h-3.5" /> Export encrypted JSON
                  </button>
                </div>
              </div>

              {/* Import */}
              <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Restore or import bank statements
                </h3>
                <label htmlFor="dec-pass" className="block text-[11px] font-medium text-slate-500">
                  Passphrase (only if restoring an encrypted backup)
                </label>
                <input
                  id="dec-pass"
                  type="password"
                  value={importPassphrase}
                  onChange={(e) => setImportPassphrase(e.target.value)}
                  placeholder="Enter passphrase if encrypted"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs"
                />
                <input
                  ref={jsonFileRef}
                  type="file"
                  accept="application/json"
                  onChange={handleImportJSON}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => jsonFileRef.current?.click()}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Upload className="w-4 h-4" /> Restore JSON backup
                </button>
                <input
                  ref={csvFileRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleImportCSV}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => csvFileRef.current?.click()}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30 text-teal-800 dark:text-teal-300 text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4" /> Import CSV with column mapping
                </button>
                <input
                  ref={pdfFileRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleImportPDF}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => pdfFileRef.current?.click()}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Upload className="w-4 h-4" /> Import bank statement (PDF)
                </button>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Best results with CSV statements. Text-based PDFs are parsed locally; scanned/encrypted PDFs cannot be read offline.
                </p>
              </div>
            </div>

            {/* Automatic Local Snapshots */}
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Automatic local snapshots
                </h3>
                <button
                  type="button"
                  onClick={async () => {
                    await createAutoBackup(data, 'Manual snapshot');
                    setAutoBackups(await listAutoBackups());
                    onUpdateSettings({ lastManualBackupAt: Date.now() });
                    onNotify('Local snapshot saved.');
                  }}
                  className="min-h-[34px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium"
                >
                  Save snapshot now
                </button>
              </div>
              {autoBackups.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Snapshots are created automatically as you use Tally.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {autoBackups.map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-white">{b.reason}</div>
                        <div className="text-slate-500 tabular-nums">
                          {new Date(b.createdAt).toLocaleString()} · {b.transactionCount} tx · {b.accountCount} accounts
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const snap = await getAutoBackupById(b.id);
                          if (snap) {
                            onReplaceAllData(snap);
                            onNotify('Snapshot restored.');
                          }
                        }}
                        className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline min-h-[32px]"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'privacy' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Privacy, Reminders &amp; Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Language, theme, browser reminders, app lock, and full data ownership.
              </p>
            </div>

            {/* Privacy commitment */}
            <div className="rounded-2xl bg-teal-50/70 dark:bg-teal-500/10 border border-teal-200/70 dark:border-teal-500/20 p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div className="text-xs text-teal-950 dark:text-teal-100 leading-relaxed">
                <strong>Your data stays on this device.</strong> Tally has no cloud servers, no ads, no analytics trackers, and no forced accounts.
              </div>
            </div>

            {/* Language (English / Urdu RTL) */}
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Languages className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t(lang, 'language')}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Urdu switches the app layout to right-to-left (RTL).
                  </div>
                </div>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {([
                  { code: 'en' as AppLanguage, label: 'English' },
                  { code: 'ur' as AppLanguage, label: 'اردو (RTL)' },
                ]).map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    data-testid={`lang-${opt.code}`}
                    onClick={() => onUpdateSettings({ language: opt.code })}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold ${
                      lang === opt.code
                        ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Appearance */}
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">Theme</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Follows your system preference by default.
                </div>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(['system', 'light', 'dark'] as ThemeMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: mode })}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize inline-flex items-center gap-1.5 ${
                      data.settings.theme === mode
                        ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {mode === 'light' && <Sun className="w-3.5 h-3.5" />}
                    {mode === 'dark' && <Moon className="w-3.5 h-3.5" />}
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Color */}
            <div className="tally-card p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <Palette className="w-4 h-4 text-[var(--color-primary-text)]" />
                <div>
                  <div className="text-sm font-semibold text-[var(--color-text)]">
                    {t(lang, 'accentColor')}
                  </div>
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    {lang === 'ur'
                      ? 'بٹن اور ہائی لائٹس کا رنگ منتخب کریں۔'
                      : 'Choose the primary color for buttons and highlights.'}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {ACCENT_OPTIONS.map((opt) => {
                  const selected = (data.settings.accentColor || 'teal') === opt.id;
                  const darkActive = document.documentElement.classList.contains('dark');
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`accent-${opt.id}`}
                      onClick={() => onUpdateSettings({ accentColor: opt.id as AccentColor })}
                      className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                        selected
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/50 text-[var(--color-primary-text)]'
                          : 'border-[var(--color-border)] text-[var(--color-text)] hover:bg-slate-50 dark:hover:bg-[var(--color-surface-elevated)]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                        style={{ backgroundColor: darkActive ? opt.swatchDark : opt.swatchLight }}
                        aria-hidden="true"
                      />
                      {lang === 'ur' ? opt.labelUr : opt.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Personal Messages */}
            <div className="tally-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <MessageSquareHeart className="w-4 h-4 text-[var(--color-primary-text)]" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--color-text)]">
                      {t(lang, 'personalMessages')}
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      {lang === 'ur'
                        ? 'اندراج کے بعد مختصر، حوصلہ افزا پیغامات دکھائیں۔'
                        : 'Show short, encouraging popups after logging entries, budgets, or goals.'}
                    </div>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="toggle-personal-messages"
                    checked={data.settings.personalMessagesEnabled !== false}
                    onChange={(e) => onUpdateSettings({ personalMessagesEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[var(--color-primary)]"
                  />
                  {data.settings.personalMessagesEnabled !== false
                    ? lang === 'ur' ? 'فعال' : 'On'
                    : lang === 'ur' ? 'بند' : 'Off'}
                </label>
              </div>
              {data.settings.personalMessagesEnabled !== false && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[var(--color-text-secondary)] me-1">
                    {t(lang, 'messageTone')}:
                  </span>
                  <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[var(--color-surface-elevated)]">
                    {([
                      { id: 'friendly' as MessageTone, label: t(lang, 'toneFriendly') },
                      { id: 'motivating' as MessageTone, label: t(lang, 'toneMotivating') },
                      { id: 'minimal' as MessageTone, label: t(lang, 'toneMinimal') },
                    ]).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`tone-${opt.id}`}
                        onClick={() => onUpdateSettings({ messageTone: opt.id })}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                          (data.settings.messageTone || 'friendly') === opt.id
                            ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                            : 'text-[var(--color-text-secondary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Delete profile data shortcut */}
            <div className="tally-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[var(--color-text)]">
                  {t(lang, 'deleteProfile')}
                </div>
                <div className="text-xs text-[var(--color-text-secondary)]">
                  {lang === 'ur'
                    ? 'نام، عرفیت، تصویر اور ہدف ہٹائیں۔ مالی ڈیٹا محفوظ رہتا ہے۔'
                    : 'Remove name, nickname, photo, and goal without deleting your transactions.'}
                </div>
              </div>
              <button
                type="button"
                disabled={!hasProfileData(data.settings)}
                onClick={() => {
                  onUpdateSettings({ ...EMPTY_PROFILE_PATCH, settingsUpdatedAt: Date.now() });
                  onNotify(lang === 'ur' ? 'پروفائل ڈیٹا حذف ہو گیا۔' : 'Profile data removed.');
                }}
                className="min-h-[38px] px-3.5 rounded-xl border border-rose-200 dark:border-rose-500/30 text-[var(--color-expense)] text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {t(lang, 'deleteProfile')}
              </button>
            </div>

            {/* Reminders & Notifications */}
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Reminders &amp; Notifications
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={requestNotificationPermission}
                  className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {notifPerm === 'granted' ? 'Notifications allowed' : 'Enable browser alerts'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Permission status: <strong className="capitalize">{notifPerm}</strong>. Offline browser reminders trigger when Tally is opened or active.
              </p>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(data.settings.billRemindersEnabled)}
                  onChange={(e) => onUpdateSettings({ billRemindersEnabled: e.target.checked })}
                  className="w-4 h-4 accent-teal-700"
                />
                Remind me about upcoming bills &amp; recurring payments
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(data.settings.dailyReminderEnabled)}
                    onChange={(e) => onUpdateSettings({ dailyReminderEnabled: e.target.checked })}
                    className="w-4 h-4 accent-teal-700"
                  />
                  Optional daily “log your spending” reminder
                </label>
                {data.settings.dailyReminderEnabled && (
                  <input
                    type="time"
                    aria-label="Daily reminder time"
                    value={data.settings.dailyReminderTime || '20:00'}
                    onChange={(e) => onUpdateSettings({ dailyReminderTime: e.target.value })}
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-xs font-mono"
                  />
                )}
              </div>
            </div>

            {/* App Lock */}
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    App lock (PIN &amp; Biometrics)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {data.settings.lockEnabled ? 'Enabled — Tally locks when reopened.' : 'Disabled'}
                  </p>
                </div>
                {data.settings.lockEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ lockEnabled: false, pinHash: undefined, pinSalt: undefined });
                      onNotify('App lock disabled.');
                    }}
                    className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    Disable
                  </button>
                )}
              </div>

              <form onSubmit={handleSetPin} className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4-digit PIN"
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1117] text-sm font-mono tracking-widest"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                >
                  {data.settings.lockEnabled ? 'Change PIN' : 'Enable PIN'}
                </button>
              </form>

              <button
                type="button"
                onClick={handleEnableBiometric}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Fingerprint className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                {data.settings.biometricCredentialId
                  ? 'Re-configure biometric unlock'
                  : 'Set up biometric unlock (WebAuthn)'}
              </button>
            </div>

            {/* Install App */}
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">Install Tally</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Add to home screen for offline use &amp; quick Add shortcuts.
                </div>
              </div>
              <PWAInstallButton compact />
            </div>

            {/* Delete All Data */}
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-rose-200 dark:border-rose-500/30 p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
                  Delete all my data
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Permanently erases all accounts, transactions, budgets, goals, debts, and local snapshots from this device.
                </p>
              </div>
              {!confirmWipe ? (
                <button
                  type="button"
                  onClick={() => setConfirmWipe(true)}
                  className="min-h-[42px] px-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-2 hover:bg-rose-100 dark:hover:bg-rose-500/20"
                >
                  <Trash2 className="w-4 h-4" /> Delete all my data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onWipeAll();
                      setConfirmWipe(false);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-rose-700 text-white text-xs font-semibold"
                  >
                    Yes, erase everything
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmWipe(false)}
                    className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {csvMapperRows && (
          <CSVImportMapper
            rows={csvMapperRows}
            accounts={data.accounts}
            categories={data.categories}
            usdRates={data.settings.usdRates}
            onImport={(txs) => {
              onImportMappedTransactions(txs);
              onNotify(`Imported ${txs.length} transactions.`);
            }}
            onClose={() => setCsvMapperRows(null)}
          />
        )}
      </div>
    );
  }

  const menuItems: {
    id: MoreSection;
    title: string;
    subtitle: string;
    icon: typeof Wallet;
  }[] =
    lang === 'ur'
      ? [
          {
            id: 'accounts',
            title: 'اکاؤنٹس اور بینکس',
            subtitle: `${data.accounts.length} اکاؤنٹس · ملک: ${data.settings.countryCode || 'PK'}`,
            icon: Wallet,
          },
          {
            id: 'currencies',
            title: 'کرنسیاں اور شرحِ تبادلہ',
            subtitle: `${(data.settings.enabledCurrencies ?? []).length} فعال · ڈسپلے: ${data.settings.displayCurrency || data.settings.defaultCurrency}${isRatesStale(data.settings.ratesUpdatedAt) ? ' · اپ ڈیٹ درکار' : ''}`,
            icon: Globe2,
          },
          {
            id: 'debts',
            title: t(lang, 'debts'),
            subtitle: `${data.debts.filter((d) => !d.settled).length} جاری ریکارڈز · جزوی ادائیگی`,
            icon: HandCoins,
          },
          {
            id: 'categories',
            title: 'زمرے اور ذیلی زمرے',
            subtitle: `${data.categories.length} قابلِ ترمیم زمرے`,
            icon: Tags,
          },
          {
            id: 'recurring',
            title: 'بار بار ادائیگیاں اور سبسکرپشنز',
            subtitle: `${data.recurring.length} شیڈول کردہ بلز اور قواعد`,
            icon: Repeat,
          },
          {
            id: 'smart',
            title: 'اسمارٹ آٹو کیٹگری',
            subtitle: `${data.smartRules.length} شفاف مرچنٹ قواعد`,
            icon: Sparkles,
          },
          {
            id: 'backup',
            title: 'بیک اپ، بحالی اور امپورٹ',
            subtitle: 'CSV میپنگ، PDF اسٹیٹمنٹ، انکرپٹڈ JSON اور اسنیپ شاٹس',
            icon: DatabaseBackup,
          },
          {
            id: 'privacy',
            title: 'زبان، یاد دہانیاں، لاک اور تھیم',
            subtitle: `اردو (RTL) · تھیم: ${data.settings.theme} · ${data.settings.lockEnabled ? 'PIN لاک فعال' : 'بغیر لاک'}`,
            icon: ShieldCheck,
          },
        ]
      : [
          {
            id: 'accounts',
            title: 'Accounts & Banks',
            subtitle: `${data.accounts.length} accounts · Country: ${data.settings.countryCode || 'PK'}`,
            icon: Wallet,
          },
          {
            id: 'currencies',
            title: 'Currencies & Exchange Rates',
            subtitle: `${(data.settings.enabledCurrencies ?? []).length} enabled · Viewing ${data.settings.displayCurrency || data.settings.defaultCurrency}${isRatesStale(data.settings.ratesUpdatedAt) ? ' · Update due' : ''}`,
            icon: Globe2,
          },
          {
            id: 'debts',
            title: t(lang, 'debts'),
            subtitle: `${data.debts.filter((d) => !d.settled).length} open records · partial payments`,
            icon: HandCoins,
          },
          {
            id: 'categories',
            title: 'Categories & Subcategories',
            subtitle: `${data.categories.length} customizable categories`,
            icon: Tags,
          },
          {
            id: 'recurring',
            title: 'Recurring & Subscriptions',
            subtitle: `${data.recurring.length} scheduled rules & upcoming bills`,
            icon: Repeat,
          },
          {
            id: 'smart',
            title: 'Smart Auto-Categorize',
            subtitle: `${data.smartRules.length} transparent merchant rules`,
            icon: Sparkles,
          },
          {
            id: 'backup',
            title: 'Backup, Restore & Import',
            subtitle: 'CSV column mapping, PDF statement, encrypted JSON, snapshots',
            icon: DatabaseBackup,
          },
          {
            id: 'privacy',
            title: 'Language, Reminders, Lock & Theme',
            subtitle: `English · Theme: ${data.settings.theme} · ${data.settings.lockEnabled ? 'PIN locked' : 'No lock'}`,
            icon: ShieldCheck,
          },
        ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t(lang, 'more')}
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {t(lang, 'offlineNote')}
        </p>
      </div>

      {/* Quick language switcher right on More */}
      <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/80 dark:border-slate-800 px-4 py-3 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <Languages className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          {t(lang, 'language')}
        </span>
        <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => onUpdateSettings({ language: 'en' })}
            className={`min-h-[32px] px-3 rounded-md text-xs font-semibold ${
              lang === 'en' ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ language: 'ur' })}
            className={`min-h-[32px] px-3 rounded-md text-xs font-semibold ${
              lang === 'ur' ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
            }`}
          >
            اردو
          </button>
        </div>
      </div>

      {/* Local Profile Card */}
      <button
        type="button"
        onClick={() => setSection('profile')}
        data-testid="more-profile-card"
        className="w-full tally-card px-5 py-4 flex items-center gap-3.5 hover:border-[var(--color-primary)]/40 text-start transition-colors"
      >
        <ProfileAvatar
          name={data.settings.profileName}
          nickname={data.settings.profileNickname}
          photoDataUrl={data.settings.profilePhotoDataUrl}
          size="md"
        />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-[var(--color-text)] leading-relaxed truncate">
            {getProfileDisplayName(data.settings) || t(lang, 'profile')}
          </div>
          <div className="text-xs text-[var(--color-text-secondary)] leading-relaxed truncate mt-0.5">
            {lang === 'ur'
              ? 'نام، تصویر اور ہدف (مکمل اختیاری · صرف اس ڈیوائس پر)'
              : 'Name, photo & goal (optional · stored locally only)'}
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[var(--color-text-secondary)] shrink-0 rtl:rotate-180" />
      </button>

      <div className="tally-card divide-y divide-[var(--color-border)]/70 overflow-hidden">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className="w-full px-5 py-4 min-h-[68px] flex items-center gap-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-start transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <Icon className="w-[18px] h-[18px]" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">{item.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1 leading-relaxed">{item.subtitle}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 rtl:rotate-180" />
            </button>
          );
        })}
      </div>

      <div className="md:hidden">
        <PWAInstallButton />
      </div>
    </div>
  );
}
