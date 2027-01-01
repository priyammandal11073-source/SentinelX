import React, { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertTriangle, Info, AlertOctagon, X } from '../icons';
import { cn } from '../../lib/utils';
import { DURATION, EASING, useReducedMotionPreference } from '../../lib/motion';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration?: number;
}

interface ToastContextType {
  toast: {
    success: (message: string, title?: string) => void;
    error: (message: string, title?: string) => void;
    warning: (message: string, title?: string) => void;
    info: (message: string, title?: string) => void;
  };
  dismissToast: (id: string) => void;
}

interface TimerEntry {
  remaining: number;
  startedAt: number;
  timerId: ReturnType<typeof setTimeout> | null;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isReduced = useReducedMotionPreference();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timersRef = useRef<Map<string, TimerEntry>>(new Map());
  const isHoveredRef = useRef<boolean>(false);

  const dismissToast = useCallback((id: string) => {
    const entry = timersRef.current.get(id);
    if (entry?.timerId) {
      clearTimeout(entry.timerId);
    }
    timersRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pauseAll = useCallback(() => {
    const now = Date.now();
    timersRef.current.forEach((entry) => {
      if (entry.timerId) {
        clearTimeout(entry.timerId);
        entry.timerId = null;
      }
      const elapsed = now - entry.startedAt;
      entry.remaining = Math.max(0, entry.remaining - elapsed);
    });
  }, []);

  const resumeAll = useCallback(() => {
    if (isHoveredRef.current || (typeof document !== 'undefined' && document.hidden)) {
      return;
    }
    const now = Date.now();
    timersRef.current.forEach((entry, id) => {
      if (entry.remaining > 0 && !entry.timerId) {
        entry.startedAt = now;
        entry.timerId = setTimeout(() => {
          dismissToast(id);
        }, entry.remaining);
      }
    });
  }, [dismissToast]);

  // Tab visibility synchronization (Page Visibility API)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        pauseAll();
      } else {
        resumeAll();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      // Clean up any remaining timers on unmount
      timersRef.current.forEach((entry) => {
        if (entry.timerId) clearTimeout(entry.timerId);
      });
      timersRef.current.clear();
    };
  }, [pauseAll, resumeAll]);

  const addToast = useCallback(
    (type: ToastType, message: string, title?: string, duration: number = 4000) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const newToast: ToastMessage = { id, type, title, message, duration };

      setToasts((prev) => [...prev.slice(-4), newToast]); // Limit to max 5 visible

      if (duration > 0) {
        const startedAt = Date.now();
        const shouldRunImmediately = !isHoveredRef.current && (typeof document === 'undefined' || !document.hidden);
        const timerId = shouldRunImmediately
          ? setTimeout(() => {
            dismissToast(id);
          }, duration)
          : null;

        timersRef.current.set(id, {
          remaining: duration,
          startedAt,
          timerId,
        });
      }
    },
    [dismissToast]
  );

  const toast = useMemo(
    () => ({
      success: (message: string, title?: string) => addToast('success', message, title),
      error: (message: string, title?: string) => addToast('error', message, title, 5000),
      warning: (message: string, title?: string) => addToast('warning', message, title),
      info: (message: string, title?: string) => addToast('info', message, title),
    }),
    [addToast]
  );

  const handleMouseEnter = () => {
    isHoveredRef.current = true;
    pauseAll();
  };

  const handleMouseLeave = () => {
    isHoveredRef.current = false;
    resumeAll();
  };

  return (
    <ToastContext.Provider value={{ toast, dismissToast }}>
      {children}
      {/* Sonner-inspired Floating Toaster Viewport with Hover Pause and Visibility Sync */}
      <div
        aria-live="polite"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="fixed bottom-5 right-5 z-50 flex flex-col-reverse gap-2.5 max-w-sm w-full pointer-events-none select-none"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((t) => {
            const icons = {
              success: <CheckCircle2 className="h-4 w-4 text-status-online shrink-0" />,
              error: <AlertOctagon className="h-4 w-4 text-severity-critical shrink-0" />,
              warning: <AlertTriangle className="h-4 w-4 text-severity-medium shrink-0" />,
              info: <Info className="h-4 w-4 text-primary shrink-0" />,
            };

            const borderColors = {
              success: 'border-status-online/30',
              error: 'border-[var(--line)]',
              warning: 'border-severity-medium/30',
              info: 'border-[var(--line)]',
            };

            return (
              <motion.div
                key={t.id}
                layout={isReduced ? false : 'position'}
                drag={isReduced ? false : 'x'}
                dragSnapToOrigin
                dragConstraints={{ left: 0, right: 260 }}
                dragElastic={{ left: 0.05, right: 0.6 }}
                onDragEnd={(_e, info) => {
                  if (info.offset.x > 60 || info.velocity.x > 250) {
                    dismissToast(t.id);
                  }
                }}
                initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  isReduced
                    ? { opacity: 0, transition: { duration: DURATION.fast, ease: EASING.exit } }
                    : { opacity: 0, x: 48, scale: 0.97, transition: { duration: DURATION.fast, ease: EASING.exit } }
                }
                transition={
                  isReduced
                    ? { duration: DURATION.fast, ease: EASING.enter }
                    : { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }
                }
                className={cn(
                  'pointer-events-auto relative overflow-hidden flex items-start gap-3 p-3.5 rounded-2xl border bg-[var(--card)] shadow-[var(--glass-shadow-prominent)] cursor-grab active:cursor-grabbing',
                  borderColors[t.type]
                )}
              >
                <div className="mt-0.5">{icons[t.type]}</div>
                <div className="flex-1 min-w-0">
                  {t.title && (
                    <h4 className="text-xs font-semibold text-foreground tracking-tight">
                      {t.title}
                    </h4>
                  )}
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t.message}
                  </p>
                </div>
                <button
                  onClick={() => dismissToast(t.id)}
                  className="text-muted-foreground hover:text-foreground transition-[transform,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] min-h-[24px] min-w-[24px] p-1 rounded-md flex items-center justify-center cursor-pointer"
                  aria-label="Dismiss toast"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
                {!isReduced && t.duration && t.duration > 0 && (
                  <motion.span
                    aria-hidden="true"
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: 0 }}
                    transition={{ duration: t.duration / 1000, ease: 'linear' }}
                    style={{ transformOrigin: 'left center' }}
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#790B13]/45 dark:bg-[#FFF0DC]/35 pointer-events-none"
                  />
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

