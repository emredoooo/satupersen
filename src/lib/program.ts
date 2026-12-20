export interface ExerciseItem {
  id: string;
  name: string;
  detail: string;
}

export interface PhasePlan {
  phase: 1 | 2 | 3;
  badge: string;
  title: string;
  subtitle: string;
  durationMin: number;
  estCalories: number;
  exercises: ExerciseItem[];
}

export const PHASE_PLANS: Record<1 | 2 | 3, PhasePlan> = {
  1: {
    phase: 1,
    badge: 'Fase 1 • Fondasi (Mgg 1–4)',
    title: 'Walk-Run + Push-up & Squat',
    subtitle: '±30 menit • Tanpa alat • Ramah lutut',
    durationMin: 30,
    estCalories: 210,
    exercises: [
      { id: 'p1_warm', name: 'Pemanasan Dinamis', detail: '5 menit • Putar bahu, pinggul & engkel' },
      { id: 'p1_run', name: 'Walk-Run Interval', detail: '2 mnt jalan cepat / 1 mnt jog × 5 set' },
      { id: 'p1_push', name: 'Knee / Incline Push-up', detail: '3 set × 8 repetisi • Fokus tempo turun' },
      { id: 'p1_squat', name: 'Bodyweight Squat', detail: '3 set × 12 repetisi • Punggung lurus' },
      { id: 'p1_plank', name: 'Plank Core (Prep Pull-up)', detail: '3 set × 30 detik • Kunci otot perut' },
    ],
  },
  2: {
    phase: 2,
    badge: 'Fase 2 • Kapasitas (Mgg 5–12)',
    title: 'Jog 3K + Regular Push-up & Hang',
    subtitle: '±38 menit • Target stamina & tarik beban',
    durationMin: 38,
    estCalories: 310,
    exercises: [
      { id: 'p2_warm', name: 'Pemanasan & Mobility', detail: '5 menit • Hip opener & arm circles' },
      { id: 'p2_run', name: 'Jogging Santai (Zone 2)', detail: '20–25 menit nonstop (target 3K)' },
      { id: 'p2_push', name: 'Regular Push-up', detail: '3 set × 10–12 repetisi' },
      { id: 'p2_squat', name: 'Deep Squat / Split Squat', detail: '3 set × 15 repetisi' },
      { id: 'p2_pull', name: 'Dead Hang / Negative Pull-up', detail: '3 set × 20–30 detik (pakai pull-up bar)' },
    ],
  },
  3: {
    phase: 3,
    badge: 'Fase 3 • Rutinitas Pagi (Bln 4–6)',
    title: 'Lari 5K + Circuit Pagi Lengkap',
    subtitle: '±45 menit • Lari, Push-up, Pull-up & Squat',
    durationMin: 45,
    estCalories: 410,
    exercises: [
      { id: 'p3_warm', name: 'Pemanasan Dinamis', detail: '5 menit • Persiapan sendi & napas' },
      { id: 'p3_run', name: 'Lari Stabil 5K / 30 mnt', detail: 'Pace santai konsisten tanpa ngos-ngosan' },
      { id: 'p3_push', name: 'Push-up Reguler', detail: '4 set × 15 repetisi' },
      { id: 'p3_pull', name: 'Pull-up / Assisted Pull-up', detail: '3 set × 5–8 repetisi bersih' },
      { id: 'p3_squat', name: 'Bodyweight Squat / Tempo', detail: '4 set × 20 repetisi' },
    ],
  },
};

export const EXTRA_SPORTS = [
  { category: 'badminton' as const, label: 'Badminton', emoji: '🏸', defaultMin: 60, kcalPerMin: 6.5 },
  { category: 'sepeda' as const, label: 'Sepeda', emoji: '🚴', defaultMin: 45, kcalPerMin: 7.0 },
  { category: 'renang' as const, label: 'Renang', emoji: '🏊', defaultMin: 30, kcalPerMin: 8.0 },
  { category: 'jalan' as const, label: 'Jalan', emoji: '🚶', defaultMin: 30, kcalPerMin: 4.0 },
];
