import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { calculateBasalTargets, formatLitersID, formatNumberID } from '../lib/basal';
import type { GoalType } from '../types/app';

export function OnboardingScreen() {
  const { state, updateProfile, setScreen } = useApp();
  const [name, setName] = useState(state.profile.name || 'Bro');
  const [gender, setGender] = useState(state.profile.gender);
  const [age, setAge] = useState(state.profile.age);
  const [heightCm, setHeightCm] = useState(state.profile.heightCm);
  const [weightKg, setWeightKg] = useState(state.profile.weightKg);
  const [activityFactor, setActivityFactor] = useState(state.profile.activityFactor);
  const [goal, setGoal] = useState<GoalType>(state.profile.goal);

  const previewTargets = calculateBasalTargets({
    ...state.profile,
    gender,
    age,
    heightCm,
    weightKg,
    activityFactor,
    goal,
  });

  const handleNext = () => {
    updateProfile({
      name: name.trim() || 'Bro',
      gender,
      age: Math.max(14, Number(age) || 29),
      heightCm: Math.max(120, Number(heightCm) || 169),
      weightKg: Math.max(35, Number(weightKg) || 83),
      activityFactor: Number(activityFactor) || 1.2,
      goal,
    });
    setScreen('setup-ai');
  };

  return (
    <div className="screen-scroll">
      <div className="between" style={{ paddingTop: 4 }}>
        <div className="row" style={{ gap: 8 }}>
          <div className="logo-badge" style={{ width: 28, height: 28, fontSize: 11 }}>1%</div>
          <span style={{ fontSize: 13.5, fontWeight: 800, letterSpacing: '-0.02em' }}>Satu Persen</span>
        </div>
        <span className="muted" style={{ fontWeight: 600 }}>Langkah 1 dari 2</span>
      </div>

      <div className="step-bar">
        <div className="step-seg done" />
        <div className="step-seg" />
      </div>

      <div>
        <h1 className="h1">Mulai dari Tubuhmu</h1>
        <p className="subtext" style={{ marginTop: 4 }}>
          Data ini disimpan 100% di HP-mu untuk menghitung kebutuhan basal (BMR) & target harian otomatis.
        </p>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <div>
          <label className="input-label" htmlFor="onbName">Panggilan</label>
          <input
            id="onbName"
            className="input-box"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Misal: Bro / Emre"
          />
        </div>

        <div>
          <span className="input-label">Jenis Kelamin</span>
          <div className="grid-2">
            <button className={`choice-btn ${gender === 'male' ? 'active' : ''}`} onClick={() => setGender('male')}>
              Pria
            </button>
            <button className={`choice-btn ${gender === 'female' ? 'active' : ''}`} onClick={() => setGender('female')}>
              Wanita
            </button>
          </div>
        </div>

        <div className="grid-3">
          <div>
            <label className="input-label" htmlFor="onbAge">Usia (thn)</label>
            <input
              id="onbAge"
              type="number"
              className="input-box"
              value={age}
              onChange={(e) => setAge(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="input-label" htmlFor="onbHeight">Tinggi (cm)</label>
            <input
              id="onbHeight"
              type="number"
              className="input-box"
              value={heightCm}
              onChange={(e) => setHeightCm(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="input-label" htmlFor="onbWeight">Berat (kg)</label>
            <input
              id="onbWeight"
              type="number"
              className="input-box"
              value={weightKg}
              onChange={(e) => setWeightKg(Number(e.target.value))}
            />
          </div>
        </div>

        <div>
          <label className="input-label" htmlFor="onbAct">Aktivitas Harian</label>
          <select
            id="onbAct"
            className="input-box"
            value={activityFactor}
            onChange={(e) => setActivityFactor(Number(e.target.value))}
          >
            <option value={1.2}>Kerja duduk 08–18 (Jarang jalan)</option>
            <option value={1.375}>Ringan (Olahraga 1–3×/minggu)</option>
            <option value={1.55}>Sedang (Olahraga 3–5×/minggu)</option>
          </select>
        </div>

        <div>
          <span className="input-label">Tujuan Utama</span>
          <div className="seg-control">
            <button className={`seg-btn ${goal === 'cut' ? 'active' : ''}`} onClick={() => setGoal('cut')}>
              Turun BB
            </button>
            <button className={`seg-btn ${goal === 'maintain' ? 'active' : ''}`} onClick={() => setGoal('maintain')}>
              Stamina
            </button>
            <button className={`seg-btn ${goal === 'gain' ? 'active' : ''}`} onClick={() => setGoal('gain')}>
              Massa Otot
            </button>
          </div>
        </div>
      </div>

      <div className="card card-emerald">
        <div className="between">
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--emerald)' }}>
            Hitungan Otomatis (Mifflin-St Jeor)
          </span>
          <span className="badge badge-emerald">IMT {previewTargets.bmi} • {previewTargets.bmiCategory}</span>
        </div>

        <div className="grid-2" style={{ gap: 8, marginTop: 10 }}>
          <div style={{ background: 'rgba(11,15,20,0.55)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 10 }}>
            <div className="muted">BMR (Dasar)</div>
            <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{formatNumberID(previewTargets.bmr)}</div>
            <div className="muted">kkal / hari</div>
          </div>
          <div style={{ background: 'rgba(11,15,20,0.55)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 10 }}>
            <div className="muted">Target Harian</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--emerald)', marginTop: 2 }}>
              {formatNumberID(previewTargets.calorieTarget)}
            </div>
            <div className="muted">dari TDEE {formatNumberID(previewTargets.tdee)}</div>
          </div>
          <div style={{ background: 'rgba(11,15,20,0.55)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 10 }}>
            <div className="muted">Target Protein</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--amber)', marginTop: 2 }}>
              {previewTargets.proteinG} g
            </div>
            <div className="muted">jaga otot & kenyang</div>
          </div>
          <div style={{ background: 'rgba(11,15,20,0.55)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 10 }}>
            <div className="muted">Target Air Putih</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--sky)', marginTop: 2 }}>
              {formatLitersID(previewTargets.waterMl)} L
            </div>
            <div className="muted">±{Math.round(previewTargets.waterMl / 250)} gelas / hari</div>
          </div>
        </div>
      </div>

      <button className="btn btn-primary" onClick={handleNext}>
        Lanjut Hubungkan Gemini AI →
      </button>
    </div>
  );
}
