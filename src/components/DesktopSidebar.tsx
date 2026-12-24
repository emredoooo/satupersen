import {
  Cloud,
  Dumbbell,
  History,
  Home,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Settings,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateBasalTargets, formatNumberID } from '../lib/basal';
import type { ScreenId } from '../types/app';
import { ThemeToggleButton } from './ThemeToggleButton';

interface DesktopSidebarProps {
  rightPanelOpen: boolean;
  onToggleRightPanel: () => void;
}

const SIDEBAR_ITEMS: { id: ScreenId; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Dashboard', Icon: Home },
  { id: 'coach', label: 'Coach AI', Icon: MessageSquare },
  { id: 'workout', label: 'Program Latihan', Icon: Dumbbell },
  { id: 'progress', label: 'Progres & Analitik', Icon: TrendingUp },
  { id: 'history', label: 'Riwayat Data', Icon: History },
  { id: 'settings', label: 'Pengaturan', Icon: Settings },
];

export function DesktopSidebar({ rightPanelOpen, onToggleRightPanel }: DesktopSidebarProps) {
  const {
    state,
    screen,
    setScreen,
    syncing,
    syncNowGoogleDrive,
    signInAndSyncGoogleDrive,
    showToast,
  } = useApp();

  const targets = calculateBasalTargets(state.profile);
  const latestWeight =
    state.weightLogs.slice().sort((a, b) => b.date.localeCompare(a.date))[0]?.weightKg ?? state.profile.weightKg;

  const handleSync = async () => {
    try {
      if (state.gdrive.userEmail) {
        await syncNowGoogleDrive();
      } else if (state.gdrive.clientId) {
        await signInAndSyncGoogleDrive(true);
      } else {
        setScreen('settings');
        showToast('Isi Google OAuth Client ID dulu di Pengaturan.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sync Drive gagal.');
    }
  };

  return (
    <aside className="desktop-sidebar" aria-label="Sidebar navigasi desktop">
      <div className="between" style={{ padding: '2px 2px 6px' }}>
        <div className="row" style={{ gap: 10 }}>
          <div className="logo-badge" style={{ width: 34, height: 34, fontSize: 13 }}>1%</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
              Satu Persen
            </div>
            <div className="muted" style={{ fontSize: 10.5 }}>Web Dashboard • PC</div>
          </div>
        </div>
        <ThemeToggleButton />
      </div>

      {/* Ringkasan Profil */}
      <div
        style={{
          background: 'var(--bg-canvas)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 14,
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
      >
        <div style={{ fontSize: 12.5, fontWeight: 800 }}>{state.profile.name || 'Bro'}</div>
        <div className="muted" style={{ fontSize: 11 }}>
          {String(latestWeight).replace('.', ',')} kg • Target {formatNumberID(targets.calorieTarget)} kkal
        </div>
        <div className="muted" style={{ fontSize: 10.5, color: 'var(--emerald)' }}>
          Protein {targets.proteinG}g • Tidur {state.profile.targetBedTime}
        </div>
      </div>

      {/* Menu Navigasi */}
      <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
        {SIDEBAR_ITEMS.map(({ id, label, Icon }) => {
          const active = screen === id;
          return (
            <button
              key={id}
              className={`sidebar-nav-btn ${active ? 'active' : ''}`}
              onClick={() => setScreen(id)}
            >
              <Icon size={17} strokeWidth={active ? 2.3 : 2} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toggle Panel Coach Kanan */}
      {screen !== 'coach' && (
        <button
          className="btn btn-secondary btn-sm"
          style={{ justifyContent: 'flex-start', padding: '9px 12px' }}
          onClick={onToggleRightPanel}
        >
          {rightPanelOpen ? <PanelRightClose size={15} color="#22C55E" /> : <PanelRightOpen size={15} color="#22C55E" />}
          <span>{rightPanelOpen ? 'Tutup Panel Coach' : 'Buka Panel Coach'}</span>
        </button>
      )}

      {/* Quick Google Drive Sync */}
      <div
        style={{
          background: 'rgba(19, 26, 34, 0.9)',
          border: '1px solid var(--emerald-border)',
          borderRadius: 14,
          padding: '11px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 7,
        }}
      >
        <div className="between">
          <div className="row" style={{ gap: 6 }}>
            <Cloud size={14} color="#22C55E" />
            <span style={{ fontSize: 11.5, fontWeight: 700 }}>Google Drive</span>
          </div>
          <span className={`badge ${state.gdrive.userEmail ? 'badge-emerald' : 'badge-sky'}`} style={{ fontSize: 9.5, padding: '2px 7px' }}>
            {state.gdrive.userEmail ? 'Terhubung' : 'Lokal'}
          </span>
        </div>

        <div className="muted" style={{ fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {state.gdrive.userEmail || 'Belum login akun Google'}
        </div>
        {state.gdrive.lastSyncedAt && (
          <div className="muted" style={{ fontSize: 10 }}>
            Sync: {new Date(state.gdrive.lastSyncedAt).toLocaleString('id-ID', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        )}

        <button className="btn btn-primary btn-sm" style={{ minHeight: 34, fontSize: 11.5 }} onClick={handleSync} disabled={syncing}>
          <RefreshCw size={13} />
          <span>{syncing ? 'Sinkron...' : state.gdrive.userEmail ? 'Sync Sekarang' : 'Login Google'}</span>
        </button>
      </div>
    </aside>
  );
}
