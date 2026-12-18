import type { AppSettings, ProfileAddressBy } from '../types';
import { CATEGORY_CHART_PALETTE } from '../data/theme';
import { getFirstName } from './messages';

/**
 * Resolves how Tally should address the user based on their optional profile settings.
 * Returns empty string when neither name nor nickname is set.
 */
export function getProfileDisplayName(settings: {
  profileName?: string;
  profileNickname?: string;
  profileAddressBy?: ProfileAddressBy;
}): string {
  const nick = (settings.profileNickname ?? '').trim();
  const first = getFirstName(settings.profileName);
  if (settings.profileAddressBy === 'nickname' && nick) {
    return nick.slice(0, 32);
  }
  if (first) return first;
  if (nick) return nick.slice(0, 32);
  return '';
}

/**
 * Extracts 1-2 clean initials for the fallback circular avatar.
 */
export function getAvatarInitials(name?: string, nickname?: string): string {
  const source = (name ?? '').trim() || (nickname ?? '').trim();
  if (!source) return '';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

/**
 * Picks a calm, deterministic color from Tally's colorblind-friendly chart palette.
 */
export function getAvatarColor(seed?: string): string {
  const clean = (seed ?? '').trim();
  if (!clean) return '#0F766E';
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  // Exclude neutral slate at end so initials circles feel warm and identifiable
  const palette = CATEGORY_CHART_PALETTE.slice(0, 9);
  return palette[hash % palette.length];
}

export function hasProfileData(settings: Pick<AppSettings, 'profileName' | 'profileNickname' | 'profilePhotoDataUrl' | 'profileGoal'>): boolean {
  return Boolean(
    settings.profileName?.trim() ||
      settings.profileNickname?.trim() ||
      settings.profilePhotoDataUrl ||
      settings.profileGoal
  );
}

export const EMPTY_PROFILE_PATCH: Partial<AppSettings> = {
  profileName: '',
  profileNickname: '',
  profileAddressBy: 'first_name',
  profilePhotoDataUrl: undefined,
  profileGoal: '',
};

/**
 * Crops an image file (data URL) into a centered circle-friendly square around 200x200
 * with user-adjustable zoom & offset, and compresses to a lightweight JPEG data URL
 * for local IndexedDB storage.
 */
export async function renderCroppedAvatarDataUrl(
  imageDataUrl: string,
  options: { size?: number; zoom?: number; offsetX?: number; offsetY?: number; quality?: number } = {}
): Promise<string> {
  const { size = 200, zoom = 1, offsetX = 0, offsetY = 0, quality = 0.82 } = options;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not load image.'));
    el.src = imageDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const baseScale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
  const scale = baseScale * Math.max(1, Math.min(3, zoom));
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;

  const maxShiftX = Math.max(0, (drawW - size) / 2);
  const maxShiftY = Math.max(0, (drawH - size) / 2);
  const dx = (size - drawW) / 2 + offsetX * maxShiftX;
  const dy = (size - drawH) / 2 + offsetY * maxShiftY;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);

  return canvas.toDataURL('image/jpeg', quality);
}
