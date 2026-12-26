import React, { Suspense, lazy, useEffect } from 'react';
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
import { LoginPage } from './pages/LoginPage';
import { GsapMicroInteractions } from './components/common/GsapMicroInteractions';

const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));

const loadDashboard = () => import('./pages/DashboardPage');
const loadAlerts = () => import('./pages/AlertsPage');
const loadIncidents = () => import('./pages/IncidentsPage');
const loadEndpoints = () => import('./pages/EndpointsPage');
const loadThreatIntel = () => import('./pages/ThreatIntelPage');
const loadDetectionRules = () => import('./pages/DetectionRulesPage');
const loadEvents = () => import('./pages/EventsPage');
const loadMitreAttack = () => import('./pages/MitreAttackPage');
const loadPlaybooks = () => import('./pages/PlaybooksPage');
const loadReportsCompliance = () => import('./pages/ReportsCompliancePage');
const loadSystemAdmin = () => import('./pages/SystemAdminPage');
const loadUiAudit = () => import('./pages/UiAuditPage');
const loadSettings = () => import('./pages/SettingsPage');
const loadLogSources = () => import('./pages/LogSourcesPage');

const DashboardPage = lazy(() => loadDashboard().then((m) => ({ default: m.DashboardPage })));
const AlertsPage = lazy(() => loadAlerts().then((m) => ({ default: m.AlertsPage })));
const IncidentsPage = lazy(() => loadIncidents().then((m) => ({ default: m.IncidentsPage })));
const EndpointsPage = lazy(() => loadEndpoints().then((m) => ({ default: m.EndpointsPage })));
const ThreatIntelPage = lazy(() => loadThreatIntel().then((m) => ({ default: m.ThreatIntelPage })));
const DetectionRulesPage = lazy(() => loadDetectionRules().then((m) => ({ default: m.DetectionRulesPage })));
const EventsPage = lazy(() => loadEvents().then((m) => ({ default: m.EventsPage })));
const MitreAttackPage = lazy(() => loadMitreAttack().then((m) => ({ default: m.MitreAttackPage })));
const PlaybooksPage = lazy(() => loadPlaybooks().then((m) => ({ default: m.PlaybooksPage })));
const ReportsCompliancePage = lazy(() => loadReportsCompliance().then((m) => ({ default: m.ReportsCompliancePage })));
const SystemAdminPage = lazy(() => loadSystemAdmin().then((m) => ({ default: m.SystemAdminPage })));
const UiAuditPage = lazy(() => loadUiAudit().then((m) => ({ default: m.UiAuditPage })));
const SettingsPage = lazy(() => loadSettings().then((m) => ({ default: m.SettingsPage })));
const LogSourcesPage = lazy(() => loadLogSources().then((m) => ({ default: m.LogSourcesPage })));
const ModulePlaceholder = lazy(() => import('./pages/ModulePlaceholder').then((m) => ({ default: m.ModulePlaceholder })));

let socPagesPreloaded = false;
function preloadSocPages() {
  if (socPagesPreloaded) return;
  socPagesPreloaded = true;
  const loaders = [
    loadDashboard,
    loadAlerts,
    loadIncidents,
    loadEvents,
    loadEndpoints,
    loadLogSources,
    loadThreatIntel,
    loadMitreAttack,
    loadDetectionRules,
    loadPlaybooks,
    loadReportsCompliance,
    loadSettings,
    loadSystemAdmin,
    loadUiAudit,
  ];
  loaders.forEach((loader, idx) => {
    window.setTimeout(() => {
      loader().catch(() => {});
    }, 120 + idx * 80);
  });
}

const RouteFallback: React.FC = () => (
  <div
    className="flex min-h-[240px] w-full items-center justify-center"
    role="status"
    aria-label="Loading module"
  >
    <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#790B13] border-t-transparent" />
  </div>
);

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[AppErrorBoundary] Uncaught render error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[320px] w-full flex-col items-center justify-center gap-4 p-8 text-center">
          <h2 className="text-lg font-semibold text-foreground">Something went wrong</h2>
          <p className="max-w-md text-sm text-muted-foreground">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, errorMessage: '' });
              window.location.reload();
            }}
            className="rounded-md bg-[#790B13] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Reload View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const AppContent: React.FC = () => {
  const { path } = useRouter();
  const topLevelKey =
    path === '/' || path === ''
      ? 'landing'
      : path === '/login' || path === '/signup'
        ? 'auth'
        : 'soc-shell';
  const activePath = path.split('?')[0].replace(/^\//, '') || 'dashboard';

  // Warm up lazy SOC page chunks in the background once inside the authenticated shell
  useEffect(() => {
    if (topLevelKey !== 'soc-shell') return;
    const idle = (window as any).requestIdleCallback;
    if (typeof idle === 'function') {
      const id = idle(() => preloadSocPages(), { timeout: 1500 });
      return () => (window as any).cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preloadSocPages, 350);
    return () => window.clearTimeout(timer);
  }, [topLevelKey]);

  if (topLevelKey === 'landing') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <LandingPage />
      </Suspense>
    );
  }

  if (topLevelKey === 'auth') {
    return <LoginPage />;
  }

  return (
    <ProtectedRoute>
      <SocketProvider>
        <ToastProvider>
          <AppShell initialModule={activePath}>
            {(activeModule, onNavigate) => (
              <Suspense fallback={<RouteFallback />}>
                {(() => {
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
                })()}
              </Suspense>
            )}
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
                    <GsapMicroInteractions />
                    <SentinelXHudHost />
                    <AppErrorBoundary>
                      <AppContent />
                    </AppErrorBoundary>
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
