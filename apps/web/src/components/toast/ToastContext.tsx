import React, { createContext, useContext, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertTriangle, Info, AlertOctagon, X } from 'lucide-react';
import { cn } from '../../lib/utils';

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

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastType, message: string, title?: string, duration: number = 4000) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const newToast: ToastMessage = { id, type, title, message, duration };

      setToasts((prev) => [...prev.slice(-4), newToast]); // Limit to max 5 visible

      if (duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
    },
    [dismissToast]
  );

  const toast = {
    success: (message: string, title?: string) => addToast('success', message, title),
    error: (message: string, title?: string) => addToast('error', message, title, 5000),
    warning: (message: string, title?: string) => addToast('warning', message, title),
    info: (message: string, title?: string) => addToast('info', message, title),
  };

  return (
    <ToastContext.Provider value={{ toast, dismissToast }}>
      {children}
      {/* Sonner-inspired Floating Toaster Viewport */}
      <div
        aria-live="polite"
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
              error: 'border-severity-critical/30',
              warning: 'border-severity-medium/30',
              info: 'border-primary/30',
            };

            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.94, transition: { duration: 0.15 } }}
                transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                className={cn(
                  'pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border glass-prominent glass-specular shadow-2xl',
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
                  className="text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded"
                  aria-label="Dismiss toast"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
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

