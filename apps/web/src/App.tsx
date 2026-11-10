import React from 'react';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ToastProvider } from './components/toast/ToastContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { AlertsPage } from './pages/AlertsPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { EndpointsPage } from './pages/EndpointsPage';
import { ModulePlaceholder } from './pages/ModulePlaceholder';

export const AppContent: React.FC = () => {
  return (
    <ProtectedRoute>
      <SocketProvider>
        <ToastProvider>
          <AppShell>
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
              return <ModulePlaceholder moduleId={activeModule} />;
            }}
          </AppShell>
        </ToastProvider>
      </SocketProvider>
    </ProtectedRoute>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
};

export default App;
