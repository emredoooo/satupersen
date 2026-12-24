import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatDayNumber, formatShortDay, getLastNDaysISO, getTodayISO } from '../lib/basal';
import { EXTRA_SPORTS, PHASE_PLANS } from '../lib/program';

export function WorkoutScreen() {
  const {
    state,
    setPhase,
    toggleExercise,
    addWorkoutLog,
    setCoachDraft,
    setScreen,
    showToast,
  } = useApp();

  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(today);
  const [sportModal, setSportModal] = useState<(typeof EXTRA_SPORTS)[number] | null>(null);
  const [sportMin, setSportMin] = useState(45);

  const days = getLastNDaysISO(7);
  const override = state.workoutOverrides[selectedDate];
  const phasePlan = PHASE_PLANS[state.activePhase];
  const exercises = override ? override.exercises : phasePlan.exercises;
  const checked = state.checkedExercises[selectedDate] || [];
  const doneCount = exercises.filter((ex) => checked.includes(ex.id)).length;

  const workoutDates = new Set(state.workoutLogs.map((w) => w.date));

  const handleCompleteSession = () => {
    addWorkoutLog({
      date: selectedDate,
      title: override ? override.title : phasePlan.title,
      category: 'run-workout',
      durationMin: override ? 20 : phasePlan.durationMin,
      caloriesBurned: override ? 120 : phasePlan.estCalories,
      notes: `${doneCount}/${exercises.length} gerakan selesai`,
    });
    showToast('Sesi latihan tersimpan! +1% konsistensi 🔥');
  };

  const handleLogSport = () => {
    if (!sportModal) return;
    const min = Math.max(5, Number(sportMin) || sportModal.defaultMin);
    addWorkoutLog({
      date: selectedDate,
      title: sportModal.label,
      category: sportModal.category,
      durationMin: min,
      caloriesBurned: Math.round(min * sportModal.kcalPerMin),
    });
    setSportModal(null);
    showToast(`${sportModal.label} (${min} mnt) tercatat!`);
  };

  return (
    <>
      <header className="app-header">
        <h1 className="h1" style={{ fontSize: 20 }}>Program Latihan</h1>
        <span className="badge badge-emerald">Fase {state.activePhase}</span>
      </header>

      <div className="screen-scroll" style={{ paddingTop: 12 }}>
        <div className="desk-grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <div className="seg-control">
              {([1, 2, 3] as const).map((p) => (
                <button key={p} className={`seg-btn ${state.activePhase === p ? 'active' : ''}`} onClick={() => setPhase(p)}>
                  Fase {p}
                </button>
              ))}
            </div>

            <div className="cal-strip">
              {days.map((d) => {
                const active = d === selectedDate;
                const hasWorkout = workoutDates.has(d);
                return (
                  <button key={d} className={`cal-day ${active ? 'active' : ''}`} onClick={() => setSelectedDate(d)}>
                    <span>{formatShortDay(d)}</span>
                    <strong>{formatDayNumber(d)}</strong>
                    <span className={`cal-dot ${hasWorkout ? '' : 'empty'}`} />
                  </button>
                );
              })}
            </div>

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8, color: 'var(--text-secondary)' }}>
                Catat Olahraga Lain (Opsional)
              </div>
              <div className="grid-4">
                {EXTRA_SPORTS.map((s) => (
                  <button
                    key={s.category}
                    className="sport-pill"
                    onClick={() => {
                      setSportModal(s);
                      setSportMin(s.defaultMin);
                    }}
                  >
                    <span style={{ fontSize: 18 }}>{s.emoji}</span>
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div className="between">
              <div>
                <div className="h2">{override ? override.title : phasePlan.title}</div>
                <div className="muted">{override ? override.subtitle : phasePlan.subtitle}</div>
              </div>
              <span className="badge badge-sky">
                {doneCount}/{exercises.length} selesai
              </span>
            </div>

            {exercises.map((ex) => {
              const isDone = checked.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  className={`check-item ${isDone ? 'done' : ''}`}
                  onClick={() => toggleExercise(selectedDate, ex.id)}
                >
                  <div className="check-box">
                    <Check size={13} strokeWidth={3} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12.8, fontWeight: 700 }}>{ex.name}</div>
                    <div className="muted">{ex.detail}</div>
                  </div>
                </button>
              );
            })}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 2 }}>
              <button className="btn btn-primary btn-sm" onClick={handleCompleteSession}>
                Selesaikan & Catat Sesi
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setCoachDraft('Malam ini lembur/capek, bisa sesuaikan latihan hari ini jadi versi ringan?');
                  setScreen('coach');
                }}
              >
                Lembur / Capek? Minta AI Sesuaikan
              </button>
            </div>
          </div>
        </div>
      </div>

      {sportModal && (
        <div className="modal-backdrop" onClick={() => setSportModal(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <div className="h2">{sportModal.emoji} Log {sportModal.label}</div>
              <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setSportModal(null)}>
                <X size={15} />
              </button>
            </div>
            <div>
              <label className="input-label" htmlFor="sportMinInp">Durasi (menit)</label>
              <input
                id="sportMinInp"
                type="number"
                className="input-box"
                value={sportMin}
                onChange={(e) => setSportMin(Number(e.target.value))}
              />
              <div className="muted" style={{ marginTop: 6 }}>
                Estimasi bakar kalori: ~{Math.round(Math.max(0, sportMin) * sportModal.kcalPerMin)} kkal
              </div>
            </div>
            <button className="btn btn-primary" onClick={handleLogSport}>
              Simpan Sesi {sportModal.label}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
