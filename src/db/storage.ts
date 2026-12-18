import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppData } from '../types';

interface TallyDBSchema extends DBSchema {
  state: {
    key: string;
    value: AppData;
  };
  backups: {
    key: number;
    value: {
      id: number;
      createdAt: string;
      reason: string;
      data: AppData;
    };
  };
}

const DB_NAME = 'tally-finance-db';
const DB_VERSION = 1;
const STATE_KEY = 'primary';
const MAX_AUTO_BACKUPS = 7;

let dbPromise: Promise<IDBPDatabase<TallyDBSchema>> | null = null;

function getDB(): Promise<IDBPDatabase<TallyDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<TallyDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('state')) {
          db.createObjectStore('state');
        }
        if (!db.objectStoreNames.contains('backups')) {
          db.createObjectStore('backups', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadAppData(): Promise<AppData | null> {
  try {
    const db = await getDB();
    const data = await db.get('state', STATE_KEY);
    return data ?? null;
  } catch (err) {
    console.warn('Failed to read IndexedDB, checking fallback storage', err);
    return null;
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  const db = await getDB();
  await db.put('state', data, STATE_KEY);
}

export async function createAutoBackup(data: AppData, reason = 'Automatic snapshot'): Promise<void> {
  try {
    const db = await getDB();
    const now = Date.now();
    await db.put('backups', {
      id: now,
      createdAt: new Date(now).toISOString(),
      reason,
      data,
    });
    const keys = (await db.getAllKeys('backups')).sort((a, b) => Number(a) - Number(b));
    if (keys.length > MAX_AUTO_BACKUPS) {
      const toDelete = keys.slice(0, keys.length - MAX_AUTO_BACKUPS);
      for (const k of toDelete) {
        await db.delete('backups', k);
      }
    }
  } catch (err) {
    console.warn('Auto backup skipped', err);
  }
}

export interface AutoBackupMeta {
  id: number;
  createdAt: string;
  reason: string;
  transactionCount: number;
  accountCount: number;
}

export async function listAutoBackups(): Promise<AutoBackupMeta[]> {
  const db = await getDB();
  const rows = await db.getAll('backups');
  return rows
    .sort((a, b) => b.id - a.id)
    .map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      reason: r.reason,
      transactionCount: r.data.transactions.length,
      accountCount: r.data.accounts.length,
    }));
}

export async function getAutoBackupById(id: number): Promise<AppData | null> {
  const db = await getDB();
  const row = await db.get('backups', id);
  return row?.data ?? null;
}

export async function wipeAllData(): Promise<void> {
  const db = await getDB();
  await db.clear('state');
  await db.clear('backups');
}
