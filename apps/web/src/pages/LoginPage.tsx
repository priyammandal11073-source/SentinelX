import React, { useState } from 'react';
import { Shield, Lock, User, Eye, EyeOff, AlertTriangle, ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login, error, clearError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formValidation, setFormValidation] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setFormValidation(null);

    if (!username.trim()) {
      setFormValidation('Username or email is required');
      return;
    }
    if (!password) {
      setFormValidation('Password is required');
      return;
    }

    setIsSubmitting(true);
    try {
      await login(username.trim(), password);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    clearError();
    setFormValidation(null);
  };

  return (
    <div className="flex min-h-screen w-screen items-center justify-center bg-background px-4 py-12 selection:bg-primary/20 selection:text-primary">
      {/* Background glow subtlety */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[30%] -left-[10%] h-[500px] w-[500px] rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-[30%] -right-[10%] h-[500px] w-[500px] rounded-full bg-primary/5 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md space-y-6">
        {/* Brand & Logo Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-surface-elevated border border-border shadow-sm text-primary mb-3">
            <Shield className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Sentinel<span className="text-primary">X</span>
          </h1>
          <p className="text-xs uppercase font-mono tracking-widest text-muted-foreground mt-1">
            Security Operations & Threat Intelligence
          </p>
        </div>

        {/* Authentication Card */}
        <div className="rounded-lg border border-border bg-surface p-6 shadow-md backdrop-blur-sm">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-foreground">Analyst Sign In</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Enter your credentials to access the security operations console.
            </p>
          </div>

          {/* Error Banner */}
          {(error || formValidation) && (
            <div className="mb-4 flex items-start gap-2.5 rounded-md border border-severity-critical/30 bg-severity-critical/10 p-3 text-xs text-severity-critical">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">
                {formValidation || error}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username/Email Input */}
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5" htmlFor="username">
                Username or Email
              </label>
              <div className="relative flex items-center">
                <div className="absolute left-3 text-muted-foreground pointer-events-none">
                  <User className="h-4 w-4" />
                </div>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  required
                  disabled={isSubmitting}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (formValidation) setFormValidation(null);
                  }}
                  placeholder="admin or analyst@sentinelx.local"
                  className="w-full rounded-md border border-border bg-surface-elevated pl-9 pr-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors disabled:opacity-50"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-foreground" htmlFor="password">
                  Password
                </label>
                <span className="text-[11px] text-muted-foreground font-mono">Argon2id Secured</span>
              </div>
              <div className="relative flex items-center">
                <div className="absolute left-3 text-muted-foreground pointer-events-none">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  disabled={isSubmitting}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formValidation) setFormValidation(null);
                  }}
                  placeholder="••••••••••••"
                  className="w-full rounded-md border border-border bg-surface-elevated pl-9 pr-10 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors disabled:opacity-50"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 p-1 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2 px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>Authenticate Session</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Demo Credentials Quick-Fill helper — strictly gated to development mode only */}
          {import.meta.env.DEV && (
            <div className="mt-6 border-t border-border pt-4 text-left">
              <span className="text-[11px] font-medium uppercase font-mono tracking-wider text-muted-foreground block mb-2">
                Development Quick-Fill (Dev Mode Only)
              </span>
              <div className="flex items-center justify-between rounded-md bg-surface-elevated border border-border p-2.5 text-xs">
                <div className="font-mono text-[11px] truncate">
                  <span className="text-muted-foreground">User:</span> <span className="text-foreground">admin</span>{' '}
                  <span className="text-muted-foreground ml-2">Pass:</span>{' '}
                  <span className="text-foreground">AdminP@ssw0rd2026!</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickFill('admin', 'AdminP@ssw0rd2026!')}
                  className="ml-2 shrink-0 rounded px-2 py-1 text-[10px] font-medium bg-muted text-foreground hover:bg-border transition-colors"
                >
                  Auto-fill
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Security Footer Notice */}
        <p className="text-center text-[11px] text-muted-foreground font-mono">
          Strict RBAC Enforced • 15m Token Expiration • Multi-Tenant Defense
        </p>
      </div>
    </div>
  );
};

