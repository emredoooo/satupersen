import { Plus, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  bedTimeToMinutesFrom18,
  calculateBasalTargets,
  formatHoursMinutes,
  formatNumberID,
  formatShortDay,
  getLastNDaysISO,
  getTodayISO,
} from '../lib/basal';
import { requestWeeklyReview } from '../lib/gemini';

type RangeKey = '7d' | '30d' | '3m';

export function ProgressScreen() {
  const { state, addWeightLog, addSleepLog, addNicotineLog, setWeeklyReview, setScreen, showToast } = useApp();
  const [range, setRange] = useState<RangeKey>('7d');
  const [modal, setModal] = useState<'none' | 'weight' | 'sleep'>('none');
  const [weightInp, setWeightInp] = useState(String(state.profile.weightKg));
  const [bedInp, setBedInp] = useState(state.profile.targetBedTime);
  const [wakeInp, setWakeInp] = useState(state.profile.targetWakeTime);
  const [reviewLoading, setReviewLoading] = useState(false);

  const dayCount = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const days = getLastNDaysISO(dayCount);

  const wLogs = state.weightLogs.filter((w) => days.includes(w.date)).sort((a, b) => a.date.localeCompare(b.date));
  const latestWeight = state.weightLogs.slice().sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg ?? state.profile.weightKg;
  const startWeight = wLogs[0]?.weightKg ?? latestWeight;
  const weightDelta = Number((latestWeight - startWeight).toFixed(1));

  const sLogs = state.sleepLogs.filter((s) => days.includes(s.date));
  const avgSleepH = sLogs.length > 0 ? sLogs.reduce((a, b) => a + b.durationHours, 0) / sLogs.length : 0;

  const activeDaysSet = new Set([
    ...state.foodLogs.filter((f) => days.includes(f.date)).map((f) => f.date),
    ...state.workoutLogs.filter((w) => days.includes(w.date)).map((w) => w.date),
    ...state.sleepLogs.filter((s) => days.includes(s.date)).map((s) => s.date),
  ]);
  const consistencyPct = Math.round((activeDaysSet.size / Math.max(1, Math.min(dayCount, 7))) * (dayCount > 7 ? (Math.min(dayCount, 7) / dayCount) : 1) * 100);

  // Weight SVG line geometry
  const chartPoints = wLogs.length >= 2 ? wLogs.slice(-10) : [{ date: getTodayISO(), weightKg: latestWeight }];
  const wMin = Math.min(...chartPoints.map((p) => p.weightKg)) - 0.5;
  const wMax = Math.max(...chartPoints.map((p) => p.weightKg)) + 0.5;
  const wSpan = Math.max(0.8, wMax - wMin);
  const svgPoints = chartPoints.map((p, idx) => {
    const x = chartPoints.length === 1 ? 160 : 24 + (idx / (chartPoints.length - 1)) * 272;
    const y = 90 - ((p.weightKg - wMin) / wSpan) * 64;
    return { x, y, label: formatShortDay(p.date), val: p.weightKg };
  });
  const linePath = svgPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${svgPoints[svgPoints.length - 1].x.toFixed(1)},98 L${svgPoints[0].x.toFixed(1)},98 Z`;

  // Sleep 7-day bars
  const last7 = getLastNDaysISO(7);
  const targetBedMin = bedTimeToMinutesFrom18(state.profile.targetBedTime);
  const targets = calculateBasalTargets(state.profile);
  const maxCal7 = Math.max(
    targets.calorieTarget,
    ...last7.map((d) => state.foodLogs.filter((f) => f.date === d).reduce((s, x) => s + x.calories, 0)),
    1
  );
  const avgProtein7 = Math.round(
    last7.reduce(
      (sum, d) => sum + state.foodLogs.filter((f) => f.date === d).reduce((s, x) => s + x.proteinG, 0),
      0
    ) / 7
  );

  // Optional nicotine analytics
  const hc = state.habitConfig;
  const showHabitProg = hc.smokeEnabled || hc.vapeEnabled;
  const showVapeCartridge = hc.vapeEnabled && (hc.vapeMode === 'cartridge' || hc.vapeMode === 'both');
  const nicLogs = (state.nicotineLogs || []).filter((n) => {
    if (n.type === 'cigarette') return hc.smokeEnabled;
    if (n.type === 'vape_session') return hc.vapeEnabled && hc.vapeMode !== 'cartridge';
    return showVapeCartridge;
  });
  const usageLogs = nicLogs.filter((n) => n.type !== 'vape_cartridge');
  const combinedLimit =
    (hc.smokeEnabled ? hc.dailySmokeLimit : 0) +
    (hc.vapeEnabled && hc.vapeMode !== 'cartridge' ? hc.dailyVapeSessionLimit : 0);
  const maxNic7 = Math.max(
    1,
    combinedLimit,
    ...last7.map((d) => usageLogs.filter((n) => n.date === d).reduce((s, x) => s + x.count, 0))
  );
  // Trigger window analysis
  const windowCounts = { 'Pagi (05–11)': 0, 'Siang (11–15)': 0, 'Sore (15–19)': 0, 'Malam (19–05)': 0 };
  for (const log of usageLogs) {
    const hr = Number(log.time.split(':')[0]);
    if (hr >= 5 && hr < 11) windowCounts['Pagi (05–11)'] += log.count;
    else if (hr >= 11 && hr < 15) windowCounts['Siang (11–15)'] += log.count;
    else if (hr >= 15 && hr < 19) windowCounts['Sore (15–19)'] += log.count;
    else windowCounts['Malam (19–05)'] += log.count;
  }
  const topWindow = Object.entries(windowCounts).sort((a, b) => b[1] - a[1])[0];
  const cartridgeLogs = nicLogs
    .filter((n) => n.type === 'vape_cartridge')
    .sort((a, b) => a.createdAt - b.createdAt);
  let avgCartridgeDays: number | null = null;
  if (cartridgeLogs.length >= 2) {
    const spanDays = (cartridgeLogs[cartridgeLogs.length - 1].createdAt - cartridgeLogs[0].createdAt) / (1000 * 60 * 60 * 24);
    avgCartridgeDays = Number((spanDays / (cartridgeLogs.length - 1)).toFixed(1));
  }

  const handleGenerateReview = async () => {
    if (!state.ai.apiKey.trim()) {
      showToast('Isi Gemini API Key dulu di Pengaturan.');
      setScreen('setup-ai');
      return;
    }
    setReviewLoading(true);
    try {
      const text = await requestWeeklyReview({
        apiKey: state.ai.apiKey,
        model: state.ai.model,
        state,
      });
      setWeeklyReview(text);
      showToast('Review mingguan berhasil dibuat!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat review.');
    } finally {
      setReviewLoading(false);
    }
  };

  return (
    <>
      <header className="app-header">
        <h1 className="h1" style={{ fontSize: 20 }}>Progres & Tidur</h1>
        <div className="row" style={{ gap: 7 }}>
          <button className="badge badge-emerald desk-only" onClick={() => setScreen('history')}>
            Tabel Riwayat →
          </button>
          <button className="badge badge-indigo" onClick={() => setModal('sleep')}>
            <Plus size={12} /> Tidur
          </button>
        </div>
      </header>

      <div className="screen-scroll" style={{ paddingTop: 2 }}>
        <div className="seg-control">
          <button className={`seg-btn ${range === '7d' ? 'active' : ''}`} onClick={() => setRange('7d')}>7 Hari</button>
          <button className={`seg-btn ${range === '30d' ? 'active' : ''}`} onClick={() => setRange('30d')}>30 Hari</button>
          <button className={`seg-btn ${range === '3m' ? 'active' : ''}`} onClick={() => setRange('3m')}>3 Bulan</button>
        </div>

        <div className="grid-3">
          <div className="kpi-card">
            <div className="muted">Berat</div>
            <div className="kpi-val">{String(latestWeight).replace('.', ',')} kg</div>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: weightDelta <= 0 ? 'var(--emerald)' : 'var(--amber)' }}>
              {weightDelta === 0 ? 'Stabil' : `${weightDelta > 0 ? '↑' : '↓'} ${Math.abs(weightDelta).toFixed(1).replace('.', ',')} kg`}
            </div>
          </div>
          <div className="kpi-card">
            <div className="muted">Rata Tidur</div>
            <div className="kpi-val">{sLogs.length ? formatHoursMinutes(avgSleepH) : '-'}</div>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--indigo)' }}>
              {sLogs.length} malam
            </div>
          </div>
          <div className="kpi-card">
            <div className="muted">Konsisten</div>
            <div className="kpi-val">{Math.min(100, consistencyPct)}%</div>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--sky)' }}>
              {activeDaysSet.size}/{dayCount} hari
            </div>
          </div>
        </div>

        {/* Weight Trend + Sleep Bars Grid on Desktop */}
        <div className="desk-grid-2">
          {/* Weight Trend Card */}
          <div className="card">
          <div className="between" style={{ marginBottom: 8 }}>
            <span className="h2" style={{ fontSize: 13.5 }}>Tren Berat Badan</span>
            <button className="badge badge-emerald" onClick={() => { setWeightInp(String(latestWeight)); setModal('weight'); }}>
              <Plus size={12} /> Catat BB
            </button>
          </div>
          <svg width="100%" height="126" viewBox="0 0 320 126">
            <defs>
              <linearGradient id="wGradLive" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22C55E" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="16" y1="24" x2="304" y2="24" stroke="var(--border-subtle)" strokeDasharray="4 4" />
            <line x1="16" y1="61" x2="304" y2="61" stroke="var(--border-subtle)" strokeDasharray="4 4" />
            <line x1="16" y1="98" x2="304" y2="98" stroke="var(--border-subtle)" />
            {svgPoints.length >= 2 && <path d={areaPath} fill="url(#wGradLive)" />}
            {svgPoints.length >= 2 && (
              <path d={linePath} fill="none" stroke="#22C55E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            )}
            {svgPoints.map((p, idx) => (
              <g key={idx}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={idx === svgPoints.length - 1 ? 5 : 3.5}
                  fill="var(--emerald)"
                  stroke="var(--bg-surface)"
                  strokeWidth={idx === svgPoints.length - 1 ? 2 : 0}
                />
                <text x={p.x} y="116" fill={idx === svgPoints.length - 1 ? 'var(--text-primary)' : 'var(--text-muted)'} fontSize="9.5" textAnchor="middle">
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* Sleep Bars Card */}
        <div className="card">
          <div className="between" style={{ marginBottom: 8 }}>
            <span className="h2" style={{ fontSize: 13.5 }}>Konsistensi Jam Tidur (7 Hari)</span>
            <span className="badge badge-indigo">Target {state.profile.targetBedTime}</span>
          </div>
          <svg width="100%" height="122" viewBox="0 0 320 122">
            <line x1="16" y1="36" x2="304" y2="36" stroke="#818CF8" strokeDasharray="5 4" strokeOpacity="0.7" />
            {last7.map((d, idx) => {
              const log = state.sleepLogs.find((s) => s.date === d);
              const x = 22 + idx * 43;
              if (!log) {
                return (
                  <g key={d}>
                    <rect x={x} y="92" width="22" height="6" rx="3" fill="var(--bg-elevated)" />
                    <text x={x + 11} y="114" fill="var(--text-muted)" fontSize="10" textAnchor="middle">{formatShortDay(d)}</text>
                  </g>
                );
              }
              const bedMin = bedTimeToMinutesFrom18(log.bedTime);
              const diffLate = Math.max(-20, bedMin - targetBedMin);
              const h = Math.max(18, Math.min(72, Math.round(64 - diffLate * 0.25)));
              const y = 98 - h;
              const onTarget = bedMin <= targetBedMin + 25;
              return (
                <g key={d}>
                  <rect x={x} y={y} width="22" height={h} rx="6" fill={onTarget ? 'var(--emerald)' : 'var(--indigo)'} />
                  <text x={x + 11} y="114" fill={d === getTodayISO() ? 'var(--text-primary)' : 'var(--text-muted)'} fontSize="10" textAnchor="middle">
                    {formatShortDay(d)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
        </div>

        {/* Optional Rokok / Vape Progress */}
        {showHabitProg && (
          <div className="card card-rose">
            <div className="between" style={{ marginBottom: 8 }}>
              <span className="h2" style={{ fontSize: 13.5 }}>Progres Rokok & Vape (7 Hari)</span>
              {topWindow && topWindow[1] > 0 && (
                <span className="badge badge-rose">Rawan: {topWindow[0]}</span>
              )}
            </div>

            {(hc.smokeEnabled || (hc.vapeEnabled && hc.vapeMode !== 'cartridge')) && (
              <svg width="100%" height="114" viewBox="0 0 320 114">
                {last7.map((d, idx) => {
                  const total = usageLogs.filter((n) => n.date === d).reduce((s, x) => s + x.count, 0);
                  const x = 22 + idx * 43;
                  const h = total === 0 ? 6 : Math.max(14, Math.round((total / maxNic7) * 68));
                  const y = 90 - h;
                  const color = total === 0 ? 'var(--emerald)' : combinedLimit > 0 && total > combinedLimit ? 'var(--rose)' : 'var(--amber)';
                  return (
                    <g key={d}>
                      <rect x={x} y={y} width="22" height={h} rx="6" fill={color} />
                      {total > 0 && (
                        <text x={x + 11} y={y - 4} fill="var(--text-primary)" fontSize="9.5" textAnchor="middle">{total}</text>
                      )}
                      <text x={x + 11} y="108" fill={d === getTodayISO() ? 'var(--text-primary)' : 'var(--text-muted)'} fontSize="10" textAnchor="middle">
                        {formatShortDay(d)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}

            {showVapeCartridge && (
              <div className="between" style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(244,63,94,0.2)' }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>Ketahanan Cartridge / Refill</div>
                  <div className="muted">
                    {cartridgeLogs.length}× tercatat
                    {avgCartridgeDays !== null ? ` • rata-rata ${avgCartridgeDays} hari/pod` : ' • catat min. 2× untuk rata-rata'}
                  </div>
                </div>
                <button
                  className="badge badge-sky"
                  style={{ padding: '6px 10px' }}
                  onClick={() => {
                    addNicotineLog('vape_cartridge', 1);
                    showToast('Ganti cartridge pod tercatat!');
                  }}
                >
                  + Ganti Pod
                </button>
              </div>
            )}
          </div>
        )}

        {/* Review & Calorie/Protein Analytics Grid */}
        <div className="desk-grid-2">
          {/* AI Weekly Review */}
          <div className="card card-emerald" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div className="between">
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--emerald)' }}>Review Mingguan Coach AI</span>
              <Sparkles size={15} color="#22C55E" />
            </div>
            <p className="subtext" style={{ color: 'var(--text-primary)', fontSize: 12.2 }}>
              {state.weeklyReview?.text || 'Catat makan, tidur, atau latihanmu lalu tekan tombol di bawah untuk mendapatkan evaluasi pribadi dari Gemini AI.'}
            </p>
            <button className="btn btn-secondary btn-sm" onClick={handleGenerateReview} disabled={reviewLoading}>
              {reviewLoading ? 'Menganalisis...' : 'Buat Review Mingguan (Gemini AI)'}
            </button>
          </div>

          {/* New Desktop/Pro Analytics: Daily Calories & Protein vs Target */}
          <div className="card">
            <div className="between" style={{ marginBottom: 8 }}>
              <span className="h2" style={{ fontSize: 13.5 }}>Kalori Harian vs Target (7 Hari)</span>
              <span className="badge badge-emerald">Rata P: {avgProtein7}g</span>
            </div>
            <svg width="100%" height="122" viewBox="0 0 320 122">
              {(() => {
                const targetY = Math.max(18, Math.round(98 - (targets.calorieTarget / maxCal7) * 74));
                return (
                  <line
                    x1="16"
                    y1={targetY}
                    x2="304"
                    y2={targetY}
                    stroke="#F59E0B"
                    strokeDasharray="5 4"
                    strokeOpacity="0.7"
                  />
                );
              })()}
              {last7.map((d, idx) => {
                const total = state.foodLogs.filter((f) => f.date === d).reduce((s, x) => s + x.calories, 0);
                const x = 22 + idx * 43;
                const h = total === 0 ? 6 : Math.max(12, Math.round((total / maxCal7) * 74));
                const y = 98 - h;
                const color = total === 0 ? 'var(--bg-elevated)' : total > targets.calorieTarget ? 'var(--rose)' : 'var(--amber)';
                return (
                  <g key={d}>
                    <rect x={x} y={y} width="22" height={h} rx="6" fill={color} />
                    {total > 0 && (
                      <text x={x + 11} y={Math.max(12, y - 4)} fill="var(--text-secondary)" fontSize="8.5" textAnchor="middle">
                        {Math.round(total / 100) / 10}k
                      </text>
                    )}
                    <text x={x + 11} y="114" fill={d === getTodayISO() ? 'var(--text-primary)' : 'var(--text-muted)'} fontSize="10" textAnchor="middle">
                      {formatShortDay(d)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {modal === 'weight' && (
        <div className="modal-backdrop" onClick={() => setModal('none')}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <div className="h2">Catat Berat Badan</div>
              <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setModal('none')}>
                <X size={15} />
              </button>
            </div>
            <div>
              <label className="input-label" htmlFor="wtInp">Berat hari ini (kg)</label>
              <input id="wtInp" type="number" step="0.1" className="input-box" value={weightInp} onChange={(e) => setWeightInp(e.target.value)} />
            </div>
            <button
              className="btn btn-primary"
              onClick={() => {
                const kg = Number(weightInp);
                if (kg > 25 && kg < 250) {
                  addWeightLog(Number(kg.toFixed(1)));
                  showToast(`Berat ${kg.toFixed(1)} kg tersimpan!`);
                  setModal('none');
                }
              }}
            >
              Simpan Berat Badan
            </button>
          </div>
        </div>
      )}

      {modal === 'sleep' && (
        <div className="modal-backdrop" onClick={() => setModal('none')}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <div className="h2">Catat Jam Tidur</div>
              <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setModal('none')}>
                <X size={15} />
              </button>
            </div>
            <div className="grid-2">
              <div>
                <label className="input-label" htmlFor="bedInp">Mulai Tidur</label>
                <input id="bedInp" type="time" className="input-box" value={bedInp} onChange={(e) => setBedInp(e.target.value)} />
              </div>
              <div>
                <label className="input-label" htmlFor="wakeInp">Bangun</label>
                <input id="wakeInp" type="time" className="input-box" value={wakeInp} onChange={(e) => setWakeInp(e.target.value)} />
              </div>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => {
                addSleepLog(bedInp, wakeInp);
                showToast('Pola tidur semalam tersimpan!');
                setModal('none');
              }}
            >
              Simpan Log Tidur
            </button>
          </div>
        </div>
      )}
    </>
  );
}
