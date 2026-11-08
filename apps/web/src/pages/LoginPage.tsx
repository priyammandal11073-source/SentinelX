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
    <div className="flex min-h-screen w-screen items-center justify-center bg-transparent px-4 py-12 relative overflow-hidden">
      {/* Background ambient lighting mesh: pure deep dark nocturnal shades in dark mode (no white) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-[20%] -left-[10%] h-[550px] w-[550px] rounded-full bg-sky-200/25 dark:bg-blue-950/45 blur-[140px]" />
        <div className="absolute top-[30%] -right-[10%] h-[500px] w-[500px] rounded-full bg-indigo-200/25 dark:bg-indigo-950/40 blur-[150px]" />
        <div className="absolute -bottom-[20%] left-[25%] h-[500px] w-[500px] rounded-full bg-purple-200/20 dark:bg-purple-950/35 blur-[140px]" />
      </div>

      <div className="relative w-full max-w-md space-y-6">
        {/* Brand & Logo Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/20 via-indigo-500/15 to-purple-600/10 text-blue-600 dark:text-blue-400 border border-blue-400/30 dark:border-blue-400/50 shadow-[0_0_20px_-2px_rgba(59,130,246,0.35)] mb-3 transition-transform hover:scale-105 duration-200">
            <Shield className="h-8 w-8 drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sentinel<span className="text-blue-600 dark:text-blue-400 font-extrabold">X</span>
          </h1>
          <p className="text-xs uppercase font-mono tracking-widest text-slate-600 dark:text-slate-400 font-bold mt-1">
            Security Operations & Threat Intelligence
          </p>
        </div>

        {/* Authentication Card */}
        <div className="glass-floating rounded-2xl border border-black/[0.1] dark:border-white/[0.15] p-7 shadow-glass-floating">
          <div className="mb-5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Analyst Sign In</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-0.5">
              Enter your credentials to access the security operations console.
            </p>
          </div>

          {/* Error Banner */}
          {(error || formValidation) && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 backdrop-blur-md p-3 text-xs text-rose-700 dark:text-rose-300 shadow-sm font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">
                {formValidation || error}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username/Email Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="username">
                Username or Email
              </label>
              <div className="relative flex items-center">
                <div className="absolute left-3 text-slate-400 pointer-events-none">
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
                  className="glass-input w-full rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 dark:text-white font-semibold placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-colors disabled:opacity-50"
                />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300" htmlFor="password">
                  Password
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono font-semibold">Argon2id Secured</span>
              </div>
              <div className="relative flex items-center">
                <div className="absolute left-3 text-slate-400 pointer-events-none">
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
                  className="glass-input w-full rounded-xl pl-9 pr-10 py-2.5 text-xs text-slate-900 dark:text-white font-semibold placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-colors disabled:opacity-50"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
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
              className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 hover:bg-blue-500 py-2.5 px-4 text-xs font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 transition-all duration-150 shadow-md shadow-blue-500/30 border border-blue-400/40 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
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
            <div className="mt-6 border-t border-black/[0.08] dark:border-white/[0.08] pt-4 text-left">
              <span className="text-[11px] font-bold uppercase font-mono tracking-wider text-slate-500 dark:text-slate-400 block mb-2">
                Development Quick-Fill (Dev Mode Only)
              </span>
              <div className="flex items-center justify-between rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] p-2.5 text-xs shadow-sm">
                <div className="font-mono text-[11px] truncate">
                  <span className="text-slate-500 dark:text-slate-400 font-semibold">User:</span> <span className="text-slate-900 dark:text-white font-bold">admin</span>{' '}
                  <span className="text-slate-500 dark:text-slate-400 font-semibold ml-2">Pass:</span>{' '}
                  <span className="text-slate-900 dark:text-white font-bold">AdminP@ssw0rd2026!</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickFill('admin', 'AdminP@ssw0rd2026!')}
                  className="glass-pill rounded-full ml-2 shrink-0 px-3 py-1 text-[10px] font-bold text-slate-800 dark:text-white transition-all active:scale-[0.98]"
                >
                  Auto-fill
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Security Footer Notice */}
        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 font-mono font-semibold">
          Strict RBAC Enforced • 15m Token Expiration • Multi-Tenant Defense
        </p>
      </div>
    </div>
  );
};

