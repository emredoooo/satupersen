import type { BasalTargets, UserProfile } from '../types/app';

export function calculateBasalTargets(profile: UserProfile): BasalTargets {
  const weight = Math.max(30, Number(profile.weightKg) || 70);
  const height = Math.max(120, Number(profile.heightCm) || 170);
  const age = Math.max(12, Number(profile.age) || 29);
  const activity = Number(profile.activityFactor) || 1.2;

  const rawBmr =
    profile.gender === 'male'
      ? 10 * weight + 6.25 * height - 5 * age + 5
      : 10 * weight + 6.25 * height - 5 * age - 161;
  const bmr = Math.round(rawBmr);
  const tdee = Math.round(bmr * activity);

  let calorieTarget = tdee;
  if (profile.goal === 'cut') {
    calorieTarget = Math.max(1200, Math.round((tdee - 300) / 50) * 50);
  } else if (profile.goal === 'gain') {
    calorieTarget = Math.round((tdee + 250) / 50) * 50;
  } else {
    calorieTarget = Math.round(tdee / 50) * 50;
  }

  const proteinFactor = profile.goal === 'cut' ? 1.5 : profile.goal === 'gain' ? 1.65 : 1.4;
  const proteinG = Math.round(Math.min(180, Math.max(60, weight * proteinFactor)));
  const fatG = Math.round((calorieTarget * 0.27) / 9);
  const carbsG = Math.max(60, Math.round((calorieTarget - proteinG * 4 - fatG * 9) / 4));
  const waterMl = Math.round((weight * 33) / 50) * 50;

  const hm = height / 100;
  const bmi = Number((weight / (hm * hm)).toFixed(1));
  let bmiCategory = 'Ideal';
  if (bmi < 18.5) bmiCategory = 'Kurus';
  else if (bmi < 25) bmiCategory = 'Ideal';
  else if (bmi < 27) bmiCategory = 'Sedikit Berlebih';
  else bmiCategory = 'Overweight';

  return { bmr, tdee, calorieTarget, proteinG, carbsG, fatG, waterMl, bmi, bmiCategory };
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function getLastNDaysISO(n: number): string[] {
  const result: string[] = [];
  const base = new Date();
  base.setHours(12, 0, 0, 0);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    result.push(`${y}-${m}-${day}`);
  }
  return result;
}

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const HARI_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatShortDay(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  return HARI[d.getDay()];
}

export function formatDayNumber(iso: string): string {
  return iso.slice(8, 10);
}

export function formatDateIndo(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  return `${HARI_FULL[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`;
}

export function formatNumberID(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatLitersID(ml: number): string {
  return (ml / 1000).toFixed(2).replace('.', ',');
}

export function calcSleepHours(bedTime: string, wakeTime: string): number {
  const [bh, bm] = bedTime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if ([bh, bm, wh, wm].some((v) => Number.isNaN(v))) return 0;
  let bedMin = bh * 60 + bm;
  let wakeMin = wh * 60 + wm;
  if (wakeMin <= bedMin) wakeMin += 24 * 60;
  return Number(((wakeMin - bedMin) / 60).toFixed(2));
}

export function formatHoursMinutes(hours: number): string {
  const totalMin = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}j ${String(m).padStart(2, '0')}m`;
}

export function bedTimeToMinutesFrom18(bedTime: string): number {
  const [h, m] = bedTime.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 360;
  let total = h * 60 + m;
  if (h < 12) total += 24 * 60; // 01:00 -> 25:00
  return total - 18 * 60; // 18:00 = 0, 21:30 = 210, 22:00 = 240, 00:00 = 360, 02:00 = 480
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTimestampHHMM(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function getDateISOFromTimestamp(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatChatDayLabel(iso: string): string {
  const today = getTodayISO();
  if (iso === today) return 'Hari Ini';
  const yDate = new Date();
  yDate.setHours(12, 0, 0, 0);
  yDate.setDate(yDate.getDate() - 1);
  const yesterday = getDateISOFromTimestamp(yDate.getTime());
  if (iso === yesterday) return 'Kemarin';
  const d = new Date(iso + 'T12:00:00');
  return `${HARI_FULL[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDurationSince(ts: number): string {
  const diffMs = Math.max(0, Date.now() - ts);
  const totalMin = Math.floor(diffMs / 60000);
  if (totalMin < 1) return 'Baru saja';
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}h ${hours}j`;
  if (hours > 0) return `${hours}j ${mins}m`;
  return `${mins} mnt`;
}
