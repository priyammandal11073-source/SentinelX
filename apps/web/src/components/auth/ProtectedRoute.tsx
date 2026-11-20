import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { LoginPage } from '../../pages/LoginPage';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: string;
  requiredModule?: string;
  requiredAction?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredRole,
  requiredModule,
  requiredAction = 'READ',
}) => {
  const { isAuthenticated, isInitializing, user, role, permissions } = useAuth();
  const { path } = useRouter();

  if (typeof window !== 'undefined') {
    (window as any).__AUTH_DEBUG__ = { isAuthenticated, isInitializing, user, role };
  }

  // 1. Initial silent session resolution: do not flash login or protected content
  if (isInitializing) {
    return (
      <div
        className="flex h-screen w-screen items-center justify-center bg-background text-foreground"
        role="status"
        aria-live="polite"
        aria-label="Resolving security session"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-elevated border border-border text-primary shadow-sm">
            <BrandLogo variant="icon" size={24} className="animate-pulse shrink-0" priority />
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Resolving security session...</span>
          </div>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated: render LoginPage with returnTo destination
  if (!isAuthenticated || !user) {
    return <LoginPage returnTo={path} />;
  }

  // 3. Role-based check (if specified)
  if (requiredRole && role !== 'ADMIN' && role !== requiredRole) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background p-6">
        <div className="max-w-md rounded-lg border border-severity-critical/30 bg-surface p-6 text-center shadow-lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-severity-critical/15 text-severity-critical mb-4">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-foreground">Access Forbidden (403)</h2>
          <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
            Your current role (<span className="font-mono text-foreground">{role}</span>) does not possess sufficient privileges to view this resource. Required role:{' '}
            <span className="font-mono text-primary">{requiredRole}</span>.
          </p>
          <div className="mt-6 border-t border-border pt-4">
            <span className="text-[11px] font-mono text-muted-foreground">SentinelX Role-Based Access Control</span>
          </div>
        </div>
      </div>
    );
  }

  // 4. Permission-based check (if specified)
  if (requiredModule && role !== 'ADMIN') {
    const hasPerm = permissions.some(
      (p) => p.module.toLowerCase() === requiredModule.toLowerCase() && p.actions.includes(requiredAction)
    );

    if (!hasPerm) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-background p-6">
          <div className="max-w-md rounded-lg border border-severity-critical/30 bg-surface p-6 text-center shadow-lg">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-severity-critical/15 text-severity-critical mb-4">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-foreground">Insufficient Permission (403)</h2>
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
              Your profile is missing action <span className="font-mono text-foreground font-semibold">{requiredAction}</span> on module{' '}
              <span className="font-mono text-primary font-semibold">{requiredModule}</span>.
            </p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
};

