import { BottomNav } from './components/BottomNav';
import { Toast } from './components/Toast';
import { AppProvider, useApp } from './context/AppContext';
import { CoachScreen } from './screens/CoachScreen';
import { HomeScreen } from './screens/HomeScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SetupAiScreen } from './screens/SetupAiScreen';
import { WorkoutScreen } from './screens/WorkoutScreen';

function AppRouter() {
  const { loaded, screen } = useApp();

  if (!loaded) {
    return (
      <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <div className="logo-badge" style={{ width: 48, height: 48, fontSize: 18 }}>1%</div>
        <div className="subtext">Memuat data lokal...</div>
      </div>
    );
  }

  const showNav = screen === 'home' || screen === 'coach' || screen === 'workout' || screen === 'progress';

  return (
    <div className="app-shell">
      {screen === 'onboarding' && <OnboardingScreen />}
      {screen === 'setup-ai' && <SetupAiScreen />}
      {screen === 'home' && <HomeScreen />}
      {screen === 'coach' && <CoachScreen />}
      {screen === 'workout' && <WorkoutScreen />}
      {screen === 'progress' && <ProgressScreen />}
      {screen === 'settings' && <SettingsScreen />}
      {showNav && <BottomNav />}
      <Toast />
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
