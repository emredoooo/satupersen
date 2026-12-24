export type Gender = 'male' | 'female';
export type GoalType = 'cut' | 'maintain' | 'gain';
export type CoachTone = 'Santai' | 'Suportif & Tegas' | 'Tegas';
export type GeminiModel = string;
export type ThemeMode = 'dark' | 'light';
export type ScreenId = 'onboarding' | 'setup-ai' | 'home' | 'coach' | 'workout' | 'progress' | 'history' | 'settings';
export type VapeTrackMode = 'session' | 'cartridge' | 'both';
export type NicotineType = 'cigarette' | 'vape_session' | 'vape_cartridge';

export interface UserProfile {
  name: string;
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityFactor: number; // 1.2, 1.375, 1.55, 1.725
  goal: GoalType;
  targetBedTime: string; // "21:30"
  targetWakeTime: string; // "05:00"
  dinnerCutoffTime: string; // "19:30"
}

export interface BasalTargets {
  bmr: number;
  tdee: number;
  calorieTarget: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  bmi: number;
  bmiCategory: string;
}

export interface FoodLog {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  title: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: 'ai' | 'manual' | 'photo';
  createdAt: number;
}

export interface WorkoutLog {
  id: string;
  date: string;
  title: string;
  category: 'run-workout' | 'badminton' | 'sepeda' | 'renang' | 'jalan' | 'lainnya';
  durationMin: number;
  caloriesBurned: number;
  distanceKm?: number;
  notes?: string;
  createdAt: number;
}

export interface SleepLog {
  id: string;
  date: string; // wake-up date YYYY-MM-DD
  bedTime: string; // HH:mm
  wakeTime: string; // HH:mm
  durationHours: number;
  quality?: 'kurang' | 'cukup' | 'bagus';
  createdAt: number;
}

export interface WeightLog {
  id: string;
  date: string;
  weightKg: number;
  createdAt: number;
}

export interface HabitQuitConfig {
  smokeEnabled: boolean;
  vapeEnabled: boolean;
  vapeMode: VapeTrackMode;
  dailySmokeLimit: number;
  dailyVapeSessionLimit: number;
}

export interface NicotineLog {
  id: string;
  type: NicotineType;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  count: number;
  note?: string;
  createdAt: number;
}

export interface CoachActionRecord {
  id: string;
  kind: 'food' | 'workout' | 'sleep' | 'water' | 'weight' | 'plan' | 'nicotine';
  refId?: string;
  date?: string;
  amountMl?: number;
  summaryTitle: string;
  summaryMeta: string;
  metricBadge?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageDataUrl?: string;
  timestamp: number;
  actions?: CoachActionRecord[];
}

export interface ReminderItem {
  id: 'dinner' | 'sleep' | 'wake' | 'water';
  label: string;
  description: string;
  time: string; // HH:mm (for water, start hour or interval display)
  enabled: boolean;
}

export interface AiConfig {
  apiKey: string;
  model: GeminiModel;
  tone: CoachTone;
  lastTestedAt?: number;
}

export interface GDriveConfig {
  clientId: string;
  autoSync: boolean;
  syncScheduleTime?: string; // HH:mm, default "02:00"
  userEmail?: string;
  lastSyncedAt?: number;
  driveFileId?: string;
}

export interface SectionTimestamps {
  profile?: number;
  habitConfig?: number;
  reminders?: number;
  activePhase?: number;
  ai?: number;
}

export interface WorkoutOverride {
  date: string;
  title: string;
  subtitle: string;
  exercises: { id: string; name: string; detail: string }[];
}

export interface AppState {
  version: number;
  updatedAt: number;
  theme?: ThemeMode;
  sectionUpdatedAt?: SectionTimestamps;
  onboardingDone: boolean;
  profile: UserProfile;
  ai: AiConfig;
  gdrive: GDriveConfig;
  reminders: ReminderItem[];
  activePhase: 1 | 2 | 3;
  checkedExercises: Record<string, string[]>; // date -> exercise IDs
  workoutOverrides: Record<string, WorkoutOverride>;
  waterByDate: Record<string, number>; // date -> ml
  foodLogs: FoodLog[];
  workoutLogs: WorkoutLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  habitConfig: HabitQuitConfig;
  nicotineLogs: NicotineLog[];
  chatMessages: ChatMessage[];
  weeklyReview?: { text: string; generatedAt: number };
}
