/**
 * Google Drive sync: keeps one file ("Tally sync data.json") in the user's own Google Drive.
 * Uses the drive.file scope, so Tally can only see files it created itself, nothing else in Drive.
 * The same data (and the same PIN) is then available on every device signed in to that Google account.
 */
import type { AppData } from '../types';
import { GOOGLE_CLIENT_ID } from './brand';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FILE_NAME = 'Tally sync data.json';
const STATE_KEY = 'tally-sync';
const TOKEN_KEY = 'tally-sync-token';

export interface SyncState {
  connected: boolean;
  email?: string;
  name?: string;
  fileId?: string;
  /** Drive modifiedTime of the version we last uploaded or downloaded. */
  lastRemoteModified?: string;
  /** When this device last finished a sync. */
  lastSyncAt?: number;
  /** When data last changed on this device. */
  lastLocalChangeAt?: number;
}

export interface SyncPayload {
  app: 'tally';
  version: 1;
  savedAt: number;
  data: AppData;
}

export interface RemoteFile {
  id: string;
  modifiedTime: string;
}

export const isSyncConfigured = (): boolean => GOOGLE_CLIENT_ID.trim().length > 0;

// ---------- local state ----------
export function loadSyncState(): SyncState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? (JSON.parse(raw) as SyncState) : { connected: false };
  } catch {
    return { connected: false };
  }
}

export function saveSyncState(state: SyncState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {}
}

export function clearSync(): void {
  try {
    localStorage.removeItem(STATE_KEY);
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

function cachedToken(): string | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const { token, exp } = JSON.parse(raw) as { token: string; exp: number };
    return Date.now() < exp - 60_000 ? token : null;
  } catch {
    return null;
  }
}

function storeToken(token: string, expiresInSec: number): void {
  try {
    localStorage.setItem(TOKEN_KEY, JSON.stringify({ token, exp: Date.now() + expiresInSec * 1000 }));
  } catch {}
}

export const hasValidToken = (): boolean => cachedToken() !== null;

// ---------- Google Identity Services ----------
interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}
interface GoogleOAuth {
  accounts: {
    oauth2: {
      initTokenClient: (cfg: {
        client_id: string;
        scope: string;
        callback: (r: TokenResponse) => void;
        error_callback?: (e: { type?: string; message?: string }) => void;
      }) => { requestAccessToken: (o?: { prompt?: string; login_hint?: string }) => void };
    };
  };
}

let gisPromise: Promise<GoogleOAuth> | null = null;
function loadGis(): Promise<GoogleOAuth> {
  const w = window as unknown as { google?: GoogleOAuth };
  if (w.google?.accounts?.oauth2) return Promise.resolve(w.google);
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => (w.google ? resolve(w.google) : reject(new Error('Google sign-in did not load')));
      s.onerror = () => {
        gisPromise = null;
        reject(new Error('Could not reach Google. Check your internet connection.'));
      };
      document.head.appendChild(s);
    });
  }
  return gisPromise;
}

/** Start loading Google's sign-in script early so the popup opens instantly on tap. */
export function preloadGoogle(): void {
  if (isSyncConfigured()) void loadGis().catch(() => {});
}

/**
 * Get an access token. With `interactive`, Google shows its sign-in / consent popup
 * (must be called from a tap). Otherwise only a cached token is returned.
 */
export async function getToken(interactive: boolean, loginHint?: string): Promise<string | null> {
  const cached = cachedToken();
  if (cached) return cached;
  if (!interactive) return null;
  if (!isSyncConfigured()) throw new Error('Google sync is not set up yet.');
  const google = await loadGis();
  return new Promise((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPE,
      callback: (r) => {
        if (r.access_token) {
          storeToken(r.access_token, r.expires_in ?? 3600);
          resolve(r.access_token);
        } else {
          reject(new Error(r.error === 'access_denied' ? 'Google access was not allowed.' : 'Google sign-in failed.'));
        }
      },
      error_callback: (e) =>
        reject(new Error(e?.type === 'popup_closed' ? 'Google sign-in was closed.' : 'Google sign-in failed. Allow pop-ups and try again.')),
    });
    client.requestAccessToken({ prompt: loginHint ? '' : 'select_account', login_hint: loginHint });
  });
}

// ---------- Drive API ----------
async function drive(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  if (res.status === 401) {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {}
    throw new Error('Google session expired. Tap Sync to reconnect.');
  }
  if (!res.ok) throw new Error(`Google Drive error (${res.status}).`);
  return res;
}

export async function getGoogleUser(token: string): Promise<{ email?: string; name?: string }> {
  const res = await drive(token, 'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)');
  const j = (await res.json()) as { user?: { displayName?: string; emailAddress?: string } };
  return { email: j.user?.emailAddress, name: j.user?.displayName };
}

export async function findSyncFile(token: string): Promise<RemoteFile | null> {
  const q = encodeURIComponent(`name='${FILE_NAME}' and trashed=false`);
  const res = await drive(
    token,
    `https://www.googleapis.com/drive/v3/files?q=${q}&spaces=drive&orderBy=modifiedTime desc&pageSize=1&fields=files(id,modifiedTime)`
  );
  const j = (await res.json()) as { files?: RemoteFile[] };
  return j.files?.[0] ?? null;
}

export async function getFileMeta(token: string, id: string): Promise<RemoteFile | null> {
  try {
    const res = await drive(token, `https://www.googleapis.com/drive/v3/files/${id}?fields=id,modifiedTime,trashed`);
    const j = (await res.json()) as RemoteFile & { trashed?: boolean };
    return j.trashed ? null : { id: j.id, modifiedTime: j.modifiedTime };
  } catch (e) {
    if (e instanceof Error && e.message.includes('(404)')) return null;
    throw e;
  }
}

export async function downloadSyncFile(token: string, id: string): Promise<SyncPayload> {
  const res = await drive(token, `https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
  const j = (await res.json()) as SyncPayload;
  if (j?.app !== 'tally' || !j.data) throw new Error('The file in Google Drive is not Tally data.');
  return j;
}

export async function uploadSyncFile(token: string, data: AppData, existingId?: string): Promise<RemoteFile> {
  const payload: SyncPayload = { app: 'tally', version: 1, savedAt: Date.now(), data };
  const body = JSON.stringify(payload);
  if (existingId) {
    const res = await drive(
      token,
      `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=media&fields=id,modifiedTime`,
      { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body }
    );
    return (await res.json()) as RemoteFile;
  }
  const boundary = `tally${Date.now()}`;
  const meta = JSON.stringify({ name: FILE_NAME, mimeType: 'application/json' });
  const multipart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  const res = await drive(
    token,
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime',
    { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: multipart }
  );
  return (await res.json()) as RemoteFile;
}
