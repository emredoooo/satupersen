import { Capacitor } from '@capacitor/core';
import { ChevronLeft, Cloud, Download, Heart, RefreshCw, Upload } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { calculateBasalTargets, formatNumberID } from '../lib/basal';
import { scheduleLocalReminders } from '../lib/notifications';
import { exportBackupJson, parseAndValidateBackup } from '../lib/storage';
import type { CoachTone, VapeTrackMode } from '../types/app';
import { ThemeToggleButton } from '../components/ThemeToggleButton';

export function SettingsScreen() {
  const {
    state,
    setScreen,
    updateAi,
    updateGDrive,
    updateReminders,
    updateHabitConfig,
    replaceAllState,
    signInAndSyncGoogleDrive,
    syncNowGoogleDrive,
    syncing,
    showToast,
  } = useApp();

  const [clientId, setClientId] = useState(state.gdrive.clientId);
  const importRef = useRef<HTMLInputElement>(null);
  const targets = calculateBasalTargets(state.profile);
  const isNative = Capacitor.isNativePlatform();

  const handleToggleReminder = (id: string) => {
    const next = state.reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    updateReminders(next);
  };

  const handleTimeChange = (id: string, time: string) => {
    const next = state.reminders.map((r) => (r.id === id ? { ...r, time } : r));
    updateReminders(next);
  };

  const handleApplyReminders = async () => {
    const res = await scheduleLocalReminders(state.reminders);
    showToast(res.message);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseAndValidateBackup(text);
      replaceAllState(restored);
      showToast('Backup berhasil dipulihkan!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'File backup gagal dibaca.');
    }
    e.target.value = '';
  };

  const handleGoogleLogin = async () => {
    updateGDrive({ clientId: clientId.trim() });
    try {
      await signInAndSyncGoogleDrive(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login Google gagal.');
    }
  };

  const handleSyncNow = async () => {
    try {
      await syncNowGoogleDrive();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync Drive gagal.');
    }
  };

  const maskedKey = state.ai.apiKey
    ? `${state.ai.apiKey.slice(0, 6)}••••••••••${state.ai.apiKey.slice(-4)}`
    : 'Belum diatur';

  return (
    <>
      <header className="app-header">
        <div className="row" style={{ gap: 9 }}>
          <button className="icon-btn" onClick={() => setScreen('home')} aria-label="Kembali">
            <ChevronLeft size={18} />
          </button>
          <h1 className="h1" style={{ fontSize: 19 }}>Pengaturan</h1>
        </div>
        <span className="badge badge-emerald">Lokal v1.0</span>
      </header>

      <div className="screen-scroll" style={{ paddingTop: 12 }}>
        <div className="desk-grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
        {/* Profil Basal */}
        <div className="card">
          <div className="between">
            <div>
              <div className="h2">Profil & Target Basal</div>
              <div className="subtext" style={{ fontSize: 11.8, marginTop: 2 }}>
                {state.profile.gender === 'male' ? 'Pria' : 'Wanita'} • {state.profile.age} thn • {state.profile.heightCm} cm • {state.profile.weightKg} kg
              </div>
              <div className="muted" style={{ marginTop: 2 }}>
                BMR {formatNumberID(targets.bmr)} • Target {formatNumberID(targets.calorieTarget)} kkal • P {targets.proteinG}g
              </div>
            </div>
            <button className="btn btn-secondary btn-sm" style={{ width: 'auto' }} onClick={() => setScreen('onboarding')}>
              Ubah
            </button>
          </div>
        </div>

        {/* Gemini BYOK */}
        <div className="card">
          <div className="between" style={{ marginBottom: 4 }}>
            <span className="h2">Otak Gemini AI (BYOK)</span>
            <span className={`badge ${state.ai.apiKey ? 'badge-emerald' : 'badge-amber'}`}>
              {state.ai.apiKey ? 'Aktif' : 'Kosong'}
            </span>
          </div>
          <div className="muted">{maskedKey} • {state.ai.model}</div>
          <div className="grid-2" style={{ marginTop: 10 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setScreen('setup-ai')}>
              Ganti API Key
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                navigator.clipboard?.writeText('Setiap pengguna Satu Persen memakai Gemini API Key gratis miliknya sendiri di aistudio.google.com/apikey. Data 100% terpisah & privat.');
                showToast('Info panduan untuk teman disalin!');
              }}
            >
              Info Share Teman
            </button>
          </div>
        </div>

        {/* Gaya Coach */}
        <div className="card">
          <div className="between" style={{ marginBottom: 10 }}>
            <div>
              <div className="h2">Tampilan Aplikasi</div>
              <div className="muted">Night Mode nyaman malam, Light Mode segar siang</div>
            </div>
            <ThemeToggleButton />
          </div>
          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
            <div className="h2" style={{ marginBottom: 8 }}>Gaya Komunikasi Coach AI</div>
          <div className="seg-control">
            {(['Santai', 'Suportif & Tegas', 'Tegas'] as CoachTone[]).map((tone) => (
              <button
                key={tone}
                className={`seg-btn ${state.ai.tone === tone ? 'active' : ''}`}
                onClick={() => {
                  updateAi({ tone });
                  showToast(`Gaya Coach diubah: ${tone}`);
                }}
              >
                {tone}
              </button>
            ))}
          </div>
          </div>
        </div>

        {/* Pengingat Lokal */}
        <div className="card">
          <div className="between" style={{ marginBottom: 8 }}>
            <span className="h2">Pengingat Lokal</span>
            <span className="muted">Tanpa Server</span>
          </div>
          {state.reminders.map((r) => (
            <div className="reminder-row" key={r.id}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12.2, fontWeight: 700 }}>{r.label}</div>
                <div className="muted">{r.description}</div>
              </div>
              <input
                type="time"
                value={r.time}
                onChange={(e) => handleTimeChange(r.id, e.target.value)}
                style={{
                  background: 'var(--bg-surface-alt)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  padding: '4px 6px',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              />
              <button className={`toggle ${r.enabled ? 'on' : ''}`} onClick={() => handleToggleReminder(r.id)} />
            </div>
          ))}
          <button className="btn btn-secondary btn-sm" style={{ marginTop: 10 }} onClick={handleApplyReminders}>
            Terapkan Jadwal Notifikasi
          </button>
        </div>

        {/* Pelacak Opsional: Kurangi Rokok & Vape */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="between">
            <span className="h2">Kurangi Rokok & Vape</span>
            <span className="muted">Opsional</span>
          </div>

          <div className="reminder-row" style={{ paddingTop: 0 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12.2, fontWeight: 700 }}>Pelacak Rokok</div>
              <div className="muted">Hitung batang & jam merokok</div>
            </div>
            <button
              className={`toggle ${state.habitConfig.smokeEnabled ? 'on' : ''}`}
              onClick={() => updateHabitConfig({ smokeEnabled: !state.habitConfig.smokeEnabled })}
            />
          </div>

          {state.habitConfig.smokeEnabled && (
            <div className="between" style={{ paddingLeft: 4 }}>
              <span className="subtext" style={{ fontSize: 11.8 }}>Target maks/hari (batang)</span>
              <input
                type="number"
                min={0}
                max={60}
                className="input-box"
                value={state.habitConfig.dailySmokeLimit}
                onChange={(e) => updateHabitConfig({ dailySmokeLimit: Math.max(0, Number(e.target.value) || 0) })}
                style={{ width: 76, padding: '6px 10px', textAlign: 'center', fontSize: 12.5 }}
              />
            </div>
          )}

          <div className="reminder-row" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12.2, fontWeight: 700 }}>Pelacak Vape / Pod</div>
              <div className="muted">Pilih cara ukur sesuai kebiasaanmu</div>
            </div>
            <button
              className={`toggle ${state.habitConfig.vapeEnabled ? 'on' : ''}`}
              onClick={() => updateHabitConfig({ vapeEnabled: !state.habitConfig.vapeEnabled })}
            />
          </div>

          {state.habitConfig.vapeEnabled && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div className="seg-control">
                {([
                  { id: 'session', label: 'Sesi Pod' },
                  { id: 'cartridge', label: 'Cartridge' },
                  { id: 'both', label: 'Keduanya' },
                ] as { id: VapeTrackMode; label: string }[]).map((opt) => (
                  <button
                    key={opt.id}
                    className={`seg-btn ${state.habitConfig.vapeMode === opt.id ? 'active' : ''}`}
                    onClick={() => updateHabitConfig({ vapeMode: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {(state.habitConfig.vapeMode === 'session' || state.habitConfig.vapeMode === 'both') && (
                <div className="between" style={{ paddingLeft: 4 }}>
                  <span className="subtext" style={{ fontSize: 11.8 }}>Target maks sesi/hari</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    className="input-box"
                    value={state.habitConfig.dailyVapeSessionLimit}
                    onChange={(e) => updateHabitConfig({ dailyVapeSessionLimit: Math.max(0, Number(e.target.value) || 0) })}
                    style={{ width: 76, padding: '6px 10px', textAlign: 'center', fontSize: 12.5 }}
                  />
                </div>
              )}
              <div className="muted" style={{ fontSize: 10.8 }}>
                {state.habitConfig.vapeMode === 'session'
                  ? '1 sesi pod ≈ 10 puff setiap kali mengambil pod.'
                  : state.habitConfig.vapeMode === 'cartridge'
                  ? 'Catat tanggal ganti cartridge/refill untuk memantau ketahanan.'
                  : 'Lacak sesi harian (jam pemicu) sekaligus ketahanan cartridge/refill.'}
              </div>
            </div>
          )}
        </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
        {/* Google Drive Auto-Sync & Backup */}
        <div className="card card-emerald" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div className="between">
            <div className="row" style={{ gap: 7 }}>
              <Cloud size={16} color="#22C55E" />
              <span className="h2">Auto-Sync Google Drive</span>
            </div>
            <span className={`badge ${state.gdrive.userEmail ? 'badge-emerald' : 'badge-sky'}`}>
              {state.gdrive.userEmail ? 'Terhubung' : isNative ? 'Native Android' : 'Opsional'}
            </span>
          </div>

          <p className="muted" style={{ color: 'var(--text-secondary)' }}>
            {isNative
              ? 'Klik Login Google untuk memilih akun Google langsung dari HP ini (tanpa membuka Chrome) agar data tersinkron lewat appDataFolder pribadi.'
              : 'Login dengan akun Google yang sama di HP & Laptop agar backup otomatis tersinkron lewat folder pribadi appDataFolder.'}
          </p>

          {!isNative && (
            <div>
              <label className="input-label" htmlFor="gClientId">Google OAuth Client ID (Web)</label>
              <input
                id="gClientId"
                className="input-box"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                onBlur={() => updateGDrive({ clientId: clientId.trim() })}
                placeholder="xxxx.apps.googleusercontent.com"
                style={{ fontSize: 11.5 }}
              />
            </div>
          )}

          {state.gdrive.userEmail && (
            <div className="muted" style={{ color: 'var(--emerald)' }}>
              Akun: {state.gdrive.userEmail}
              {state.gdrive.lastSyncedAt
                ? ` • Terakhir: ${new Date(state.gdrive.lastSyncedAt).toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : ''}
            </div>
          )}

          <div className="reminder-row" style={{ padding: '6px 0 4px', borderBottom: 'none' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>Auto-Sync Harian</div>
              <div className="muted" style={{ fontSize: 10.6 }}>
                PULL → MERGE → PUSH anti-nimpa (jalan saat dibuka jika terlewat)
              </div>
            </div>
            <input
              type="time"
              value={state.gdrive.syncScheduleTime || '02:00'}
              onChange={(e) => updateGDrive({ syncScheduleTime: e.target.value })}
              style={{
                background: 'var(--bg-surface-alt)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
                padding: '4px 6px',
                fontSize: 11.5,
                fontWeight: 700,
              }}
            />
            <button
              className={`toggle ${state.gdrive.autoSync ? 'on' : ''}`}
              onClick={() => updateGDrive({ autoSync: !state.gdrive.autoSync })}
            />
          </div>

          {state.gdrive.userEmail ? (
            <div className="grid-2">
              <button className="btn btn-primary btn-sm" onClick={handleSyncNow} disabled={syncing}>
                <RefreshCw size={14} /> {syncing ? 'Sinkron...' : 'Sync Sekarang'}
              </button>
              <button className="btn btn-secondary btn-sm" onClick={handleGoogleLogin} disabled={syncing}>
                Ganti Akun
              </button>
            </div>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={handleGoogleLogin} disabled={syncing}>
              {syncing ? 'Memproses...' : 'Login Google & Sinkron'}
            </button>
          )}

          <div style={{ paddingTop: 6, borderTop: '1px solid rgba(34,197,94,0.2)' }}>
            <div className="muted" style={{ marginBottom: 7 }}>Cadangan file manual (tanpa login Google):</div>
            <div className="grid-2">
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  exportBackupJson(state);
                  showToast('File backup .json diunduh!');
                }}
              >
                <Download size={14} /> Export .json
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => importRef.current?.click()}>
                <Upload size={14} /> Import .json
              </button>
              <input ref={importRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={handleImport} />
            </div>
          </div>
        </div>

        {/* Kredit & Dukungan */}
        <div
          className="card"
          style={{
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            background: 'rgba(19, 26, 34, 0.72)',
          }}
        >
          <div className="row" style={{ gap: 7 }}>
            <div className="logo-badge" style={{ width: 22, height: 22, fontSize: 9.5, borderRadius: 7 }}>1%</div>
            <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '-0.01em' }}>
              SatuPersen <span style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>by mas eM</span>
            </span>
          </div>
          <div className="muted">1% lebih baik setiap hari • Offline-first & Privat</div>
          <a
            href="https://sociabuzz.com/emredoooo/donate"
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
            style={{ textDecoration: 'none', marginTop: 8, width: 'auto', padding: '7px 14px' }}
          >
            <Heart size={13} color="#F43F5E" />
            <span>Dukung di Sociabuzz</span>
          </a>
          <div className="muted" style={{ fontSize: 10.5, marginTop: 2 }}>
            sociabuzz.com/emredoooo/donate
          </div>
        </div>
          </div>
        </div>
      </div>
    </>
  );
}
