import {
  calculateBasalTargets,
  formatDateIndo,
  formatHoursMinutes,
  formatTimestampHHMM,
  getDateISOFromTimestamp,
  getLastNDaysISO,
  getNowTimeHHMM,
  getTodayISO,
} from './basal';
import type { AppState, GeminiModel, NicotineType } from '../types/app';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export interface GeminiModelOption {
  id: string;
  label: string;
}

export const DEFAULT_GEMINI_MODELS: GeminiModelOption[] = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Rekomendasi • Cepat & Foto)' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (Cerdas + Foto)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
];

export async function fetchAvailableGeminiModels(apiKey: string): Promise<GeminiModelOption[]> {
  const key = apiKey.trim();
  if (!key) return DEFAULT_GEMINI_MODELS;
  try {
    const res = await fetch(`${GEMINI_BASE}?key=${encodeURIComponent(key)}`);
    if (!res.ok) return DEFAULT_GEMINI_MODELS;
    const data = await res.json();
    const list: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }> =
      Array.isArray(data?.models) ? data.models : [];
    const options = list
      .filter(
        (m) =>
          typeof m.name === 'string' &&
          m.name.includes('gemini') &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
      )
      .map((m) => {
        const id = (m.name || '').replace(/^models\//, '');
        return { id, label: m.displayName ? `${m.displayName} (${id})` : id };
      });
    return options.length > 0 ? options : DEFAULT_GEMINI_MODELS;
  } catch {
    return DEFAULT_GEMINI_MODELS;
  }
}

export interface RawCoachAction {
  type: 'log_food' | 'log_workout' | 'log_sleep' | 'log_water' | 'log_weight' | 'adjust_today_workout' | 'log_nicotine';
  title?: string;
  calories?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  durationMin?: number;
  distanceKm?: number;
  caloriesBurned?: number;
  category?: 'run-workout' | 'badminton' | 'sepeda' | 'renang' | 'jalan' | 'lainnya';
  bedTime?: string;
  wakeTime?: string;
  amountMl?: number;
  weightKg?: number;
  subtitle?: string;
  exercises?: { name: string; detail: string }[];
  nicotineType?: NicotineType;
  count?: number;
  note?: string;
}

export interface CoachAiResponse {
  reply: string;
  actions: RawCoachAction[];
}

export async function compressImageToBase64(
  file: File,
  maxDim = 1024,
  quality = 0.78
): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  const dataUrlRaw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrlRaw;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');
  ctx.drawImage(img, 0, 0, w, h);

  const compressedUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = compressedUrl.split(',')[1] || '';
  return { base64, mimeType: 'image/jpeg', dataUrl: compressedUrl };
}

function buildSystemInstruction(state: AppState): string {
  const today = getTodayISO();
  const targets = calculateBasalTargets(state.profile);
  const foodToday = state.foodLogs.filter((f) => f.date === today);
  const calIn = foodToday.reduce((s, f) => s + f.calories, 0);
  const protIn = foodToday.reduce((s, f) => s + f.proteinG, 0);
  const waterIn = state.waterByDate[today] || 0;
  const workoutsToday = state.workoutLogs.filter((w) => w.date === today);
  const last7 = getLastNDaysISO(7);
  const recentSleep = state.sleepLogs.filter((s) => last7.includes(s.date));
  const avgSleep =
    recentSleep.length > 0
      ? formatHoursMinutes(recentSleep.reduce((s, x) => s + x.durationHours, 0) / recentSleep.length)
      : 'belum ada data';

  const toneGuide =
    state.ai.tone === 'Santai'
      ? 'Gaya bicara: santai, hangat, akrab seperti teman dekat (pakai "bro" secukupnya).'
      : state.ai.tone === 'Tegas'
      ? 'Gaya bicara: tegas, langsung ke inti, disiplin tinggi tapi tetap membangun.'
      : 'Gaya bicara: santai & suportif seperti teman, namun berani tegas jika user begadang, skip latihan, atau makan larut malam.';

  const nowTime = getNowTimeHHMM();
  const habitLines: string[] = [];
  const hc = state.habitConfig;
  if (hc?.smokeEnabled || hc?.vapeEnabled) {
    const nicToday = (state.nicotineLogs || []).filter((n) => n.date === today);
    const cigToday = nicToday.filter((n) => n.type === 'cigarette').reduce((a, b) => a + b.count, 0);
    const vapeToday = nicToday.filter((n) => n.type === 'vape_session').reduce((a, b) => a + b.count, 0);
    const parts: string[] = [];
    if (hc.smokeEnabled) parts.push(`Rokok hari ini: ${cigToday}/${hc.dailySmokeLimit} btg`);
    if (hc.vapeEnabled) parts.push(`Sesi pod hari ini: ${vapeToday}/${hc.dailyVapeSessionLimit} sesi (mode: ${hc.vapeMode})`);
    habitLines.push(`- Pelacak kurangi rokok/vape aktif: ${parts.join(' | ')}.`);
    habitLines.push('- Jika user melapor merokok/nge-pod/ganti cartridge, gunakan action: {"type":"log_nicotine","nicotineType":"cigarette|vape_session|vape_cartridge","count":1,"note":"opsional"}.');
  }

  return [
    'Kamu adalah "Coach Satu Persen", asisten hidup sehat pribadi berbahasa Indonesia di dalam aplikasi mobile offline-first.',
    toneGuide,
    'Jawab singkat, jelas, praktis (maksimal 2–4 kalimat untuk reply).',
    `Waktu saat ini: ${formatDateIndo(today)} (${today}) pukul ${nowTime}.`,
    'Setiap pesan user menyertakan penanda waktu [YYYY-MM-DD HH:mm]. Gunakan waktu ini sebagai acuan pasti ketika user mengirim foto makanan atau berkata "baru bangun", "barusan makan", "barusan ngerokok", dll. tanpa menyebut jam.',
    'Konteks pengguna hari ini:',
    `- Profil: ${state.profile.gender === 'male' ? 'Pria' : 'Wanita'}, ${state.profile.age} thn, TB ${state.profile.heightCm} cm, BB ${state.profile.weightKg} kg, tujuan: ${state.profile.goal}.`,
    `- BMR: ${targets.bmr} kkal | TDEE: ${targets.tdee} kkal | Target Harian: ${targets.calorieTarget} kkal | Protein: ${targets.proteinG}g | Air: ${targets.waterMl}ml.`,
    `- Target Tidur: ${state.profile.targetBedTime} → ${state.profile.targetWakeTime} | Batas makan malam: ${state.profile.dinnerCutoffTime}.`,
    `- Sudah tercatat hari ini: ${calIn} kkal, protein ${protIn}g, air ${waterIn}ml, latihan: ${workoutsToday.length} sesi. Rata-rata tidur 7 hari: ${avgSleep}.`,
    ...habitLines,
    'Kembalikan HANYA JSON valid (tanpa markdown fence) dengan struktur:',
    '{"reply":"pesan coach dalam bahasa Indonesia","actions":[...]}',
    'Gunakan actions bila user melaporkan aktivitas/makanan/foto/tidur/minum/berat/jadwal:',
    '- {"type":"log_food","title":"Nama makanan","calories":640,"proteinG":38,"carbsG":68,"fatG":21}',
    '- {"type":"log_workout","title":"Walk-Run 2.2 km","category":"run-workout","durationMin":20,"distanceKm":2.2,"caloriesBurned":190}',
    '- {"type":"log_sleep","bedTime":"21:45","wakeTime":"05:00"}',
    '- {"type":"log_water","amountMl":500}',
    '- {"type":"log_weight","weightKg":81.8}',
    '- {"type":"adjust_today_workout","title":"Stretch & Recovery 10 mnt","subtitle":"Jadwal disesuaikan karena lembur/capek","exercises":[{"name":"Jalan santai","detail":"10 menit"},{"name":"Peregangan punggung & bahu","detail":"5 menit"}]}',
    'Estimasi makanan Indonesia (warteg, ayam bakar, nasi, tempe, telur, kopi susu, ojol) secara realistis dan jujur.',
    'Jika user hanya bertanya tanpa melaporkan data baru, kembalikan "actions": [].',
  ].join('\n');
}

function parseAiJson(raw: string): CoachAiResponse {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed.reply === 'string') {
      return {
        reply: parsed.reply,
        actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      };
    }
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        if (parsed && typeof parsed.reply === 'string') {
          return {
            reply: parsed.reply,
            actions: Array.isArray(parsed.actions) ? parsed.actions : [],
          };
        }
      } catch {
        // fallback below
      }
    }
  }
  return { reply: cleaned || 'Siap bro, sudah aku terima!', actions: [] };
}

export async function testGeminiConnection(
  apiKey: string,
  model: GeminiModel
): Promise<{
  ok: boolean;
  latencyMs?: number;
  error?: string;
  availableModels?: GeminiModelOption[];
  suggestedModel?: string;
}> {
  const key = apiKey.trim();
  if (!key) return { ok: false, error: 'API Key masih kosong.' };
  const start = performance.now();
  try {
    const res = await fetch(`${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Balas hanya dengan kata: OK' }] }],
        generationConfig: { maxOutputTokens: 12 },
      }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const msg: string = errBody?.error?.message || `HTTP ${res.status}`;
      const lower = msg.toLowerCase();
      if (lower.includes('no longer available') || lower.includes('not found') || lower.includes('deprecated')) {
        const availableModels = await fetchAvailableGeminiModels(key);
        const mentioned = msg.match(/models\/(gemini-[a-z0-9.\-]+)/i)?.[1];
        const suggested =
          mentioned ||
          availableModels.find((m) => m.id === 'gemini-3.5-flash-lite')?.id ||
          availableModels.find((m) => m.id.includes('flash'))?.id ||
          availableModels[0]?.id;
        return { ok: false, error: msg, availableModels, suggestedModel: suggested };
      }
      return { ok: false, error: msg };
    }
    return { ok: true, latencyMs: Math.round(performance.now() - start) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Gagal terhubung ke Gemini.' };
  }
}

export async function sendCoachMessage(params: {
  apiKey: string;
  model: GeminiModel;
  text: string;
  imageBase64?: string;
  imageMimeType?: string;
  state: AppState;
}): Promise<CoachAiResponse> {
  const { apiKey, model, text, imageBase64, imageMimeType, state } = params;
  const key = apiKey.trim();
  if (!key) {
    throw new Error('Gemini API Key belum diisi. Buka Pengaturan atau Setup AI dulu ya.');
  }

  const parts: Array<Record<string, unknown>> = [];
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: imageMimeType || 'image/jpeg',
        data: imageBase64,
      },
    });
  }
  const nowStamp = `[${getTodayISO()} ${getNowTimeHHMM()}]`;
  parts.push({
    text: `${nowStamp} ${text.trim() || 'Tolong analisis foto makanan ini dan catat estimasi kalori serta makronya.'}`,
  });

  const history = state.chatMessages.slice(-6).map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [
      {
        text:
          m.role === 'user'
            ? `[${getDateISOFromTimestamp(m.timestamp)} ${formatTimestampHHMM(m.timestamp)}] ${m.text}`
            : m.text,
      },
    ],
  }));

  const res = await fetch(`${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: buildSystemInstruction(state) }] },
      contents: [...history, { role: 'user', parts }],
      generationConfig: {
        temperature: 0.6,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(errBody?.error?.message || `Gagal memanggil Gemini (HTTP ${res.status})`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseAiJson(rawText);
}

export async function requestWeeklyReview(params: {
  apiKey: string;
  model: GeminiModel;
  state: AppState;
}): Promise<string> {
  const { apiKey, model, state } = params;
  const last7 = getLastNDaysISO(7);
  const wLogs = state.weightLogs.filter((w) => last7.includes(w.date));
  const sLogs = state.sleepLogs.filter((s) => last7.includes(s.date));
  const wkLogs = state.workoutLogs.filter((w) => last7.includes(w.date));
  const fLogs = state.foodLogs.filter((f) => last7.includes(f.date));

  const latestWeight = state.weightLogs.length > 0 ? state.weightLogs[state.weightLogs.length - 1].weightKg : state.profile.weightKg;
  const prompt = [
    'Buat evaluasi mingguan singkat (maksimal 3 kalimat hangat & praktis dalam bahasa Indonesia) untuk user aplikasi Satu Persen.',
    `Data 7 hari terakhir: berat tercatat ${wLogs.length}x (terakhir ${latestWeight} kg), tidur tercatat ${sLogs.length} malam (rata ${sLogs.length ? (sLogs.reduce((a, b) => a + b.durationHours, 0) / sLogs.length).toFixed(1) : '-'} jam), latihan ${wkLogs.length} sesi, log makan ${fLogs.length}x.`,
    `Target tidur ${state.profile.targetBedTime} → ${state.profile.targetWakeTime}, gaya coach: ${state.ai.tone}.`,
    'Balas teks biasa saja tanpa JSON dan tanpa markdown.',
  ].join('\n');

  const res = await fetch(`${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 220 },
    }),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(errBody?.error?.message || `HTTP ${res.status}`);
  }
  const data = await res.json();
  return (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
}
