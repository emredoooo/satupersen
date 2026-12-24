import { MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { DesktopSidebar } from './components/DesktopSidebar';
import { Toast } from './components/Toast';
import { AppProvider, useApp } from './context/AppContext';
import { CoachScreen } from './screens/CoachScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SetupAiScreen } from './screens/SetupAiScreen';
import { WorkoutScreen } from './screens/WorkoutScreen';

function AppRouter() {
  const { loaded, screen, setScreen } = useApp();
  const [rightPanelOpen, setRightPanelOpen] = useState(true);

  if (!loaded) {
    return (
      <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <div className="logo-badge" style={{ width: 48, height: 48, fontSize: 18 }}>1%</div>
        <div className="subtext">Memuat data lokal...</div>
      </div>
    );
  }

  const isAuthFlow = screen === 'onboarding' || screen === 'setup-ai';
  const showMobileNav = screen === 'home' || screen === 'coach' || screen === 'workout' || screen === 'progress';
  const showRightCoach = !isAuthFlow && screen !== 'coach' && rightPanelOpen;

  if (isAuthFlow) {
    return (
      <div className="app-shell" style={{ justifyContent: 'center' }}>
        <div className="app-main-col desktop-onboarding-wrap" style={{ maxWidth: 480, margin: '0 auto' }}>
          {screen === 'onboarding' && <OnboardingScreen />}
          {screen === 'setup-ai' && <SetupAiScreen />}
          <Toast />
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <DesktopSidebar
        rightPanelOpen={rightPanelOpen}
        onToggleRightPanel={() => setRightPanelOpen((v) => !v)}
      />

      <div className="app-main-col">
        {screen === 'home' && <HomeScreen />}
        {screen === 'coach' && <CoachScreen />}
        {screen === 'workout' && <WorkoutScreen />}
        {screen === 'progress' && <ProgressScreen />}
        {screen === 'history' && <HistoryScreen />}
        {screen === 'settings' && <SettingsScreen />}
        {showMobileNav && <BottomNav />}
        <Toast />
      </div>

      {showRightCoach && (
        <aside className="desktop-right-panel" aria-label="Panel Coach AI">
          <CoachScreen compactPanel onClosePanel={() => setRightPanelOpen(false)} />
        </aside>
      )}

      {!rightPanelOpen && screen !== 'coach' && (
        <button
          className="desk-reopen-coach"
          onClick={() => setRightPanelOpen(true)}
          onDoubleClick={() => setScreen('coach')}
          title="Buka Panel Coach AI"
        >
          <MessageSquare size={15} />
          <span>Coach AI</span>
        </button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
