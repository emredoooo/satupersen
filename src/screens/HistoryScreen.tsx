import { Download, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatDateIndo, getLastNDaysISO } from '../lib/basal';

type CategoryFilter = 'all' | 'food' | 'workout' | 'sleep' | 'weight' | 'nicotine';
type RangeFilter = '7d' | '30d' | 'all';

interface UnifiedRow {
  id: string;
  rawId: string;
  kind: Exclude<CategoryFilter, 'all'>;
  date: string;
  time: string;
  label: string;
  detail: string;
  metric: string;
  badgeClass: string;
  categoryLabel: string;
  sortKey: string;
}

export function HistoryScreen() {
  const {
    state,
    deleteFoodLog,
    deleteWorkoutLog,
    deleteSleepLog,
    deleteNicotineLog,
    showToast,
  } = useApp();

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [range, setRange] = useState<RangeFilter>('30d');
  const [query, setQuery] = useState('');

  const habitActive = state.habitConfig.smokeEnabled || state.habitConfig.vapeEnabled;

  const rows = useMemo<UnifiedRow[]>(() => {
    const allowedDates =
      range === 'all' ? null : new Set(getLastNDaysISO(range === '7d' ? 7 : 30));

    const out: UnifiedRow[] = [];

    for (const f of state.foodLogs) {
      if (allowedDates && !allowedDates.has(f.date)) continue;
      out.push({
        id: `food_${f.id}`,
        rawId: f.id,
        kind: 'food',
        date: f.date,
        time: f.time,
        label: f.title,
        detail: `P ${f.proteinG}g • K ${f.carbsG}g • L ${f.fatG}g (${f.source})`,
        metric: `${f.calories} kkal`,
        badgeClass: 'badge-amber',
        categoryLabel: 'Makanan',
        sortKey: `${f.date}_${f.time}_${f.createdAt}`,
      });
    }

    for (const w of state.workoutLogs) {
      if (allowedDates && !allowedDates.has(w.date)) continue;
      out.push({
        id: `wk_${w.id}`,
        rawId: w.id,
        kind: 'workout',
        date: w.date,
        time: new Date(w.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':'),
        label: w.title,
        detail: `${w.durationMin} menit${w.distanceKm ? ` • ${w.distanceKm} km` : ''}${w.notes ? ` • ${w.notes}` : ''}`,
        metric: `~${w.caloriesBurned} kkal`,
        badgeClass: 'badge-sky',
        categoryLabel: 'Olahraga',
        sortKey: `${w.date}_12:00_${w.createdAt}`,
      });
    }

    for (const s of state.sleepLogs) {
      if (allowedDates && !allowedDates.has(s.date)) continue;
      out.push({
        id: `slp_${s.id}`,
        rawId: s.id,
        kind: 'sleep',
        date: s.date,
        time: s.wakeTime,
        label: `Tidur ${s.bedTime} → ${s.wakeTime}`,
        detail: `Kualitas: ${s.quality || '-'}`,
        metric: `${s.durationHours.toFixed(1)} jam`,
        badgeClass: 'badge-indigo',
        categoryLabel: 'Tidur',
        sortKey: `${s.date}_${s.wakeTime}_${s.createdAt}`,
      });
    }

    for (const wt of state.weightLogs) {
      if (allowedDates && !allowedDates.has(wt.date)) continue;
      out.push({
        id: `wt_${wt.id}`,
        rawId: wt.id,
        kind: 'weight',
        date: wt.date,
        time: new Date(wt.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':'),
        label: 'Catat Berat Badan',
        detail: 'Timbang harian',
        metric: `${String(wt.weightKg).replace('.', ',')} kg`,
        badgeClass: 'badge-emerald',
        categoryLabel: 'Berat',
        sortKey: `${wt.date}_06:00_${wt.createdAt}`,
      });
    }

    for (const n of state.nicotineLogs || []) {
      if (allowedDates && !allowedDates.has(n.date)) continue;
      const lbl =
        n.type === 'cigarette'
          ? 'Rokok'
          : n.type === 'vape_cartridge'
          ? 'Ganti Cartridge Pod'
          : 'Sesi Vape / Pod';
      out.push({
        id: `nic_${n.id}`,
        rawId: n.id,
        kind: 'nicotine',
        date: n.date,
        time: n.time,
        label: lbl,
        detail: n.note || (n.type === 'vape_cartridge' ? 'Refill / ganti pod' : 'Log harian'),
        metric: `+${n.count}`,
        badgeClass: 'badge-rose',
        categoryLabel: 'Rokok/Vape',
        sortKey: `${n.date}_${n.time}_${n.createdAt}`,
      });
    }

    const q = query.trim().toLowerCase();
    return out
      .filter((r) => (category === 'all' ? true : r.kind === category))
      .filter((r) =>
        !q
          ? true
          : r.label.toLowerCase().includes(q) ||
            r.detail.toLowerCase().includes(q) ||
            r.categoryLabel.toLowerCase().includes(q)
      )
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  }, [state, range, category, query]);

  const handleDelete = (row: UnifiedRow) => {
    if (row.kind === 'food') deleteFoodLog(row.rawId);
    else if (row.kind === 'workout') deleteWorkoutLog(row.rawId);
    else if (row.kind === 'sleep') deleteSleepLog(row.rawId);
    else if (row.kind === 'nicotine') deleteNicotineLog(row.rawId);
    showToast('Catatan dihapus.');
  };

  const handleExportCsv = () => {
    const header = ['Tanggal', 'Jam', 'Kategori', 'Aktivitas/Item', 'Detail', 'Nilai'];
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [
      header.join(','),
      ...rows.map((r) => [r.date, r.time, r.categoryLabel, r.label, r.detail, r.metric].map(esc).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `satu-persen-riwayat-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Export CSV selesai (${rows.length} baris)!`);
  };

  return (
    <>
      <header className="app-header">
        <div>
          <h1 className="h1" style={{ fontSize: 20 }}>Riwayat & Log Data</h1>
          <div className="muted">{rows.length} entri ditemukan</div>
        </div>
        <button className="btn btn-secondary btn-sm" style={{ width: 'auto' }} onClick={handleExportCsv}>
          <Download size={14} /> Export CSV
        </button>
      </header>

      <div className="screen-scroll">
        {/* Filter Bar */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <div className="filter-pill-row">
              {([
                { id: 'all', label: 'Semua' },
                { id: 'food', label: 'Makanan' },
                { id: 'workout', label: 'Olahraga' },
                { id: 'sleep', label: 'Tidur' },
                { id: 'weight', label: 'Berat' },
                ...(habitActive ? [{ id: 'nicotine', label: 'Rokok/Vape' }] : []),
              ] as { id: CategoryFilter; label: string }[]).map((c) => (
                <button
                  key={c.id}
                  className={`filter-pill ${category === c.id ? 'active' : ''}`}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="seg-control" style={{ minWidth: 210 }}>
              <button className={`seg-btn ${range === '7d' ? 'active' : ''}`} onClick={() => setRange('7d')}>7 Hari</button>
              <button className={`seg-btn ${range === '30d' ? 'active' : ''}`} onClick={() => setRange('30d')}>30 Hari</button>
              <button className={`seg-btn ${range === 'all' ? 'active' : ''}`} onClick={() => setRange('all')}>Semua</button>
            </div>
          </div>

          <div style={{ position: 'relative' }}>
            <Search size={14} color="#64748B" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              className="input-box"
              style={{ paddingLeft: 34, fontSize: 12.5, paddingTop: 8, paddingBottom: 8 }}
              placeholder="Cari menu makan, olahraga, atau catatan..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Table View */}
        <div className="card" style={{ padding: rows.length ? 8 : 24 }}>
          {rows.length === 0 ? (
            <div style={{ textAlign: 'center' }} className="subtext">
              Belum ada catatan pada filter ini.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Jam</th>
                    <th>Kategori</th>
                    <th>Aktivitas / Menu</th>
                    <th>Detail</th>
                    <th>Nilai</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>{formatDateIndo(r.date)}</td>
                      <td style={{ whiteSpace: 'nowrap', fontFamily: 'ui-monospace, monospace', fontSize: 11.5 }}>{r.time}</td>
                      <td>
                        <span className={`badge ${r.badgeClass}`}>{r.categoryLabel}</span>
                      </td>
                      <td style={{ fontWeight: 700 }}>{r.label}</td>
                      <td className="muted" style={{ fontSize: 11.5 }}>{r.detail}</td>
                      <td style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{r.metric}</td>
                      <td style={{ textAlign: 'right' }}>
                        {r.kind !== 'weight' && (
                          <button
                            className="icon-btn"
                            style={{ width: 28, height: 28, borderRadius: 8 }}
                            title="Hapus"
                            onClick={() => handleDelete(r)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
