import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AppData, CurrencyCode, ProfileAddressBy, ProfileGoal } from '../types';
import { COUNTRIES } from '../data/banks';
import { CURRENCIES } from '../data/currencies';
import { GOAL_OPTIONS, getGoalTip } from '../data/theme';
import { t } from '../utils/i18n';
import {
  EMPTY_PROFILE_PATCH,
  hasProfileData,
  renderCroppedAvatarDataUrl,
} from '../utils/profile';
import { ProfileAvatar } from './ProfileAvatar';

interface ProfileViewProps {
  data: AppData;
  onUpdateSettings: (patch: Partial<AppData['settings']>) => void;
  onChangeDisplayCurrency: (code: CurrencyCode) => void;
  onNotify: (msg: string) => void;
}

export function ProfileView({
  data,
  onUpdateSettings,
  onChangeDisplayCurrency,
  onNotify,
}: ProfileViewProps) {
  const { settings } = data;
  const lang = settings.language;
  const isUr = lang === 'ur';

  const [name, setName] = useState(settings.profileName || '');
  const [nickname, setNickname] = useState(settings.profileNickname || '');
  const [addressBy, setAddressBy] = useState<ProfileAddressBy>(
    settings.profileAddressBy || 'first_name'
  );
  const [countryCode, setCountryCode] = useState(settings.countryCode || 'PK');
  const [preferredCurrency, setPreferredCurrency] = useState(
    settings.defaultCurrency || settings.displayCurrency || 'USD'
  );
  const [goal, setGoal] = useState<ProfileGoal>(settings.profileGoal || '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Circle crop state
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [savingCrop, setSavingCrop] = useState(false);

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify(isUr ? 'براہ کرم تصویر منتخب کریں۔' : 'Please choose an image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCropSrc(reader.result);
        setZoom(1.1);
        setOffsetX(0);
        setOffsetY(0);
      }
    };
    reader.readAsDataURL(file);
  };

  const applyCroppedPhoto = async () => {
    if (!cropSrc) return;
    setSavingCrop(true);
    try {
      const compressed = await renderCroppedAvatarDataUrl(cropSrc, {
        size: 200,
        zoom,
        offsetX,
        offsetY,
        quality: 0.82,
      });
      onUpdateSettings({ profilePhotoDataUrl: compressed, settingsUpdatedAt: Date.now() });
      setCropSrc(null);
      onNotify(isUr ? 'تصویر محفوظ ہو گئی۔' : 'Profile photo saved locally.');
    } catch {
      onNotify(isUr ? 'تصویر پراسیس نہ ہو سکی۔' : 'Could not crop that photo. Please try another.');
    } finally {
      setSavingCrop(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim().slice(0, 60);
    const cleanedNick = nickname.trim().slice(0, 32);
    const nextEnabled = settings.enabledCurrencies.includes(preferredCurrency)
      ? settings.enabledCurrencies
      : [...settings.enabledCurrencies, preferredCurrency];

    onUpdateSettings({
      profileName: cleanedName,
      profileNickname: cleanedNick,
      profileAddressBy: addressBy,
      countryCode,
      defaultCurrency: preferredCurrency,
      enabledCurrencies: nextEnabled,
      profileGoal: goal,
      settingsUpdatedAt: Date.now(),
    });
    if (preferredCurrency !== settings.displayCurrency) {
      onChangeDisplayCurrency(preferredCurrency);
    }
    onNotify(isUr ? 'پروفائل محفوظ ہو گئی۔' : 'Profile updated on this device.');
  };

  const handleDeleteProfile = () => {
    onUpdateSettings({ ...EMPTY_PROFILE_PATCH, settingsUpdatedAt: Date.now() });
    setName('');
    setNickname('');
    setAddressBy('first_name');
    setGoal('');
    setConfirmDelete(false);
    onNotify(isUr ? 'پروفائل ڈیٹا حذف ہو گیا۔' : 'Profile data removed. Your ledger is untouched.');
  };

  const activeTip = getGoalTip(goal, lang);
  const canDelete = hasProfileData(settings);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-[var(--color-text)]">
          {t(lang, 'profile')}
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 leading-relaxed">
          {isUr
            ? 'سب کچھ اختیاری ہے اور صرف اسی ڈیوائس پر محفوظ رہتا ہے۔ کوئی اکاؤنٹ یا لاگ ان نہیں۔'
            : 'Everything here is optional and stored locally on this device. No login, no account, no cloud.'}
        </p>
      </div>

      {/* Privacy statement */}
      <div className="rounded-2xl bg-[var(--color-primary-soft)]/50 border border-[var(--color-primary)]/20 p-3.5 flex items-start gap-2.5 text-xs text-[var(--color-text)]">
        <ShieldCheck className="w-4 h-4 text-[var(--color-primary-text)] shrink-0 mt-0.5" />
        <span>
          {isUr
            ? '100% مفت اور آف لائن۔ آپ کا نام، تصویر اور تمام مالی ریکارڈ کبھی اس ڈیوائس سے باہر نہیں جاتے۔'
            : '100% free and offline-first. Your name, photo, and records never leave this device.'}
        </span>
      </div>

      {/* Photo card */}
      <div className="tally-card p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <ProfileAvatar
          name={name || settings.profileName}
          nickname={nickname || settings.profileNickname}
          photoDataUrl={settings.profilePhotoDataUrl}
          size="xl"
        />
        <div className="flex-1 min-w-0 space-y-2.5">
          <div>
            <div className="text-sm font-semibold text-[var(--color-text)]">
              {isUr ? 'پروفائل تصویر (اختیاری)' : 'Profile photo (optional)'}
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {isUr
                ? 'گول کرافٹ اور تقریباً 200×200 سائز میں مقامی طور پر محفوظ ہوتی ہے۔'
                : 'Cropped to a circle and compressed (~200×200) inside local storage.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleFilePicked}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="user"
              onChange={handleFilePicked}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-slate-50 dark:hover:bg-[var(--color-surface-elevated)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ImagePlus className="w-4 h-4 text-[var(--color-primary-text)]" />
              {isUr ? 'گیلری سے منتخب کریں' : 'Upload photo'}
            </button>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-slate-50 dark:hover:bg-[var(--color-surface-elevated)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4 text-[var(--color-primary-text)]" />
              {isUr ? 'تصویر لیں' : 'Take photo'}
            </button>
            {settings.profilePhotoDataUrl && (
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({ profilePhotoDataUrl: undefined, settingsUpdatedAt: Date.now() });
                  onNotify(isUr ? 'تصویر ہٹا دی گئی۔' : 'Photo removed.');
                }}
                className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[var(--color-expense)] hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                {isUr ? 'ہٹائیں' : 'Remove'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Profile Form */}
      <form onSubmit={handleSave} className="tally-card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {isUr ? 'نام (اختیاری)' : 'Name (optional)'}
            </label>
            <input
              id="prof-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isUr ? 'مثال: حسنین احمد' : 'e.g. Hasnain Ahmed'}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
            />
          </div>
          <div>
            <label htmlFor="prof-nick" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {isUr ? 'عرفیت (اختیاری)' : 'Nickname (optional)'}
            </label>
            <input
              id="prof-nick"
              type="text"
              maxLength={32}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder={isUr ? 'مثال: حسن' : 'e.g. Hasu'}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
            />
          </div>
        </div>

        {/* How should Tally address you */}
        <div>
          <span className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            {t(lang, 'addressBy')}
          </span>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[var(--color-surface-elevated)]">
            {([
              { id: 'first_name' as ProfileAddressBy, label: t(lang, 'firstName') },
              { id: 'nickname' as ProfileAddressBy, label: t(lang, 'nickname') },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAddressBy(opt.id)}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                  addressBy === opt.id
                    ? 'bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm'
                    : 'text-[var(--color-text-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Country & Preferred Currency */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="prof-country" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {isUr ? 'ملک' : 'Country'}
            </label>
            <select
              id="prof-country"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
            >
              {COUNTRIES.filter((c) => c.code !== 'GENERIC').map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-currency" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {isUr ? 'ترجیحی کرنسی' : 'Preferred currency'}
            </label>
            <select
              id="prof-currency"
              value={preferredCurrency}
              onChange={(e) => setPreferredCurrency(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-sm text-[var(--color-text)]"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Goal */}
        <div>
          <span className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
            {isUr ? 'آپ کا ہدف کیا ہے؟ (اختیاری)' : 'What do you want to achieve? (optional)'}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {GOAL_OPTIONS.map((opt) => {
              const selected = goal === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGoal(selected ? '' : opt.id)}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-start text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]/50 text-[var(--color-primary-text)]'
                      : 'border-[var(--color-border)] text-[var(--color-text)] hover:bg-slate-50 dark:hover:bg-[var(--color-surface-elevated)]'
                  }`}
                >
                  <span>{isUr ? opt.labelUr : opt.labelEn}</span>
                  {selected && <Check className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>
          {activeTip && (
            <div className="mt-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/25 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
              <Sparkles className="w-4 h-4 text-[var(--color-accent)] shrink-0 mt-0.5" />
              <span>{activeTip}</span>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="w-full sm:w-auto min-h-[44px] px-6 rounded-xl tally-btn-primary text-sm font-semibold transition-colors"
        >
          {t(lang, 'save')}
        </button>
      </form>

      {/* Delete profile data */}
      <div className="tally-card p-5 space-y-3 border-rose-200/80 dark:border-rose-500/30">
        <div>
          <h3 className="text-sm font-semibold text-[var(--color-expense)]">
            {t(lang, 'deleteProfile')}
          </h3>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
            {isUr
              ? 'صرف آپ کا نام، عرفیت، تصویر اور ہدف ہٹایا جائے گا۔ آپ کے اکاؤنٹس اور لین دین محفوظ رہیں گے۔'
              : 'Clears only your name, nickname, photo, and goal. All accounts, transactions, and budgets stay safe.'}
          </p>
        </div>
        {!confirmDelete ? (
          <button
            type="button"
            disabled={!canDelete}
            onClick={() => setConfirmDelete(true)}
            className="min-h-[42px] px-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-[var(--color-expense)] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-4 h-4" />
            {t(lang, 'deleteProfile')}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDeleteProfile}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--color-danger)] text-white text-xs font-semibold"
            >
              {isUr ? 'جی ہاں، پروفائل صاف کریں' : 'Yes, delete profile'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border)] text-xs font-medium"
            >
              {t(lang, 'cancel')}
            </button>
          </div>
        )}
      </div>

      {/* Circular Photo Crop Modal */}
      {cropSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={isUr ? 'تصویر کراپ کریں' : 'Crop profile photo'}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                {isUr ? 'گول تصویر سیٹ کریں' : 'Crop your photo'}
              </h3>
              <button
                type="button"
                onClick={() => setCropSrc(null)}
                aria-label="Close crop dialog"
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[var(--color-text-secondary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-center">
              <div className="relative w-48 h-48 rounded-full overflow-hidden border-2 border-[var(--color-primary)] bg-slate-100 dark:bg-slate-900">
                <img
                  src={cropSrc}
                  alt="Crop preview"
                  className="w-full h-full object-cover select-none pointer-events-none"
                  style={{
                    transform: `translate(${offsetX * 25}%, ${offsetY * 25}%) scale(${zoom})`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="block">
                <span className="text-[var(--color-text-secondary)]">
                  {isUr ? 'زوم' : 'Zoom'} ({zoom.toFixed(1)}×)
                </span>
                <input
                  type="range"
                  min={1}
                  max={2.6}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full mt-1 accent-[var(--color-primary)]"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[var(--color-text-secondary)]">
                    {isUr ? 'بائیں / دائیں' : 'Horizontal'}
                  </span>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full mt-1 accent-[var(--color-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="text-[var(--color-text-secondary)]">
                    {isUr ? 'اوپر / نیچے' : 'Vertical'}
                  </span>
                  <input
                    type="range"
                    min={-1}
                    max={1}
                    step={0.05}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full mt-1 accent-[var(--color-primary)]"
                  />
                </label>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCropSrc(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-[var(--color-border)] text-sm font-medium"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="button"
                disabled={savingCrop}
                onClick={applyCroppedPhoto}
                className="flex-1 min-h-[44px] rounded-xl tally-btn-primary text-sm font-semibold disabled:opacity-60"
              >
                {savingCrop ? '...' : isUr ? 'محفوظ کریں' : 'Use photo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
