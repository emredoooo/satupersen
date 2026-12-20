import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  calcSleepHours,
  getNowTimeHHMM,
  getTodayISO,
  makeId,
} from '../lib/basal';
import {
  getCachedGoogleToken,
  mergeStates,
  pullStateFromDrive,
  pushStateToDrive,
  requestGoogleAccessToken,
} from '../lib/gdrive';
import type { RawCoachAction } from '../lib/gemini';
import { createDefaultState, loadAppState, saveAppState } from '../lib/storage';
import type {
  AiConfig,
  AppState,
  ChatMessage,
  CoachActionRecord,
  FoodLog,
  GDriveConfig,
  ReminderItem,
  ScreenId,
  SleepLog,
  UserProfile,
  WorkoutLog,
} from '../types/app';

interface AppContextValue {
  state: AppState;
  loaded: boolean;
  screen: ScreenId;
  setScreen: (s: ScreenId) => void;
  coachDraft: string;
  setCoachDraft: (t: string) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  syncing: boolean;
  updateProfile: (patch: Partial<UserProfile>, markOnboarded?: boolean) => void;
  updateAi: (patch: Partial<AiConfig>) => void;
  updateGDrive: (patch: Partial<GDriveConfig>) => void;
  updateReminders: (items: ReminderItem[]) => void;
  setPhase: (phase: 1 | 2 | 3) => void;
  addWater: (ml: number, date?: string) => void;
  toggleExercise: (date: string, exerciseId: string) => void;
  addFoodLog: (item: Omit<FoodLog, 'id' | 'createdAt'>) => FoodLog;
  deleteFoodLog: (id: string) => void;
  addWorkoutLog: (item: Omit<WorkoutLog, 'id' | 'createdAt'>) => WorkoutLog;
  deleteWorkoutLog: (id: string) => void;
  addSleepLog: (bedTime: string, wakeTime: string, date?: string) => SleepLog;
  deleteSleepLog: (id: string) => void;
  addWeightLog: (weightKg: number, date?: string) => void;
  appendChatMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => ChatMessage;
  applyCoachActions: (actions: RawCoachAction[]) => CoachActionRecord[];
  undoCoachAction: (record: CoachActionRecord) => void;
  setWeeklyReview: (text: string) => void;
  replaceAllState: (next: AppState) => void;
  signInAndSyncGoogleDrive: (interactive?: boolean) => Promise<void>;
  syncNowGoogleDrive: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createDefaultState());
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState<ScreenId>('home');
  const [coachDraft, setCoachDraft] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const toastTimer = useRef<number | null>(null);
  const pushTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    loadAppState().then((initial) => {
      setState(initial);
      setScreen(initial.onboardingDone ? 'home' : 'onboarding');
      setLoaded(true);
    });
  }, []);

  // Persist every change locally
  useEffect(() => {
    if (!loaded) return;
    saveAppState(state);

    // Debounced auto-push to Google Drive when signed in & enabled
    if (state.gdrive.autoSync && state.gdrive.clientId && getCachedGoogleToken()) {
      if (pushTimer.current) window.clearTimeout(pushTimer.current);
      pushTimer.current = window.setTimeout(async () => {
        const token = getCachedGoogleToken();
        if (!token) return;
        try {
          const id = await pushStateToDrive(token, state, state.gdrive.driveFileId);
          if (id && id !== state.gdrive.driveFileId) {
            setState((prev) => ({
              ...prev,
              gdrive: { ...prev.gdrive, driveFileId: id, lastSyncedAt: Date.now() },
            }));
          }
        } catch {
          // silent background retry on next change
        }
      }, 3500);
    }
  }, [state, loaded]);

  const mutate = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      return { ...next, updatedAt: Date.now() };
    });
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>, markOnboarded = false) => {
      mutate((prev) => ({
        ...prev,
        onboardingDone: markOnboarded ? true : prev.onboardingDone,
        profile: { ...prev.profile, ...patch },
      }));
    },
    [mutate]
  );

  const updateAi = useCallback(
    (patch: Partial<AiConfig>) => {
      mutate((prev) => ({ ...prev, ai: { ...prev.ai, ...patch } }));
    },
    [mutate]
  );

  const updateGDrive = useCallback(
    (patch: Partial<GDriveConfig>) => {
      mutate((prev) => ({ ...prev, gdrive: { ...prev.gdrive, ...patch } }));
    },
    [mutate]
  );

  const updateReminders = useCallback(
    (items: ReminderItem[]) => {
      mutate((prev) => ({ ...prev, reminders: items }));
    },
    [mutate]
  );

  const setPhase = useCallback(
    (phase: 1 | 2 | 3) => {
      mutate((prev) => ({ ...prev, activePhase: phase }));
    },
    [mutate]
  );

  const addWater = useCallback(
    (ml: number, date = getTodayISO()) => {
      mutate((prev) => ({
        ...prev,
        waterByDate: {
          ...prev.waterByDate,
          [date]: Math.max(0, (prev.waterByDate[date] || 0) + ml),
        },
      }));
    },
    [mutate]
  );

  const toggleExercise = useCallback(
    (date: string, exerciseId: string) => {
      mutate((prev) => {
        const list = prev.checkedExercises[date] || [];
        const nextList = list.includes(exerciseId)
          ? list.filter((x) => x !== exerciseId)
          : [...list, exerciseId];
        return {
          ...prev,
          checkedExercises: { ...prev.checkedExercises, [date]: nextList },
        };
      });
    },
    [mutate]
  );

  const addFoodLog = useCallback(
    (item: Omit<FoodLog, 'id' | 'createdAt'>): FoodLog => {
      const created: FoodLog = { ...item, id: makeId('food'), createdAt: Date.now() };
      mutate((prev) => ({ ...prev, foodLogs: [...prev.foodLogs, created] }));
      return created;
    },
    [mutate]
  );

  const deleteFoodLog = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, foodLogs: prev.foodLogs.filter((x) => x.id !== id) }));
    },
    [mutate]
  );

  const addWorkoutLog = useCallback(
    (item: Omit<WorkoutLog, 'id' | 'createdAt'>): WorkoutLog => {
      const created: WorkoutLog = { ...item, id: makeId('wk'), createdAt: Date.now() };
      mutate((prev) => ({ ...prev, workoutLogs: [...prev.workoutLogs, created] }));
      return created;
    },
    [mutate]
  );

  const deleteWorkoutLog = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, workoutLogs: prev.workoutLogs.filter((x) => x.id !== id) }));
    },
    [mutate]
  );

  const addSleepLog = useCallback(
    (bedTime: string, wakeTime: string, date = getTodayISO()): SleepLog => {
      const durationHours = calcSleepHours(bedTime, wakeTime);
      const quality: SleepLog['quality'] =
        durationHours >= 7 ? 'bagus' : durationHours >= 6 ? 'cukup' : 'kurang';
      const created: SleepLog = {
        id: makeId('slp'),
        date,
        bedTime,
        wakeTime,
        durationHours,
        quality,
        createdAt: Date.now(),
      };
      mutate((prev) => ({
        ...prev,
        sleepLogs: [...prev.sleepLogs.filter((s) => s.date !== date), created],
      }));
      return created;
    },
    [mutate]
  );

  const deleteSleepLog = useCallback(
    (id: string) => {
      mutate((prev) => ({ ...prev, sleepLogs: prev.sleepLogs.filter((x) => x.id !== id) }));
    },
    [mutate]
  );

  const addWeightLog = useCallback(
    (weightKg: number, date = getTodayISO()) => {
      const created = { id: makeId('wt'), date, weightKg, createdAt: Date.now() };
      mutate((prev) => ({
        ...prev,
        profile: { ...prev.profile, weightKg },
        weightLogs: [...prev.weightLogs.filter((w) => w.date !== date), created].sort((a, b) =>
          a.date.localeCompare(b.date)
        ),
      }));
    },
    [mutate]
  );

  const appendChatMessage = useCallback(
    (msg: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage => {
      const created: ChatMessage = { ...msg, id: makeId('msg'), timestamp: Date.now() };
      mutate((prev) => ({ ...prev, chatMessages: [...prev.chatMessages, created] }));
      return created;
    },
    [mutate]
  );

  const applyCoachActions = useCallback(
    (actions: RawCoachAction[]): CoachActionRecord[] => {
      const today = getTodayISO();
      const time = getNowTimeHHMM();
      const records: CoachActionRecord[] = [];

      for (const act of actions) {
        if (act.type === 'log_food' && act.title) {
          const cal = Math.max(0, Math.round(Number(act.calories) || 0));
          const p = Math.max(0, Math.round(Number(act.proteinG) || 0));
          const c = Math.max(0, Math.round(Number(act.carbsG) || 0));
          const f = Math.max(0, Math.round(Number(act.fatG) || 0));
          const logged = addFoodLog({
            date: today,
            time,
            title: act.title,
            calories: cal,
            proteinG: p,
            carbsG: c,
            fatG: f,
            source: 'ai',
          });
          records.push({
            id: makeId('act'),
            kind: 'food',
            refId: logged.id,
            summaryTitle: act.title,
            summaryMeta: `P ${p}g • K ${c}g • L ${f}g`,
            metricBadge: `${cal} kkal`,
          });
        } else if (act.type === 'log_workout' && act.title) {
          const dur = Math.max(1, Math.round(Number(act.durationMin) || 20));
          const burn = Math.max(0, Math.round(Number(act.caloriesBurned) || dur * 6));
          const logged = addWorkoutLog({
            date: today,
            title: act.title,
            category: act.category || 'run-workout',
            durationMin: dur,
            caloriesBurned: burn,
            distanceKm: act.distanceKm ? Number(act.distanceKm) : undefined,
          });
          records.push({
            id: makeId('act'),
            kind: 'workout',
            refId: logged.id,
            summaryTitle: act.title,
            summaryMeta: `${dur} mnt${act.distanceKm ? ` • ${act.distanceKm} km` : ''}`,
            metricBadge: `~${burn} kkal`,
          });
        } else if (act.type === 'log_sleep' && act.bedTime && act.wakeTime) {
          const logged = addSleepLog(act.bedTime, act.wakeTime, today);
          records.push({
            id: makeId('act'),
            kind: 'sleep',
            refId: logged.id,
            summaryTitle: `Tidur ${act.bedTime} → ${act.wakeTime}`,
            summaryMeta: `Kualitas: ${logged.quality}`,
            metricBadge: `${logged.durationHours.toFixed(1)} jam`,
          });
        } else if (act.type === 'log_water' && act.amountMl) {
          const amt = Math.round(Number(act.amountMl) || 250);
          addWater(amt, today);
          records.push({
            id: makeId('act'),
            kind: 'water',
            date: today,
            amountMl: amt,
            summaryTitle: 'Air Putih Tercatat',
            summaryMeta: 'Hidrasi harian bertambah',
            metricBadge: `+${amt} ml`,
          });
        } else if (act.type === 'log_weight' && act.weightKg) {
          const kg = Number(Number(act.weightKg).toFixed(1));
          addWeightLog(kg, today);
          records.push({
            id: makeId('act'),
            kind: 'weight',
            summaryTitle: 'Berat Badan Diperbarui',
            summaryMeta: 'Tercatat di grafik progres',
            metricBadge: `${kg} kg`,
          });
        } else if (act.type === 'adjust_today_workout' && act.title) {
          const ex = Array.isArray(act.exercises) && act.exercises.length > 0
            ? act.exercises.map((e, idx) => ({ id: `ov_${today}_${idx}`, name: e.name, detail: e.detail }))
            : [{ id: `ov_${today}_0`, name: 'Jalan santai / Recovery', detail: '10 menit' }];
          mutate((prev) => ({
            ...prev,
            workoutOverrides: {
              ...prev.workoutOverrides,
              [today]: {
                date: today,
                title: act.title || 'Sesi Ringan',
                subtitle: act.subtitle || 'Disesuaikan oleh Coach AI',
                exercises: ex,
              },
            },
          }));
          records.push({
            id: makeId('act'),
            kind: 'plan',
            summaryTitle: `Jadwal Diubah: ${act.title}`,
            summaryMeta: act.subtitle || 'Cek tab Latihan',
            metricBadge: 'Aktif',
          });
        }
      }
      return records;
    },
    [addFoodLog, addWorkoutLog, addSleepLog, addWater, addWeightLog, mutate]
  );

  const undoCoachAction = useCallback(
    (record: CoachActionRecord) => {
      if (record.kind === 'food' && record.refId) deleteFoodLog(record.refId);
      else if (record.kind === 'workout' && record.refId) deleteWorkoutLog(record.refId);
      else if (record.kind === 'sleep' && record.refId) deleteSleepLog(record.refId);
      else if (record.kind === 'water' && record.amountMl) addWater(-record.amountMl, record.date);
      showToast('Catatan dibatalkan.');
    },
    [deleteFoodLog, deleteWorkoutLog, deleteSleepLog, addWater, showToast]
  );

  const setWeeklyReview = useCallback(
    (text: string) => {
      mutate((prev) => ({ ...prev, weeklyReview: { text, generatedAt: Date.now() } }));
    },
    [mutate]
  );

  const replaceAllState = useCallback((next: AppState) => {
    setState(next);
    setScreen(next.onboardingDone ? 'home' : 'onboarding');
  }, []);

  const syncNowGoogleDrive = useCallback(async () => {
    const token = getCachedGoogleToken();
    if (!token) {
      throw new Error('Belum login Google. Klik Login & Hubungkan Drive dulu.');
    }
    setSyncing(true);
    try {
      const remote = await pullStateFromDrive(token, state.gdrive.driveFileId);
      let nextState = state;
      let fileId = state.gdrive.driveFileId;
      if (remote) {
        fileId = remote.fileId;
        nextState = mergeStates(state, remote.state);
      }
      const pushedId = await pushStateToDrive(token, nextState, fileId);
      const finalized: AppState = {
        ...nextState,
        gdrive: {
          ...nextState.gdrive,
          driveFileId: pushedId,
          lastSyncedAt: Date.now(),
        },
      };
      setState(finalized);
      showToast('Sinkronisasi Google Drive berhasil!');
    } finally {
      setSyncing(false);
    }
  }, [state, showToast]);

  const signInAndSyncGoogleDrive = useCallback(
    async (interactive = true) => {
      setSyncing(true);
      try {
        const { token, email } = await requestGoogleAccessToken(state.gdrive.clientId, interactive);
        const remote = await pullStateFromDrive(token, state.gdrive.driveFileId);
        let nextState: AppState = {
          ...state,
          gdrive: { ...state.gdrive, userEmail: email || state.gdrive.userEmail, autoSync: true },
        };
        let fileId = state.gdrive.driveFileId;
        if (remote) {
          fileId = remote.fileId;
          nextState = mergeStates(nextState, remote.state);
        }
        const pushedId = await pushStateToDrive(token, nextState, fileId);
        setState({
          ...nextState,
          gdrive: {
            ...nextState.gdrive,
            userEmail: email || nextState.gdrive.userEmail,
            driveFileId: pushedId,
            autoSync: true,
            lastSyncedAt: Date.now(),
          },
        });
        showToast(email ? `Terhubung: ${email}` : 'Google Drive Auto-Sync aktif!');
      } finally {
        setSyncing(false);
      }
    },
    [state, showToast]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        loaded,
        screen,
        setScreen,
        coachDraft,
        setCoachDraft,
        toast,
        showToast,
        syncing,
        updateProfile,
        updateAi,
        updateGDrive,
        updateReminders,
        setPhase,
        addWater,
        toggleExercise,
        addFoodLog,
        deleteFoodLog,
        addWorkoutLog,
        deleteWorkoutLog,
        addSleepLog,
        deleteSleepLog,
        addWeightLog,
        appendChatMessage,
        applyCoachActions,
        undoCoachAction,
        setWeeklyReview,
        replaceAllState,
        signInAndSyncGoogleDrive,
        syncNowGoogleDrive,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
