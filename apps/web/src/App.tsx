import React from 'react';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePlaceholder } from './pages/ModulePlaceholder';

export const AppContent: React.FC = () => {
  return (
    <ProtectedRoute>
      <AppShell>
        {(activeModule) => {
          if (activeModule === 'dashboard') {
            return <DashboardPage />;
          }
          return <ModulePlaceholder moduleId={activeModule} />;
        }}
      </AppShell>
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
