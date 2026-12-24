import { getTodayISO, makeId } from './basal';
import type { AppState } from '../types/app';

const DB_NAME = 'satu-persen-db';
const STORE_NAME = 'state';
const STATE_KEY = 'main';
const LS_FALLBACK_KEY = 'satu-persen-state-v1';

export function createDefaultState(): AppState {
  const today = getTodayISO();
  return {
    version: 1,
    updatedAt: Date.now(),
    theme: 'dark',
    sectionUpdatedAt: {},
    onboardingDone: false,
    profile: {
      name: 'Bro',
      gender: 'male',
      age: 29,
      heightCm: 169,
      weightKg: 83,
      activityFactor: 1.2,
      goal: 'cut',
      targetBedTime: '21:30',
      targetWakeTime: '05:00',
      dinnerCutoffTime: '19:30',
    },
    ai: {
      apiKey: '',
      model: 'gemini-3.5-flash-lite',
      tone: 'Suportif & Tegas',
    },
    gdrive: {
      clientId: '',
      autoSync: false,
      syncScheduleTime: '02:00',
    },
    reminders: [
      { id: 'dinner', label: 'Batas Makan Malam', description: 'Stop makan berat biar tidur pulas', time: '19:30', enabled: true },
      { id: 'sleep', label: 'Siap Tidur', description: 'Stop layar & mulai istirahat', time: '21:30', enabled: true },
      { id: 'wake', label: 'Bangun & Olahraga Pagi', description: 'Rutinitas Lari + Workout', time: '05:00', enabled: true },
      { id: 'water', label: 'Pengingat Minum Air', description: 'Cek hidrasi siang hari', time: '13:00', enabled: true },
    ],
    activePhase: 1,
    checkedExercises: {},
    workoutOverrides: {},
    waterByDate: {},
    foodLogs: [],
    workoutLogs: [],
    sleepLogs: [],
    weightLogs: [
      { id: makeId('wt'), date: today, weightKg: 83, createdAt: Date.now() },
    ],
    habitConfig: {
      smokeEnabled: false,
      vapeEnabled: false,
      vapeMode: 'both',
      dailySmokeLimit: 6,
      dailyVapeSessionLimit: 6,
    },
    nicotineLogs: [],
    chatMessages: [
      {
        id: makeId('msg'),
        role: 'assistant',
        text: 'Halo bro! Aku Coach Satu Persen. Kamu tinggal cerita santai atau kirim foto makanan (warteg, ojol, masak sendiri) — nanti aku hitung kalorinya dan otomatis catat ke log harianmu. Bisa juga lapor lari, push-up, tidur, atau bilang kalau lagi lembur.',
        timestamp: Date.now(),
      },
    ],
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function migrateState(raw: AppState): AppState {
  const base = createDefaultState();
  const merged = { ...base, ...raw };
  const oldModel = merged.ai?.model;
  const upgradedModel =
    !oldModel || oldModel === 'gemini-2.5-flash' || oldModel === 'gemini-2.5-flash-lite'
      ? 'gemini-3.5-flash-lite'
      : oldModel;
  return {
    ...merged,
    theme: merged.theme === 'light' ? 'light' : 'dark',
    sectionUpdatedAt: { ...(merged.sectionUpdatedAt || {}) },
    gdrive: { ...base.gdrive, ...(merged.gdrive || {}), syncScheduleTime: merged.gdrive?.syncScheduleTime || '02:00' },
    ai: { ...base.ai, ...merged.ai, model: upgradedModel },
    habitConfig: { ...base.habitConfig, ...(merged.habitConfig || {}) },
    nicotineLogs: Array.isArray(merged.nicotineLogs) ? merged.nicotineLogs : [],
  };
}

export async function loadAppState(): Promise<AppState> {
  try {
    const db = await openDB();
    const data = await new Promise<AppState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as AppState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (data && typeof data === 'object' && data.profile) {
      return migrateState(data);
    }
  } catch {
    // fallback to localStorage
  }
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && parsed.profile) return migrateState(parsed);
    }
  } catch {
    // ignore corrupt localStorage
  }
  return createDefaultState();
}

export async function saveAppState(state: AppState): Promise<void> {
  try {
    // Mirror slim copy in localStorage (skip large base64 images if needed)
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify({
      ...state,
      chatMessages: state.chatMessages.slice(-60).map((m) => ({
        ...m,
        imageDataUrl: m.imageDataUrl && m.imageDataUrl.length > 200000 ? undefined : m.imageDataUrl,
      })),
    }));
  } catch {
    // quota full — IndexedDB handles larger payloads
  }

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // already mirrored to localStorage
  }
}

export function exportBackupJson(state: AppState): void {
  const payload = {
    app: 'Satu Persen',
    exportedAt: new Date().toISOString(),
    data: {
      ...state,
      // Omit raw photo dataUrls to keep backup crisp & lightweight
      chatMessages: state.chatMessages.map(({ imageDataUrl, ...rest }) => rest),
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `satu-persen-backup-${getTodayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseAndValidateBackup(rawText: string): AppState {
  const parsed = JSON.parse(rawText);
  const candidate = parsed?.data && parsed.data.profile ? parsed.data : parsed;
  if (!candidate || typeof candidate !== 'object' || !candidate.profile) {
    throw new Error('Format file backup tidak valid untuk Satu Persen.');
  }
  const base = createDefaultState();
  return {
    ...base,
    ...candidate,
    profile: { ...base.profile, ...candidate.profile },
    ai: {
      ...base.ai,
      ...candidate.ai,
      // Never overwrite user's local API key with blank string on import
      apiKey: candidate.ai?.apiKey || base.ai.apiKey,
    },
    gdrive: { ...base.gdrive, ...candidate.gdrive, syncScheduleTime: candidate.gdrive?.syncScheduleTime || '02:00' },
    theme: candidate.theme === 'light' ? 'light' : 'dark',
    sectionUpdatedAt: { ...(candidate.sectionUpdatedAt || {}) },
    foodLogs: Array.isArray(candidate.foodLogs) ? candidate.foodLogs : [],
    workoutLogs: Array.isArray(candidate.workoutLogs) ? candidate.workoutLogs : [],
    sleepLogs: Array.isArray(candidate.sleepLogs) ? candidate.sleepLogs : [],
    weightLogs: Array.isArray(candidate.weightLogs) ? candidate.weightLogs : base.weightLogs,
    habitConfig: { ...base.habitConfig, ...(candidate.habitConfig || {}) },
    nicotineLogs: Array.isArray(candidate.nicotineLogs) ? candidate.nicotineLogs : [],
    chatMessages: Array.isArray(candidate.chatMessages) ? candidate.chatMessages : base.chatMessages,
    updatedAt: Date.now(),
  };
}
