import React from 'react';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { PlatformSettingsProvider } from './context/PlatformSettingsContext';
import { PreferencesProvider, usePreferences } from './context/PreferencesContext';
import { SocketProvider } from './context/SocketContext';
import { ToastProvider } from './components/toast/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { SentinelXHudHost } from './components/background';
import { LiquidGlassProvider } from './components/glass/LiquidGlassProvider';
import { RouterProvider, useRouter } from './context/RouterContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AlertsPage } from './pages/AlertsPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { EndpointsPage } from './pages/EndpointsPage';
import { ThreatIntelPage } from './pages/ThreatIntelPage';
import { DetectionRulesPage } from './pages/DetectionRulesPage';
import { EventsPage } from './pages/EventsPage';
import { MitreAttackPage } from './pages/MitreAttackPage';
import { PlaybooksPage } from './pages/PlaybooksPage';
import { ReportsCompliancePage } from './pages/ReportsCompliancePage';
import { SystemAdminPage } from './pages/SystemAdminPage';
import { UiAuditPage } from './pages/UiAuditPage';
import { SettingsPage } from './pages/SettingsPage';
import { LogSourcesPage } from './pages/LogSourcesPage';
import { ModulePlaceholder } from './pages/ModulePlaceholder';

export const AppContent: React.FC = () => {
  const { path } = useRouter();

  // 1. Root route: Public-facing Landing Page
  if (path === '/' || path === '') {
    return <LandingPage />;
  }

  // 2. Login & Sign Up routes: Public Analyst Authentication
  if (path === '/login' || path === '/signup') {
    return <LoginPage />;
  }

  // 3. Authenticated routes: /dashboard, /alerts, /incidents, /endpoints, etc.
  const activePath = path.split('?')[0].replace(/^\//, '') || 'dashboard';

  return (
    <ProtectedRoute>
      <SocketProvider>
        <ToastProvider>
          <AppShell initialModule={activePath}>
            {(activeModule, onNavigate) => {
              if (activeModule === 'dashboard') {
                return <DashboardPage onNavigate={onNavigate} />;
              }
              if (activeModule === 'alerts') {
                return <AlertsPage />;
              }
              if (activeModule === 'incidents') {
                return <IncidentsPage />;
              }
              if (activeModule === 'endpoints') {
                return <EndpointsPage />;
              }
              if (activeModule === 'log-sources') {
                return <LogSourcesPage onNavigate={onNavigate} />;
              }
              if (activeModule === 'threat-intel') {
                return <ThreatIntelPage onNavigate={onNavigate} />;
              }
              if (activeModule === 'detection-rules') {
                return <DetectionRulesPage onNavigate={onNavigate} />;
              }
              if (activeModule === 'events') {
                return <EventsPage onNavigate={onNavigate} />;
              }
              if (activeModule === 'mitre-attack') {
                return <MitreAttackPage onNavigate={onNavigate} />;
              }
              if (activeModule === 'playbooks') {
                return <PlaybooksPage onNavigate={onNavigate} />;
              }
              if (activeModule === 'reports') {
                return <ReportsCompliancePage onNavigate={onNavigate} />;
              }
              if (activeModule === 'admin') {
                return (
                  <ProtectedRoute requiredRole="ADMIN">
                    <SystemAdminPage />
                  </ProtectedRoute>
                );
              }
              if (activeModule === 'ui-audit') {
                return (
                  <ProtectedRoute requiredRole="SOC_MANAGER">
                    <UiAuditPage onNavigate={onNavigate} />
                  </ProtectedRoute>
                );
              }
              if (activeModule === 'settings') {
                return <SettingsPage />;
              }
              return <ModulePlaceholder moduleId={activeModule} />;
            }}
          </AppShell>
        </ToastProvider>
      </SocketProvider>
    </ProtectedRoute>
  );
};

const MotionConfiguredApp: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { preferences } = usePreferences();
  return (
    <MotionConfig reducedMotion={preferences.motionPreference === 'reduced' ? 'always' : 'user'}>
      {children}
    </MotionConfig>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <LiquidGlassProvider>
        <div className="relative z-[1] min-h-screen">
          <AuthProvider>
            <PlatformSettingsProvider>
              <PreferencesProvider>
                <MotionConfiguredApp>
                  <RouterProvider>
                    <SentinelXHudHost />
                    <AppContent />
                  </RouterProvider>
                </MotionConfiguredApp>
              </PreferencesProvider>
            </PlatformSettingsProvider>
          </AuthProvider>
        </div>
      </LiquidGlassProvider>
    </ThemeProvider>
  );
};

export default App;
