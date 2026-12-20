import { Dumbbell, Home, MessageSquare, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ScreenId } from '../types/app';

const NAV_ITEMS: { id: ScreenId; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'coach', label: 'Coach AI', Icon: MessageSquare },
  { id: 'workout', label: 'Latihan', Icon: Dumbbell },
  { id: 'progress', label: 'Progres', Icon: TrendingUp },
];

export function BottomNav() {
  const { screen, setScreen } = useApp();

  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      {NAV_ITEMS.map(({ id, label, Icon }) => {
        const active = screen === id;
        return (
          <button
            key={id}
            className={`nav-item ${active ? 'active' : ''}`}
            onClick={() => setScreen(id)}
          >
            <div className="nav-icon-wrap">
              <Icon size={18} strokeWidth={active ? 2.3 : 2} />
            </div>
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
