import React, { useState, useEffect } from 'react';
import { Shield, Lock, User, Eye, EyeOff, AlertTriangle, ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

export const LoginPage: React.FC = () => {
  const { login, error, clearError, isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formValidation, setFormValidation] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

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
      const success = await login(username.trim(), password);
      if (success) {
        navigate('/dashboard');
      }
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
    <div className="flex min-h-screen w-screen items-center justify-center bg-background px-4 py-12 relative">
      <div className="relative w-full max-w-md space-y-6">
        {/* Navigation Back Link */}
        <div className="flex justify-start">
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-mono transition-colors focus:outline-none"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to SentinelX Overview</span>
          </button>
        </div>

        {/* Brand & Logo Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-glass-border glass-regular text-primary mb-3 shadow-glass-subtle glass-specular">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Sentinel<span className="text-primary font-bold">X</span>
          </h1>
          <p className="text-xs font-mono text-muted-foreground mt-1">
            Security operations &amp; telemetry triage
          </p>
        </div>

        {/* Authentication Card */}
        <div className="rounded-2xl border border-glass-border-highlight glass-prominent p-7 shadow-glass-prominent glass-specular">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-foreground">Analyst Sign In</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Enter your credentials to access the security operations console.
            </p>
          </div>

          {/* Error Banner */}
          {(error || formValidation) && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-severity-critical/30 bg-severity-critical/10 p-3 text-xs text-severity-critical font-medium">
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
                Username or email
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
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors disabled:opacity-50"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-foreground" htmlFor="password">
                  Password
                </label>
                <span className="text-[11px] text-muted-foreground font-mono">Argon2id secured</span>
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
                  className="h-10 w-full rounded-lg border border-border bg-surface-elevated pl-9 pr-10 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors disabled:opacity-50"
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
              className="h-10 w-full flex items-center justify-center gap-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying credentials...</span>
                </>
              ) : (
                <>
                  <span>Authenticate session</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Demo Credentials Quick-Fill helper — strictly gated to development mode only */}
          {import.meta.env.DEV && (
            <div className="mt-6 border-t border-border pt-4 text-left">
              <span className="text-[11px] font-mono text-muted-foreground block mb-2">
                Development quick-fill (Dev mode only)
              </span>
              <div className="flex items-center justify-between rounded-lg bg-surface-elevated border border-border p-2.5 text-xs">
                <div className="font-mono text-[11px] truncate text-muted-foreground">
                  User: <span className="text-foreground font-medium">admin</span>{' '}
                  <span className="ml-2">Pass:</span>{' '}
                  <span className="text-foreground font-medium">AdminP@ssw0rd2026!</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickFill('admin', 'AdminP@ssw0rd2026!')}
                  className="h-7 px-2.5 rounded-md border border-border bg-surface hover:bg-surface-elevated text-xs font-medium text-foreground transition-colors ml-2 shrink-0"
                >
                  Auto-fill
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Security Footer Notice */}
        <p className="text-center text-xs text-muted-foreground font-mono">
          Strict RBAC enforced &bull; 15m token expiration &bull; Multi-tenant defense
        </p>
      </div>
    </div>
  );
};

