import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AppState, ChatMessage } from '../types/app';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email';
const SYNC_FILE_NAME = 'satu-persen-sync.json';

interface GoogleDriveAuthNativePlugin {
  signIn(): Promise<{ accessToken: string; email?: string }>;
  clearToken(): Promise<void>;
}

const GoogleDriveAuth = registerPlugin<GoogleDriveAuthNativePlugin>('GoogleDriveAuth');

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (res: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }
}

let cachedToken: string | null = null;
let cachedTokenExpiresAt = 0;

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-gis="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Gagal memuat Google Sign-In script.')));
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.dataset.gis = 'true';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Tidak dapat terhubung ke layanan login Google.'));
    document.head.appendChild(s);
  });
}

export function getCachedGoogleToken(): string | null {
  if (cachedToken && Date.now() < cachedTokenExpiresAt) return cachedToken;
  return null;
}

export function clearGoogleToken(): void {
  cachedToken = null;
  cachedTokenExpiresAt = 0;
  if (Capacitor.isNativePlatform()) {
    GoogleDriveAuth.clearToken().catch(() => {});
  }
}

export async function requestGoogleAccessToken(
  clientId: string,
  interactive = true
): Promise<{ token: string; email?: string }> {
  // Android Native: in-app Google Account Picker + AuthorizationClient (no Chrome redirect)
  if (Capacitor.isNativePlatform()) {
    const res = await GoogleDriveAuth.signIn();
    if (!res?.accessToken) {
      throw new Error('Token akses Google Drive tidak diterima.');
    }
    cachedToken = res.accessToken;
    cachedTokenExpiresAt = Date.now() + 50 * 60 * 1000;
    return { token: res.accessToken, email: res.email };
  }

  const cleanId = clientId.trim();
  if (!cleanId) {
    throw new Error('OAuth Client ID Google Cloud belum diisi di Pengaturan.');
  }
  await loadGisScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) throw new Error('Google Identity Services tidak tersedia.');

  const token = await new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: cleanId,
      scope: DRIVE_SCOPE,
      callback: (res) => {
        if (res.error || !res.access_token) {
          reject(new Error(res.error || 'Login Google dibatalkan.'));
          return;
        }
        resolve(res.access_token);
      },
    });
    client.requestAccessToken({ prompt: interactive ? 'select_account consent' : '' });
  });

  cachedToken = token;
  cachedTokenExpiresAt = Date.now() + 50 * 60 * 1000;

  let email: string | undefined;
  try {
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (profileRes.ok) {
      const info = await profileRes.json();
      email = info.email;
    }
  } catch {
    // optional
  }

  return { token, email };
}

export async function findSyncFile(token: string): Promise<string | null> {
  const q = encodeURIComponent(`name = '${SYNC_FILE_NAME}' and trashed = false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error(`Gagal mencari file sync Drive (HTTP ${res.status})`);
  const data = await res.json();
  return data?.files?.[0]?.id || null;
}

export async function pushStateToDrive(
  token: string,
  state: AppState,
  knownFileId?: string
): Promise<string> {
  const fileId = knownFileId || (await findSyncFile(token));
  const payload = JSON.stringify({
    ...state,
    // Keep Drive sync compact by omitting large base64 photos
    chatMessages: state.chatMessages.slice(-120).map(({ imageDataUrl, ...rest }) => rest),
  });

  const metadata = fileId
    ? { name: SYNC_FILE_NAME }
    : { name: SYNC_FILE_NAME, parents: ['appDataFolder'] };

  const boundary = '-------SatuPersenBoundary314159';
  const body =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    'Content-Type: application/json\r\n\r\n' +
    `${payload}\r\n` +
    `--${boundary}--`;

  const url = fileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

  const res = await fetch(url, {
    method: fileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) throw new Error(`Gagal upload backup ke Drive (HTTP ${res.status})`);
  const result = await res.json();
  return result.id || fileId || '';
}

export async function pullStateFromDrive(
  token: string,
  knownFileId?: string
): Promise<{ fileId: string; state: AppState } | null> {
  const fileId = knownFileId || (await findSyncFile(token));
  if (!fileId) return null;
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Gagal mengambil backup dari Drive (HTTP ${res.status})`);
  const state = (await res.json()) as AppState;
  if (!state || !state.profile) return null;
  return { fileId, state };
}

function mergeById<T extends { id: string; createdAt?: number }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of [...a, ...b]) {
    const prev = map.get(item.id);
    if (!prev || (item.createdAt || 0) >= (prev.createdAt || 0)) {
      map.set(item.id, item);
    }
  }
  return [...map.values()].sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0));
}

function mergeChatMessages(localMsgs: ChatMessage[], remoteMsgs: ChatMessage[]): ChatMessage[] {
  const map = new Map<string, ChatMessage>();
  for (const msg of [...localMsgs, ...remoteMsgs]) {
    const prev = map.get(msg.id);
    if (!prev) {
      map.set(msg.id, msg);
    } else {
      map.set(msg.id, {
        ...prev,
        ...msg,
        imageDataUrl: prev.imageDataUrl || msg.imageDataUrl,
      });
    }
  }

  let welcomeKept = false;
  const deduped = [...map.values()]
    .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
    .filter((m) => {
      if (m.role === 'assistant' && m.text.startsWith('Halo bro! Aku Coach Satu Persen.')) {
        if (welcomeKept) return false;
        welcomeKept = true;
      }
      return true;
    });

  return deduped.slice(-120);
}

export function mergeStates(localState: AppState, remoteState: AppState): AppState {
  const remoteIsNewer = (remoteState.updatedAt || 0) > (localState.updatedAt || 0);
  const newer = remoteIsNewer ? remoteState : localState;
  const mergedWater: Record<string, number> = { ...localState.waterByDate };
  for (const [date, val] of Object.entries(remoteState.waterByDate || {})) {
    mergedWater[date] = Math.max(mergedWater[date] || 0, val || 0);
  }
  const mergedChecks: Record<string, string[]> = { ...localState.checkedExercises };
  for (const [date, arr] of Object.entries(remoteState.checkedExercises || {})) {
    mergedChecks[date] = [...new Set([...(mergedChecks[date] || []), ...arr])];
  }
  const mergedOverrides = remoteIsNewer
    ? { ...localState.workoutOverrides, ...remoteState.workoutOverrides }
    : { ...remoteState.workoutOverrides, ...localState.workoutOverrides };

  const localRevAt = localState.weeklyReview?.generatedAt || 0;
  const remoteRevAt = remoteState.weeklyReview?.generatedAt || 0;
  const mergedReview = remoteRevAt >= localRevAt ? remoteState.weeklyReview : localState.weeklyReview;

  return {
    ...newer,
    // Keep local API key if remote didn't carry one
    ai: {
      ...newer.ai,
      apiKey: localState.ai.apiKey || remoteState.ai.apiKey,
    },
    gdrive: {
      ...localState.gdrive,
      ...newer.gdrive,
      clientId: localState.gdrive.clientId || remoteState.gdrive.clientId,
      lastSyncedAt: Date.now(),
    },
    waterByDate: mergedWater,
    checkedExercises: mergedChecks,
    workoutOverrides: mergedOverrides,
    weeklyReview: mergedReview,
    chatMessages: mergeChatMessages(localState.chatMessages || [], remoteState.chatMessages || []),
    foodLogs: mergeById(localState.foodLogs, remoteState.foodLogs),
    workoutLogs: mergeById(localState.workoutLogs, remoteState.workoutLogs),
    sleepLogs: mergeById(localState.sleepLogs, remoteState.sleepLogs),
    weightLogs: mergeById(localState.weightLogs, remoteState.weightLogs),
    updatedAt: Math.max(localState.updatedAt || 0, remoteState.updatedAt || 0),
  };
}
