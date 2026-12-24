import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  calcSleepHours,
  getNowTimeHHMM,
  getTodayISO,
  makeId,
} from '../lib/basal';
import {
  getValidGoogleToken,
  mergeStates,
  pullStateFromDrive,
  pushStateToDrive,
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
  HabitQuitConfig,
  NicotineLog,
  NicotineType,
  ReminderItem,
  ScreenId,
  SleepLog,
  ThemeMode,
  UserProfile,
  WorkoutLog,
} from '../types/app';

function applyDomTheme(mode: ThemeMode) {
  document.documentElement.dataset.theme = mode;
  try {
    localStorage.setItem('satu-persen-theme', mode);
  } catch {
    // ignore storage errors
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', mode === 'light' ? '#F4F7FB' : '#0B0F14');
  }
}

interface AppContextValue {
  state: AppState;
  loaded: boolean;
  screen: ScreenId;
  setScreen: (s: ScreenId) => void;
  coachDraft: string;
  setCoachDraft: (t: string) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  theme: ThemeMode;
  toggleTheme: (origin?: { x: number; y: number }) => void;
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
  updateHabitConfig: (patch: Partial<HabitQuitConfig>) => void;
  addNicotineLog: (type: NicotineType, count?: number, note?: string) => NicotineLog;
  deleteNicotineLog: (id: string) => void;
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
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('satu-persen-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const toastTimer = useRef<number | null>(null);
  const stateRef = useRef(state);
  const syncLockRef = useRef(false);

  stateRef.current = state;

  const toggleTheme = useCallback((origin?: { x: number; y: number }) => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    const x = origin?.x ?? window.innerWidth / 2;
    const y = origin?.y ?? window.innerHeight / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const commitTheme = () => {
      applyDomTheme(next);
      setTheme(next);
      setState((prev) => ({ ...prev, theme: next }));
    };

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
    };
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (docWithVT.startViewTransition && !prefersReduced) {
      const vt = docWithVT.startViewTransition(() => {
        commitTheme();
      });
      vt.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 540,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {});
    } else {
      document.documentElement.classList.add('theme-transitioning');
      commitTheme();
      window.setTimeout(() => {
        document.documentElement.classList.remove('theme-transitioning');
      }, 400);
    }
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    loadAppState().then((initial) => {
      setState(initial);
      const savedLocal = (() => {
        try {
          return localStorage.getItem('satu-persen-theme');
        } catch {
          return null;
        }
      })();
      const resolvedTheme: ThemeMode =
        savedLocal === 'light' || savedLocal === 'dark'
          ? savedLocal
          : initial.theme === 'light'
          ? 'light'
          : 'dark';
      applyDomTheme(resolvedTheme);
      setTheme(resolvedTheme);
      setScreen(initial.onboardingDone ? 'home' : 'onboarding');
      setLoaded(true);
    });
  }, []);

  // Persist every change locally (NEVER blind-push to Drive without PULL -> MERGE first!)
  useEffect(() => {
    if (!loaded) return;
    saveAppState(state);
  }, [state, loaded]);

  const mutate = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      return { ...next, updatedAt: Date.now() };
    });
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>, markOnboarded = false) => {
      const now = Date.now();
      mutate((prev) => ({
        ...prev,
        onboardingDone: markOnboarded ? true : prev.onboardingDone,
        profile: { ...prev.profile, ...patch },
        sectionUpdatedAt: { ...(prev.sectionUpdatedAt || {}), profile: now },
      }));
    },
    [mutate]
  );

  const updateAi = useCallback(
    (patch: Partial<AiConfig>) => {
      const now = Date.now();
      mutate((prev) => ({
        ...prev,
        ai: { ...prev.ai, ...patch },
        sectionUpdatedAt: { ...(prev.sectionUpdatedAt || {}), ai: now },
      }));
    },
    [mutate]
  );

  const updateGDrive = useCallback((patch: Partial<GDriveConfig>) => {
    setState((prev) => ({ ...prev, gdrive: { ...prev.gdrive, ...patch } }));
  }, []);

  const updateReminders = useCallback(
    (items: ReminderItem[]) => {
      const now = Date.now();
      mutate((prev) => ({
        ...prev,
        reminders: items,
        sectionUpdatedAt: { ...(prev.sectionUpdatedAt || {}), reminders: now },
      }));
    },
    [mutate]
  );

  const setPhase = useCallback(
    (phase: 1 | 2 | 3) => {
      const now = Date.now();
      mutate((prev) => ({
        ...prev,
        activePhase: phase,
        sectionUpdatedAt: { ...(prev.sectionUpdatedAt || {}), activePhase: now },
      }));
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

  const updateHabitConfig = useCallback(
    (patch: Partial<HabitQuitConfig>) => {
      const now = Date.now();
      mutate((prev) => ({
        ...prev,
        habitConfig: { ...prev.habitConfig, ...patch },
        sectionUpdatedAt: { ...(prev.sectionUpdatedAt || {}), habitConfig: now },
      }));
    },
    [mutate]
  );

  const addNicotineLog = useCallback(
    (type: NicotineType, count = 1, note?: string): NicotineLog => {
      const created: NicotineLog = {
        id: makeId('nic'),
        type,
        date: getTodayISO(),
        time: getNowTimeHHMM(),
        count: Math.max(1, Math.round(count)),
        note,
        createdAt: Date.now(),
      };
      mutate((prev) => ({
        ...prev,
        nicotineLogs: [...(prev.nicotineLogs || []), created],
      }));
      return created;
    },
    [mutate]
  );

  const deleteNicotineLog = useCallback(
    (id: string) => {
      mutate((prev) => ({
        ...prev,
        nicotineLogs: (prev.nicotineLogs || []).filter((n) => n.id !== id),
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
        } else if (act.type === 'log_nicotine' && act.nicotineType) {
          const logged = addNicotineLog(act.nicotineType, act.count || 1, act.note);
          const label =
            act.nicotineType === 'cigarette'
              ? 'Rokok Tercatat'
              : act.nicotineType === 'vape_cartridge'
              ? 'Ganti Cartridge Pod'
              : 'Sesi Vape / Pod';
          records.push({
            id: makeId('act'),
            kind: 'nicotine',
            refId: logged.id,
            summaryTitle: label,
            summaryMeta: `Jam ${logged.time}${act.note ? ` • ${act.note}` : ''}`,
            metricBadge: `+${logged.count}`,
          });
        }
      }
      return records;
    },
    [addFoodLog, addWorkoutLog, addSleepLog, addWater, addWeightLog, addNicotineLog, mutate]
  );

  const undoCoachAction = useCallback(
    (record: CoachActionRecord) => {
      if (record.kind === 'food' && record.refId) deleteFoodLog(record.refId);
      else if (record.kind === 'workout' && record.refId) deleteWorkoutLog(record.refId);
      else if (record.kind === 'sleep' && record.refId) deleteSleepLog(record.refId);
      else if (record.kind === 'nicotine' && record.refId) deleteNicotineLog(record.refId);
      else if (record.kind === 'water' && record.amountMl) addWater(-record.amountMl, record.date);
      showToast('Catatan dibatalkan.');
    },
    [deleteFoodLog, deleteWorkoutLog, deleteSleepLog, deleteNicotineLog, addWater, showToast]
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

  const runSafeTwoWaySync = useCallback(
    async (opts: { interactive: boolean; forceAccountPicker: boolean; silent: boolean }) => {
      if (syncLockRef.current) return;
      syncLockRef.current = true;
      if (!opts.silent) setSyncing(true);
      try {
        const snapshot = stateRef.current;
        const { token, email } = await getValidGoogleToken({
          clientId: snapshot.gdrive.clientId,
          savedEmail: snapshot.gdrive.userEmail,
          interactive: opts.interactive,
          forceAccountPicker: opts.forceAccountPicker,
        });

        // ALWAYS: PULL -> MERGE -> PUSH so older devices never overwrite newer data
        const remote = await pullStateFromDrive(token, snapshot.gdrive.driveFileId);
        const latestLocal = stateRef.current;
        let merged = latestLocal;
        let addedFromRemote = 0;
        let fileId = snapshot.gdrive.driveFileId;

        if (remote) {
          fileId = remote.fileId;
          const result = mergeStates(latestLocal, remote.state);
          merged = result.merged;
          addedFromRemote = result.addedFromRemote;
        }

        const finalizedBeforePush: AppState = {
          ...merged,
          gdrive: {
            ...merged.gdrive,
            userEmail: email || merged.gdrive.userEmail || snapshot.gdrive.userEmail,
            driveFileId: fileId,
            autoSync: opts.forceAccountPicker ? true : merged.gdrive.autoSync,
            lastSyncedAt: Date.now(),
          },
        };

        const pushedId = await pushStateToDrive(token, finalizedBeforePush, fileId);
        const finalized: AppState = {
          ...finalizedBeforePush,
          gdrive: {
            ...finalizedBeforePush.gdrive,
            driveFileId: pushedId,
            lastSyncedAt: Date.now(),
          },
        };
        setState(finalized);

        if (!opts.silent) {
          showToast(
            addedFromRemote > 0
              ? `Sinkron selesai • +${addedFromRemote} data baru dari Drive`
              : 'Sinkron selesai • Semua data sudah terbaru'
          );
        } else if (addedFromRemote > 0) {
          showToast(`Auto-sync: +${addedFromRemote} data baru ditarik dari Drive`);
        }
      } finally {
        syncLockRef.current = false;
        if (!opts.silent) setSyncing(false);
      }
    },
    [showToast]
  );

  const syncNowGoogleDrive = useCallback(async () => {
    await runSafeTwoWaySync({ interactive: true, forceAccountPicker: false, silent: false });
  }, [runSafeTwoWaySync]);

  const signInAndSyncGoogleDrive = useCallback(
    async (forceAccountPicker = true) => {
      await runSafeTwoWaySync({ interactive: true, forceAccountPicker, silent: false });
    },
    [runSafeTwoWaySync]
  );

  // Scheduled daily auto-sync (default 02:00) + catch-up when app opens after missed slot
  useEffect(() => {
    if (!loaded || !state.gdrive.autoSync || !state.gdrive.userEmail) return;

    const getLastSlotMs = (hhmm: string): number => {
      const [h, m] = (hhmm || '02:00').split(':').map(Number);
      const slot = new Date();
      slot.setHours(Number.isNaN(h) ? 2 : h, Number.isNaN(m) ? 0 : m, 0, 0);
      if (slot.getTime() > Date.now()) {
        slot.setDate(slot.getDate() - 1);
      }
      return slot.getTime();
    };

    const maybeAutoSync = () => {
      const cur = stateRef.current;
      if (!cur.gdrive.autoSync || !cur.gdrive.userEmail) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const lastSlot = getLastSlotMs(cur.gdrive.syncScheduleTime || '02:00');
      if ((cur.gdrive.lastSyncedAt || 0) < lastSlot) {
        runSafeTwoWaySync({ interactive: false, forceAccountPicker: false, silent: true }).catch(() => {
          // silently skip when token needs manual tap
        });
      }
    };

    maybeAutoSync();
    const timer = window.setInterval(maybeAutoSync, 60 * 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') maybeAutoSync();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loaded, state.gdrive.autoSync, state.gdrive.userEmail, state.gdrive.syncScheduleTime, runSafeTwoWaySync]);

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
        theme,
        toggleTheme,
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
        updateHabitConfig,
        addNicotineLog,
        deleteNicotineLog,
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
