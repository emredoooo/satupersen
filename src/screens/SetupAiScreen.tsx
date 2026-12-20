import { ChevronLeft, Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  DEFAULT_GEMINI_MODELS,
  fetchAvailableGeminiModels,
  testGeminiConnection,
  type GeminiModelOption,
} from '../lib/gemini';
import { scheduleLocalReminders } from '../lib/notifications';
import type { GeminiModel } from '../types/app';

export function SetupAiScreen() {
  const { state, updateAi, updateProfile, updateReminders, setScreen, showToast } = useApp();
  const [apiKey, setApiKey] = useState(state.ai.apiKey);
  const [model, setModel] = useState<GeminiModel>(state.ai.model);
  const [modelOptions, setModelOptions] = useState<GeminiModelOption[]>(() => {
    const exists = DEFAULT_GEMINI_MODELS.some((m) => m.id === state.ai.model);
    return exists ? DEFAULT_GEMINI_MODELS : [{ id: state.ai.model, label: state.ai.model }, ...DEFAULT_GEMINI_MODELS];
  });
  const [showKey, setShowKey] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testState, setTestState] = useState<'idle' | 'ok' | 'err'>(state.ai.lastTestedAt ? 'ok' : 'idle');
  const [testMsg, setTestMsg] = useState('');

  const handleTest = async () => {
    setTesting(true);
    setTestMsg('');
    const cleanKey = apiKey.trim();
    const res = await testGeminiConnection(cleanKey, model);

    // Populate dropdown with live models available to this API key
    const liveModels = res.availableModels || (await fetchAvailableGeminiModels(cleanKey));
    if (liveModels.length > 0) {
      setModelOptions(liveModels);
    }

    if (res.ok) {
      setTesting(false);
      setTestState('ok');
      setTestMsg(`Terhubung (${res.latencyMs} ms) • ${model}`);
      updateAi({ apiKey: cleanKey, model, lastTestedAt: Date.now() });
      showToast('Koneksi Gemini API berhasil!');
      return;
    }

    // Auto-switch once if current model was retired and Google suggested a replacement
    if (res.suggestedModel && res.suggestedModel !== model) {
      const nextModel = res.suggestedModel;
      setModel(nextModel);
      const retry = await testGeminiConnection(cleanKey, nextModel);
      setTesting(false);
      if (retry.ok) {
        setTestState('ok');
        setTestMsg(`Auto-pindah ke ${nextModel} & terhubung (${retry.latencyMs} ms)!`);
        updateAi({ apiKey: cleanKey, model: nextModel, lastTestedAt: Date.now() });
        showToast(`Terhubung otomatis dengan ${nextModel}!`);
        return;
      }
      setTestState('err');
      setTestMsg(retry.error || res.error || 'Gagal terhubung.');
      return;
    }

    setTesting(false);
    setTestState('err');
    setTestMsg(res.error || 'Gagal terhubung.');
  };

  const toggleReminder = (id: string) => {
    const next = state.reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    updateReminders(next);
  };

  const handleStart = async () => {
    updateAi({ apiKey: apiKey.trim(), model });
    updateProfile({}, true);
    await scheduleLocalReminders(state.reminders).catch(() => {});
    setScreen('home');
    showToast('Selamat datang di Satu Persen! 🔥');
  };

  return (
    <div className="screen-scroll">
      <div className="between" style={{ paddingTop: 4 }}>
        <button className="icon-btn" onClick={() => setScreen(state.onboardingDone ? 'settings' : 'onboarding')} aria-label="Kembali">
          <ChevronLeft size={18} />
        </button>
        <span className="muted" style={{ fontWeight: 600 }}>
          {state.onboardingDone ? 'Pengaturan Gemini AI' : 'Langkah 2 dari 2'}
        </span>
      </div>

      {!state.onboardingDone && (
        <div className="step-bar">
          <div className="step-seg done" />
          <div className="step-seg done" />
        </div>
      )}

      <div>
        <h1 className="h1">Otak AI Pribadimu</h1>
        <p className="subtext" style={{ marginTop: 4 }}>
          Tempel Gemini API Key gratis milikmu sendiri (BYOK). Tanpa server, privat & aman kalau APK dibagikan ke teman.
        </p>
      </div>

      <div className="card card-sky row" style={{ alignItems: 'flex-start' }}>
        <div style={{ width: 34, height: 34, borderRadius: 10, background: 'var(--sky-soft)', color: 'var(--sky)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Lock size={16} />
        </div>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 700 }}>100% Lokal & Terpisah</div>
          <div className="subtext" style={{ fontSize: 11.5 }}>
            API Key hanya tersimpan di perangkat ini. Kuota dan riwayat kesehatanmu tidak tercampur dengan siapa pun.
          </div>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="between">
          <label className="input-label" style={{ margin: 0 }} htmlFor="keyInp">Gemini API Key</label>
          {testState === 'ok' && <span className="badge badge-emerald">✓ Terhubung</span>}
          {testState === 'err' && <span className="badge badge-rose">Periksa Key</span>}
        </div>

        <div className="row" style={{ gap: 6 }}>
          <input
            id="keyInp"
            type={showKey ? 'text' : 'password'}
            className="input-box"
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              setTestState('idle');
            }}
            placeholder="AIzaSy..."
            style={{ fontSize: 12.5 }}
          />
          <button className="icon-btn" onClick={() => setShowKey((v) => !v)} aria-label="Tampilkan key">
            {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <div>
          <label className="input-label" htmlFor="modelSel">Model Gemini</label>
          <select
            id="modelSel"
            className="input-box"
            value={model}
            onChange={(e) => setModel(e.target.value as GeminiModel)}
          >
            {modelOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {testMsg && (
          <div className="subtext" style={{ fontSize: 11.5, color: testState === 'ok' ? 'var(--emerald)' : 'var(--rose)' }}>
            {testMsg}
          </div>
        )}

        <div className="grid-2">
          <button className="btn btn-secondary btn-sm" onClick={handleTest} disabled={testing}>
            {testing ? 'Menguji...' : 'Tes Koneksi'}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowGuide((v) => !v)}>
            Panduan Buat Key
          </button>
        </div>

        {showGuide && (
          <div style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 12, fontSize: 11.8, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 4 }}>
              Cara Buat Gemini API Key Gratis (±2 menit):
            </strong>
            <ol style={{ paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <li>Buka <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" style={{ color: 'var(--sky)' }}>aistudio.google.com/apikey</a> & login Google.</li>
              <li>Klik tombol <strong>Create API key</strong>.</li>
              <li>Copy kodenya (berawalan <code>AIza...</code>) lalu tempel di atas.</li>
              <li>Klik <strong>Tes Koneksi</strong> untuk memastikan aktif.</li>
            </ol>
          </div>
        )}
      </div>

      {!state.onboardingDone && (
        <div className="card">
          <div className="between" style={{ marginBottom: 8 }}>
            <span className="h2">Pengingat Lokal Harian</span>
            <span className="muted">Offline</span>
          </div>
          {state.reminders.slice(0, 3).map((r) => (
            <div className="reminder-row" key={r.id}>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>{r.label}</div>
                <div className="muted">{r.time} • {r.description}</div>
              </div>
              <button className={`toggle ${r.enabled ? 'on' : ''}`} onClick={() => toggleReminder(r.id)} />
            </div>
          ))}
        </div>
      )}

      <button className="btn btn-primary" onClick={handleStart}>
        {state.onboardingDone ? 'Simpan Pengaturan AI' : 'Mulai Hari Pertama 1%'}
      </button>

      {!state.onboardingDone && (
        <button className="btn btn-ghost" onClick={handleStart}>
          Lewati API Key dulu (bisa diisi nanti di Pengaturan)
        </button>
      )}
    </div>
  );
}
