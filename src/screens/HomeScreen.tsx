import { Camera, ChevronRight, Moon, Settings, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  calculateBasalTargets,
  formatDateIndo,
  formatDurationSince,
  formatHoursMinutes,
  formatLitersID,
  formatNumberID,
  getLastNDaysISO,
  getTodayISO,
} from '../lib/basal';
import { PHASE_PLANS } from '../lib/program';
import { ThemeToggleButton } from '../components/ThemeToggleButton';

export function HomeScreen() {
  const {
    state,
    setScreen,
    setCoachDraft,
    addWater,
    addNicotineLog,
    deleteNicotineLog,
    deleteFoodLog,
    deleteWorkoutLog,
    showToast,
  } = useApp();
  const [showLogs, setShowLogs] = useState(false);

  const today = getTodayISO();
  const targets = calculateBasalTargets(state.profile);
  const foodToday = state.foodLogs.filter((f) => f.date === today);
  const workoutsToday = state.workoutLogs.filter((w) => w.date === today);
  const sleepLatest = state.sleepLogs.slice().sort((a, b) => b.date.localeCompare(a.date))[0];

  const calIn = foodToday.reduce((s, f) => s + f.calories, 0);
  const protIn = foodToday.reduce((s, f) => s + f.proteinG, 0);
  const carbsIn = foodToday.reduce((s, f) => s + f.carbsG, 0);
  const fatIn = foodToday.reduce((s, f) => s + f.fatG, 0);
  const calRemaining = Math.max(0, targets.calorieTarget - calIn);
  const calPct = Math.min(1, calIn / Math.max(1, targets.calorieTarget));

  const waterToday = state.waterByDate[today] || 0;
  const waterPct = Math.min(100, Math.round((waterToday / Math.max(1, targets.waterMl)) * 100));

  const activeDates = new Set<string>([
    ...state.foodLogs.map((f) => f.date),
    ...state.workoutLogs.map((w) => w.date),
    ...state.sleepLogs.map((s) => s.date),
    ...Object.entries(state.waterByDate)
      .filter(([, ml]) => ml > 0)
      .map(([d]) => d),
  ]);
  const last14 = getLastNDaysISO(14).reverse();
  let streak = 0;
  for (const d of last14) {
    if (activeDates.has(d)) streak++;
    else if (d === today) continue;
    else break;
  }

  const planOverride = state.workoutOverrides[today];
  const basePlan = PHASE_PLANS[state.activePhase];
  const todayTitle = planOverride ? planOverride.title : basePlan.title;
  const todaySub = planOverride ? planOverride.subtitle : basePlan.subtitle;

  const hc = state.habitConfig;
  const showHabitCard = hc.smokeEnabled || hc.vapeEnabled;
  const showVapeSession = hc.vapeEnabled && (hc.vapeMode === 'session' || hc.vapeMode === 'both');
  const showVapeCartridge = hc.vapeEnabled && (hc.vapeMode === 'cartridge' || hc.vapeMode === 'both');
  const nicLogs = state.nicotineLogs || [];
  const nicToday = nicLogs.filter((n) => n.date === today);
  const cigToday = nicToday.filter((n) => n.type === 'cigarette').reduce((s, x) => s + x.count, 0);
  const vapeSessionToday = nicToday.filter((n) => n.type === 'vape_session').reduce((s, x) => s + x.count, 0);
  const lastUsage = nicLogs
    .filter((n) => (hc.smokeEnabled && n.type === 'cigarette') || (showVapeSession && n.type === 'vape_session'))
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  const lastCartridge = nicLogs
    .filter((n) => n.type === 'vape_cartridge')
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  const habitCardTitle =
    hc.smokeEnabled && hc.vapeEnabled
      ? 'Kurangi Rokok & Vape'
      : hc.smokeEnabled
      ? 'Kurangi Rokok'
      : 'Kurangi Vape / Pod';

  const ringCirc = 2 * Math.PI * 40;
  const ringOffset = ringCirc * (1 - calPct);

  return (
    <>
      <header className="app-header">
        <div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            {formatDateIndo(today)} • Satu Persen
          </div>
          <h1 className="h1" style={{ fontSize: 20, marginTop: 1 }}>
            Halo, {state.profile.name || 'Bro'}
          </h1>
        </div>
        <div className="row" style={{ gap: 7 }}>
          <span className="badge badge-amber">🔥 {streak} Hari</span>
          <div className="mobile-only">
            <ThemeToggleButton />
          </div>
          <button className="icon-btn mobile-only" onClick={() => setScreen('settings')} aria-label="Pengaturan">
            <Settings size={17} />
          </button>
        </div>
      </header>

      <div className="screen-scroll" style={{ paddingTop: 12 }}>
        {/* Desktop Top 4 KPI Tiles */}
        <div className="desk-only">
          <div className="desk-kpi-4">
            <div className="desk-kpi-tile">
              <span className="muted">Sisa Kalori</span>
              <div className="desk-kpi-big" style={{ color: calIn > targets.calorieTarget ? 'var(--rose)' : 'var(--amber)' }}>
                {formatNumberID(calRemaining)}
              </div>
              <span className="muted">dari {formatNumberID(targets.calorieTarget)} kkal ({formatNumberID(calIn)} masuk)</span>
            </div>

            <div className="desk-kpi-tile">
              <span className="muted">Protein Hari Ini</span>
              <div className="desk-kpi-big" style={{ color: 'var(--emerald)' }}>
                {protIn} g
              </div>
              <span className="muted">target {targets.proteinG}g ({Math.round((protIn / Math.max(1, targets.proteinG)) * 100)}%)</span>
            </div>

            <div className="desk-kpi-tile">
              <div className="between">
                <span className="muted">Air Putih</span>
                <button
                  className="badge badge-sky"
                  style={{ padding: '2px 8px', fontSize: 10 }}
                  onClick={() => {
                    addWater(250);
                    showToast('+250 ml air tercatat!');
                  }}
                >
                  +250ml
                </button>
              </div>
              <div className="desk-kpi-big" style={{ color: 'var(--sky)' }}>
                {formatLitersID(waterToday)} L
              </div>
              <span className="muted">target {formatLitersID(targets.waterMl)} L ({waterPct}%)</span>
            </div>

            <div className="desk-kpi-tile">
              <span className="muted">Tidur Terakhir</span>
              <div className="desk-kpi-big" style={{ color: 'var(--indigo)' }}>
                {sleepLatest ? formatHoursMinutes(sleepLatest.durationHours) : '-'}
              </div>
              <span className="muted">
                {sleepLatest ? `${sleepLatest.bedTime} → ${sleepLatest.wakeTime}` : 'Belum dicatat'}
              </span>
            </div>
          </div>
        </div>

        {/* Main Responsive Grid */}
        <div className="desk-grid-home">
          {/* LEFT COLUMN: Nutrition + Detailed Today Table */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <div className="card">
              <div className="between" style={{ marginBottom: 10 }}>
                <span className="h2">Asupan Hari Ini</span>
                <span className="muted">Target {formatNumberID(targets.calorieTarget)} kkal</span>
              </div>
              <div className="row" style={{ gap: 14 }}>
                <div style={{ width: 96, height: 96, position: 'relative', flexShrink: 0 }}>
                  <svg width="96" height="96" viewBox="0 0 96 96">
                    <circle cx="48" cy="48" r="40" fill="none" stroke="var(--bg-elevated)" strokeWidth="9" />
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      fill="none"
                      stroke={calIn > targets.calorieTarget ? '#F43F5E' : '#F59E0B'}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      transform="rotate(-90 48 48)"
                    />
                  </svg>
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.03em' }}>
                      {formatNumberID(calRemaining)}
                    </span>
                    <span style={{ fontSize: 9.5, color: 'var(--text-secondary)' }}>kkal sisa</span>
                  </div>
                </div>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div>
                    <div className="between" style={{ fontSize: 11, marginBottom: 3 }}>
                      <span style={{ fontWeight: 700, color: 'var(--emerald)' }}>Protein</span>
                      <span className="muted">{protIn} / {targets.proteinG}g</span>
                    </div>
                    <div className="prog-track">
                      <div className="prog-fill" style={{ width: `${Math.min(100, (protIn / targets.proteinG) * 100)}%`, background: 'var(--emerald)' }} />
                    </div>
                  </div>
                  <div>
                    <div className="between" style={{ fontSize: 11, marginBottom: 3 }}>
                      <span style={{ fontWeight: 600 }}>Karbo</span>
                      <span className="muted">{carbsIn} / {targets.carbsG}g</span>
                    </div>
                    <div className="prog-track">
                      <div className="prog-fill" style={{ width: `${Math.min(100, (carbsIn / targets.carbsG) * 100)}%`, background: 'var(--amber)' }} />
                    </div>
                  </div>
                  <div>
                    <div className="between" style={{ fontSize: 11, marginBottom: 3 }}>
                      <span style={{ fontWeight: 600 }}>Lemak</span>
                      <span className="muted">{fatIn} / {targets.fatG}g</span>
                    </div>
                    <div className="prog-track">
                      <div className="prog-fill" style={{ width: `${Math.min(100, (fatIn / targets.fatG) * 100)}%`, background: 'var(--indigo)' }} />
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid rgba(36,48,64,0.8)' }} className="between">
                <div style={{ flex: 1 }}>
                  <div className="between" style={{ fontSize: 11, marginBottom: 4 }}>
                    <span style={{ fontWeight: 700, color: 'var(--sky)' }}>💧 Air Putih</span>
                    <span style={{ fontWeight: 700 }}>
                      {formatLitersID(waterToday)} / {formatLitersID(targets.waterMl)} L
                    </span>
                  </div>
                  <div className="prog-track">
                    <div className="prog-fill" style={{ width: `${waterPct}%`, background: 'var(--sky)' }} />
                  </div>
                </div>
                <button
                  className="badge badge-sky"
                  style={{ padding: '6px 11px' }}
                  onClick={() => {
                    addWater(250);
                    showToast('+250 ml air tercatat!');
                  }}
                >
                  +250ml
                </button>
              </div>
            </div>

            {/* Desktop Detailed Today Table */}
            <div className="card desk-only">
              <div className="between" style={{ marginBottom: 8 }}>
                <span className="h2">Catatan Makanan & Olahraga Hari Ini</span>
                <button className="badge badge-emerald" onClick={() => setScreen('history')}>
                  Lihat Semua →
                </button>
              </div>
              {foodToday.length === 0 && workoutsToday.length === 0 ? (
                <div className="subtext" style={{ padding: '12px 0' }}>
                  Belum ada catatan makan atau olahraga hari ini. Gunakan panel <strong>Coach AI</strong> di kanan untuk mencatat cepat!
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Jam</th>
                        <th>Item</th>
                        <th>Kalori</th>
                        <th>Makro / Durasi</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {foodToday.map((f) => (
                        <tr key={f.id}>
                          <td className="muted" style={{ fontFamily: 'ui-monospace, monospace' }}>{f.time}</td>
                          <td style={{ fontWeight: 700 }}>{f.title}</td>
                          <td style={{ color: 'var(--amber)', fontWeight: 700 }}>{f.calories} kkal</td>
                          <td className="muted">P {f.proteinG}g • K {f.carbsG}g • L {f.fatG}g</td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => deleteFoodLog(f.id)}>
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {workoutsToday.map((w) => (
                        <tr key={w.id}>
                          <td className="muted">Sesi</td>
                          <td style={{ fontWeight: 700, color: 'var(--sky)' }}>{w.title}</td>
                          <td style={{ color: 'var(--emerald)', fontWeight: 700 }}>-{w.caloriesBurned} kkal</td>
                          <td className="muted">{w.durationMin} mnt{w.distanceKm ? ` • ${w.distanceKm} km` : ''}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => deleteWorkoutLog(w.id)}>
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Workout, Sleep, Optional Habit Tracker */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <div className="card card-emerald">
              <div className="between">
                <span className="badge badge-emerald">{planOverride ? 'Jadwal Disesuaikan AI' : basePlan.badge}</span>
                <span className="muted">{state.profile.targetWakeTime}</span>
              </div>
              <div style={{ fontSize: 15.5, fontWeight: 800, marginTop: 8, letterSpacing: '-0.02em' }}>
                {todayTitle}
              </div>
              <p className="subtext" style={{ fontSize: 11.8, marginTop: 3 }}>
                {workoutsToday.length > 0 ? `✓ ${workoutsToday.length} sesi tercatat hari ini` : todaySub}
              </p>
              <div className="grid-2" style={{ marginTop: 11 }}>
                <button className="btn btn-primary btn-sm" onClick={() => setScreen('workout')}>
                  Mulai Sesi
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setCoachDraft('Hari ini aku capek/sibuk, bisa sesuaikan latihan hari ini?');
                    setScreen('coach');
                  }}
                >
                  Ubah via AI
                </button>
              </div>
            </div>

            <div className="card card-indigo">
              <div className="between">
                <div className="row" style={{ gap: 7 }}>
                  <Moon size={16} color="#818CF8" />
                  <span style={{ fontSize: 12.5, fontWeight: 700 }}>Target Tidur Malam Ini</span>
                </div>
                <span className="badge badge-indigo">Batas makan {state.profile.dinnerCutoffTime}</span>
              </div>
              <div className="between" style={{ marginTop: 7 }}>
                <span style={{ fontSize: 17, fontWeight: 800, letterSpacing: '-0.02em' }}>
                  {state.profile.targetBedTime} → {state.profile.targetWakeTime}
                </span>
                {sleepLatest && (
                  <span style={{ fontSize: 11, color: 'var(--emerald)', fontWeight: 700 }}>
                    {formatHoursMinutes(sleepLatest.durationHours)}
                  </span>
                )}
              </div>
              <div className="muted" style={{ marginTop: 4 }}>
                {sleepLatest
                  ? `Terakhir: ${sleepLatest.bedTime} → ${sleepLatest.wakeTime} (${sleepLatest.date})`
                  : 'Belum ada log tidur — laporkan di Coach AI atau tab Progres.'}
              </div>
            </div>

            {showHabitCard && (
              <div className="card card-rose">
                <div className="between">
                  <span className="h2" style={{ fontSize: 13.5 }}>{habitCardTitle}</span>
                  <span className={`badge ${lastUsage ? 'badge-emerald' : 'badge-sky'}`}>
                    {lastUsage ? `Bebas ${formatDurationSince(lastUsage.createdAt)}` : 'Hari ini bersih ✨'}
                  </span>
                </div>

                <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  {hc.smokeEnabled && (
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, minWidth: 120 }}
                      onClick={() => {
                        const log = addNicotineLog('cigarette', 1);
                        showToast(`+1 Rokok tercatat jam ${log.time}`);
                      }}
                    >
                      <span>🚬 +1 Rokok</span>
                      <span style={{ color: cigToday > hc.dailySmokeLimit ? 'var(--rose)' : 'var(--amber)' }}>
                        {cigToday}/{hc.dailySmokeLimit}
                      </span>
                    </button>
                  )}
                  {showVapeSession && (
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, minWidth: 120 }}
                      onClick={() => {
                        const log = addNicotineLog('vape_session', 1);
                        showToast(`+1 Sesi Pod tercatat jam ${log.time}`);
                      }}
                    >
                      <span>💨 +1 Sesi Pod</span>
                      <span style={{ color: vapeSessionToday > hc.dailyVapeSessionLimit ? 'var(--rose)' : 'var(--sky)' }}>
                        {vapeSessionToday}/{hc.dailyVapeSessionLimit}
                      </span>
                    </button>
                  )}
                  {showVapeCartridge && (
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, minWidth: 140 }}
                      onClick={() => {
                        const log = addNicotineLog('vape_cartridge', 1);
                        showToast(`Ganti cartridge dicatat (${log.time})`);
                      }}
                    >
                      <span>🔋 Ganti Pod</span>
                      <span className="muted">
                        {lastCartridge ? formatDurationSince(lastCartridge.createdAt) : 'Baru'}
                      </span>
                    </button>
                  )}
                </div>

                {nicToday.length > 0 && (
                  <div className="time-chip-wrap">
                    {nicToday
                      .slice()
                      .sort((a, b) => b.createdAt - a.createdAt)
                      .map((n) => (
                        <button
                          key={n.id}
                          className="time-chip"
                          title="Tap untuk hapus"
                          onClick={() => {
                            deleteNicotineLog(n.id);
                            showToast('Log dihapus.');
                          }}
                        >
                          <span>{n.type === 'cigarette' ? '🚬' : n.type === 'vape_cartridge' ? '🔋' : '💨'}</span>
                          <span>{n.time}</span>
                          <span style={{ opacity: 0.6 }}>×</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Mobile-only Quick AI Banner */}
            <button className="quick-ai-banner mobile-only" onClick={() => setScreen('coach')}>
              <div className="row" style={{ gap: 10 }}>
                <div className="quick-ai-icon">
                  <Camera size={19} />
                </div>
                <div>
                  <div style={{ fontSize: 13.2, fontWeight: 800 }}>Foto Makanan / Cerita ke Coach</div>
                  <div style={{ fontSize: 11.2, color: 'var(--text-secondary)' }}>
                    {state.ai.apiKey
                      ? 'Ketik santai → Gemini catat kalori & olahraga'
                      : 'Isi Gemini API Key di Pengaturan untuk aktifkan AI'}
                  </div>
                </div>
              </div>
              <ChevronRight size={18} color="#22C55E" />
            </button>

            {/* Mobile-only Collapsible Today Logs */}
            {(foodToday.length > 0 || workoutsToday.length > 0) && (
              <div className="card mobile-only">
                <button className="between" style={{ width: '100%' }} onClick={() => setShowLogs((v) => !v)}>
                  <span className="h2" style={{ fontSize: 13.5 }}>
                    Catatan Hari Ini ({foodToday.length + workoutsToday.length})
                  </span>
                  <span className="muted">{showLogs ? 'Tutup' : 'Lihat'}</span>
                </button>
                {showLogs && (
                  <div style={{ marginTop: 10 }}>
                    {foodToday.map((f) => (
                      <div className="log-row" key={f.id}>
                        <div>
                          <div style={{ fontWeight: 700 }}>{f.title}</div>
                          <div className="muted">{f.time} • {f.calories} kkal • P {f.proteinG}g</div>
                        </div>
                        <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => deleteFoodLog(f.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                    {workoutsToday.map((w) => (
                      <div className="log-row" key={w.id}>
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--sky)' }}>{w.title}</div>
                          <div className="muted">{w.durationMin} mnt • ~{w.caloriesBurned} kkal</div>
                        </div>
                        <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={() => deleteWorkoutLog(w.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
