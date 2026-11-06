import React from 'react';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePlaceholder } from './pages/ModulePlaceholder';

export const App: React.FC = () => {
  return (
    <AppShell>
      {(activeModule) => {
        if (activeModule === 'dashboard') {
          return <DashboardPage />;
        }
        return <ModulePlaceholder moduleId={activeModule} />;
      }}
    </AppShell>
  );
};

export default App;
