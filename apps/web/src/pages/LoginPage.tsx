import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Sparkles,
  Server,
  Zap,
  Activity,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import { useReducedMotionPreference } from '../lib/motion';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { LandingBackground } from '../components/landing/LandingBackground';

export const LoginPage: React.FC = () => {
  const { login, error, clearError, isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const isReduced = useReducedMotionPreference();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formValidation, setFormValidation] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'SentinelX — Analyst Authentication Portal';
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
    <div className="relative min-h-screen w-full bg-[#F7F6F2] dark:bg-[#08090D] text-[#121418] dark:text-[#FFFFFF] overflow-x-hidden selection:bg-[#E52D20] selection:text-white flex flex-col justify-between transition-colors duration-200">
      {/* 1. Multi-Layer Parallax Background Canvas */}
      <LandingBackground />

      {/* 2. Interactive Wireframe Detection Core & Constellation Mesh */}
      <SocAmbientBackdrop scrollProgress={0.08} scrollY={40} />

      {/* 3. Top Navigation Header */}
      <header className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        <motion.button
          whileHover={{ x: -2 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => navigate('/')}
          className="group inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#11141C]/80 backdrop-blur-md text-xs font-mono font-medium text-[#4A5160] dark:text-[#D4DAE8] hover:text-[#121418] dark:hover:text-[#FFFFFF] hover:border-[#E52D20]/40 dark:hover:border-[#FF4D4D]/40 transition-all shadow-xs cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span>Back to Landing Page</span>
        </motion.button>

        <div className="flex items-center gap-3">
          {/* Sovereign Security Badge */}
          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#11141C]/80 backdrop-blur-md text-xs font-mono shadow-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-[#646C7B] dark:text-[#A6AFBF]">Status:</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">SOC Online</span>
          </div>

          {/* Theme Toggle Button */}
          <motion.button
            whileHover={{ scale: 1.05, rotate: 12 }}
            whileTap={{ scale: 0.92, rotate: -12 }}
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#11141C]/80 hover:bg-white dark:hover:bg-[#171B25] shadow-xs transition-colors cursor-pointer"
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[#E52D20]" />
            )}
          </motion.button>
        </div>
      </header>

      {/* 4. Split Hero / Authentication Main Workspace */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Left Column: Forensic Platform Branding & Security Capabilities */}
          <motion.div
            initial={isReduced ? { opacity: 1 } : { opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-6 text-left"
          >
            {/* Tactical Eyebrow */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md border border-[#E52D20]/25 dark:border-[#FF4D4D]/30 bg-[#FFF0ED] dark:bg-[#FF4D4D]/10 text-xs font-mono font-semibold tracking-wider text-[#E52D20] dark:text-[#FF4D4D] uppercase shadow-xs">
              <Shield className="h-3.5 w-3.5" />
              <span>SOVEREIGN FORENSIC CONSOLE</span>
            </div>

            {/* High-Impact Hero Title */}
            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#121418] dark:text-[#FFFFFF] leading-[1.12]">
                Sentinel<span className="text-[#E52D20] dark:text-[#FF4D4D]">X</span> Security
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E52D20] via-orange-500 to-[#FF4D4D]">
                  Operations Center.
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] font-mono leading-relaxed pt-1 max-w-lg">
                Deterministic detection, offline-first forensic memory analysis, and sub-millisecond telemetry triage for mission-critical defenders.
              </p>
            </div>

            {/* Feature Badges Grid */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-3 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#11141C]/60 backdrop-blur-md shadow-xs flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold font-mono text-[#121418] dark:text-[#FFFFFF]">14.5 EPS Active</div>
                  <div className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono">Live telemetry stream</div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/60 dark:bg-[#11141C]/60 backdrop-blur-md shadow-xs flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-[#E52D20]/10 text-[#E52D20] dark:text-[#FF4D4D] border border-[#E52D20]/20 shrink-0">
                  <Zap className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold font-mono text-[#121418] dark:text-[#FFFFFF]">Zero Cloud Leak</div>
                  <div className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono">100% Sovereign host</div>
                </div>
              </div>
            </div>

            {/* Live Security Compliance Guarantee */}
            <div className="flex items-center gap-3 pt-1 text-xs font-mono text-[#646C7B] dark:text-[#A6AFBF]">
              <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                <span>Argon2id Hash</span>
              </div>
              <span>&bull;</span>
              <span>AES-256 GCM</span>
              <span>&bull;</span>
              <span>Strict RBAC</span>
            </div>
          </motion.div>

          {/* Right Column: Liquid-Glass Analyst Sign-In Card */}
          <motion.div
            initial={isReduced ? { opacity: 1 } : { opacity: 0, x: 24, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
            className="lg:col-span-6 w-full max-w-md mx-auto"
          >
            <div className="relative rounded-2xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/90 dark:bg-[#11141C]/90 backdrop-blur-2xl shadow-[0_12px_44px_rgba(0,0,0,0.12)] dark:shadow-[0_20px_60px_rgba(0,0,0,0.7)] p-6 sm:p-8 overflow-hidden group">
              {/* Subtle Ambient Red Glow inside Card */}
              <div className="absolute -top-16 -right-16 w-36 h-36 rounded-full bg-[#E52D20]/10 dark:bg-[#FF4D4D]/15 blur-2xl pointer-events-none" />

              {/* Card Header */}
              <div className="mb-6 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-[#E52D20]/10 dark:bg-[#FF4D4D]/15 text-[#E52D20] dark:text-[#FF4D4D] border border-[#E52D20]/25 dark:border-[#FF4D4D]/30 shadow-xs">
                      <Lock className="h-4 w-4" />
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-[#121418] dark:text-[#FFFFFF] tracking-tight">
                      Analyst Sign In
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold text-[#646C7B] dark:text-[#A6AFBF] bg-[#F0EFEA] dark:bg-white/[0.05] border border-[#E4E2DC] dark:border-white/10">
                    PORTAL V2.4
                  </span>
                </div>
                <p className="text-xs text-[#646C7B] dark:text-[#A6AFBF] font-mono pt-1">
                  Authenticate your cryptographic session to enter the SOC.
                </p>
              </div>

              {/* Error Banner */}
              <AnimatePresence>
                {(error || formValidation) && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -8 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 font-medium font-mono"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="flex-1 leading-relaxed">
                      {formValidation || error}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Form Controls */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Username Input */}
                <div>
                  <label className="block text-xs font-mono font-medium text-[#4A5160] dark:text-[#D4DAE8] mb-1.5" htmlFor="username">
                    Analyst Identifier / Email
                  </label>
                  <div className="relative flex items-center">
                    <div className="absolute left-3 text-[#646C7B] dark:text-[#A6AFBF] pointer-events-none">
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
                      className="h-10 w-full rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#08090D]/70 pl-9 pr-3 text-xs font-mono text-[#121418] dark:text-[#FFFFFF] placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] focus:outline-none focus:border-[#E52D20] dark:focus:border-[#FF4D4D] transition-colors shadow-xs disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-mono font-medium text-[#4A5160] dark:text-[#D4DAE8]" htmlFor="password">
                      Passphrase
                    </label>
                    <span className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono">Argon2id</span>
                  </div>
                  <div className="relative flex items-center">
                    <div className="absolute left-3 text-[#646C7B] dark:text-[#A6AFBF] pointer-events-none">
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
                      className="h-10 w-full rounded-lg border border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#08090D]/70 pl-9 pr-10 text-xs font-mono text-[#121418] dark:text-[#FFFFFF] placeholder:text-[#646C7B] dark:placeholder:text-[#A6AFBF] focus:outline-none focus:border-[#E52D20] dark:focus:border-[#FF4D4D] transition-colors shadow-xs disabled:opacity-50"
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 p-1 text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#121418] dark:hover:text-[#FFFFFF] transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Submit Action Button */}
                <motion.button
                  whileHover={{ scale: 1.015, y: -1 }}
                  whileTap={{ scale: 0.98, y: 1 }}
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 w-full flex items-center justify-center gap-2 rounded-lg bg-[#E52D20] hover:bg-[#C92115] dark:bg-[#FF4D4D] dark:hover:bg-[#E52D20] text-white text-xs font-mono font-semibold transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verifying Cryptographic Session...</span>
                    </>
                  ) : (
                    <>
                      <span>Authorize Session</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </motion.button>
              </form>

              {/* Dev Auto-Fill Credentials Widget */}
              {import.meta.env.DEV && (
                <div className="mt-6 border-t border-[#E4E2DC] dark:border-[#292E3A] pt-4 text-left">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono font-semibold text-[#646C7B] dark:text-[#A6AFBF]">
                      DEVELOPMENT AUTO-FILL
                    </span>
                    <Sparkles className="h-3 w-3 text-amber-500" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between rounded-lg bg-[#F0EFEA]/80 dark:bg-[#08090D]/80 border border-[#E4E2DC] dark:border-[#292E3A] p-2 text-xs">
                      <div className="font-mono text-[11px] truncate text-[#4A5160] dark:text-[#D4DAE8]">
                        <span className="font-semibold text-[#121418] dark:text-[#FFFFFF]">priyammandal11073@gmail.com</span>
                      </div>
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        onClick={() => handleQuickFill('priyammandal11073@gmail.com', '11073@Pmk')}
                        className="h-6 px-2.5 rounded-md border border-[#E4E2DC] dark:border-[#292E3A] bg-white dark:bg-[#171B25] hover:border-[#E52D20]/40 text-[10px] font-mono font-semibold text-[#121418] dark:text-[#FFFFFF] transition-colors ml-2 shrink-0 cursor-pointer shadow-xs"
                      >
                        Auto-Fill
                      </motion.button>
                    </div>

                    <div className="flex items-center justify-between rounded-lg bg-[#F0EFEA]/80 dark:bg-[#08090D]/80 border border-[#E4E2DC] dark:border-[#292E3A] p-2 text-xs">
                      <div className="font-mono text-[11px] truncate text-[#4A5160] dark:text-[#D4DAE8]">
                        <span className="font-semibold text-[#121418] dark:text-[#FFFFFF]">admin</span>
                      </div>
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        onClick={() => handleQuickFill('admin', 'AdminP@ssw0rd2026!')}
                        className="h-6 px-2.5 rounded-md border border-[#E4E2DC] dark:border-[#292E3A] bg-white dark:bg-[#171B25] hover:border-[#E52D20]/40 text-[10px] font-mono font-semibold text-[#121418] dark:text-[#FFFFFF] transition-colors ml-2 shrink-0 cursor-pointer shadow-xs"
                      >
                        Auto-Fill
                      </motion.button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </main>

      {/* 5. Minimalist Tactical Footer */}
      <footer className="relative z-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono text-[#646C7B] dark:text-[#A6AFBF] border-t border-[#E4E2DC]/60 dark:border-[#292E3A]/60">
        <div className="flex items-center gap-2">
          <Server className="h-3.5 w-3.5 text-[#E52D20] dark:text-[#FF4D4D]" />
          <span>SentinelX Sovereign Security &bull; Military-Grade Telemetry</span>
        </div>
        <div>
          <span>Strict RBAC Enforced &bull; 15-Minute Sovereign Token Rotation</span>
        </div>
      </footer>
    </div>
  );
};
