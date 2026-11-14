import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Activity,
  Cpu,
  Globe,
  HardDrive,
  FileText,
  Settings,
  Users,
  LogOut,
  Camera,
  Shield,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { AnalystAvatar } from '../common/AnalystAvatar';
import { cn } from '../../lib/utils';
import { useReducedMotionPreference } from '../../lib/motion';

export interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeModule: string;
  onNavigate: (moduleId: string) => void;
  onOpenProfileModal?: () => void;
}

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({
  isOpen,
  onClose,
  activeModule,
  onNavigate,
  onOpenProfileModal,
}) => {
  const { user, logout } = useAuth();
  const { isConnected } = useSocket();
  const isReduced = useReducedMotionPreference();
  const drawerRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent background body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const secondaryModules = [
    {
      id: 'events',
      label: 'Events',
      category: 'Observe',
      icon: Activity,
      description: 'Raw Common Event Schema (CES) stream',
    },
    {
      id: 'detection-rules',
      label: 'Detection Rules',
      category: 'Detect',
      icon: Cpu,
      description: 'Real-time sigma & telemetry rules',
    },
    {
      id: 'threat-intel',
      label: 'Threat Intel',
      category: 'Investigate',
      icon: Globe,
      description: 'MITRE ATT&CK & IOC feeds',
    },
    {
      id: 'log-sources',
      label: 'Log Sources',
      category: 'Platform',
      icon: HardDrive,
      description: 'Enrolled collectors & forwarders',
    },
    {
      id: 'audit',
      label: 'Audit Logs',
      category: 'Compliance',
      icon: FileText,
      description: 'Immutable forensic audit trail',
    },
    {
      id: 'settings',
      label: 'Settings',
      category: 'System',
      icon: Settings,
      description: 'Platform preferences & API keys',
    },
    {
      id: 'admin',
      label: 'Administration',
      category: 'Access',
      icon: Users,
      description: 'RBAC permissions & analyst accounts',
      requiresAdmin: true,
    },
  ];

  const filteredModules = secondaryModules.filter((m) => {
    if (!m.requiresAdmin) return true;
    return user?.role === 'ADMIN' || user?.role === 'SOC_MANAGER';
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Bottom Sheet Drawer Container */}
          <motion.div
            ref={drawerRef}
            initial={isReduced ? { opacity: 0 } : { y: '100%' }}
            animate={isReduced ? { opacity: 1 } : { y: 0 }}
            exit={isReduced ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 350, damping: 35 }}
            className={cn(
              'relative z-10 w-full max-h-[88vh] flex flex-col rounded-t-3xl overflow-hidden shadow-2xl transition-colors duration-200',
              'bg-[#F7F6F2] dark:bg-[#08090D]',
              'border-t border-[#E4E2DC] dark:border-[#292E3A]'
            )}
            role="dialog"
            aria-modal="true"
            aria-label="More Navigation Options"
          >
            {/* Grab Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#E4E2DC] dark:bg-[#292E3A]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#E4E2DC] dark:border-[#292E3A]">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#E52D20]/10 text-[#E52D20] dark:bg-[#F04444]/10 dark:text-[#F04444] flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#181A20] dark:text-[#F4F5F8]">
                    SentinelX Operations
                  </h2>
                  <p className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF] font-mono">
                    Secondary modules &amp; session controls
                  </p>
                </div>
              </div>

              {/* Close Button with 44x44px touch target */}
              <button
                onClick={onClose}
                className="w-11 h-11 flex items-center justify-center rounded-xl text-[#646C7B] dark:text-[#A6AFBF] hover:text-[#181A20] dark:hover:text-[#F4F5F8] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 pb-safe">
              {/* Authenticated Analyst Card */}
              <div className="p-4 rounded-2xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white dark:bg-[#11141C] shadow-xs">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative">
                      <AnalystAvatar
                        firstName={user?.profile?.first_name}
                        lastName={user?.profile?.last_name}
                        username={user?.username}
                        avatarUrl={user?.profile?.avatar_url}
                        size="md"
                      />
                      {onOpenProfileModal && (
                        <button
                          onClick={() => {
                            onClose();
                            onOpenProfileModal();
                          }}
                          className="absolute -bottom-1 -right-1 p-1 rounded-full bg-[#E52D20] text-white dark:bg-[#F04444] shadow-xs"
                          title="Change profile photo"
                          aria-label="Change profile photo"
                        >
                          <Camera className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#181A20] dark:text-[#F4F5F8] truncate">
                        {user?.profile?.first_name
                          ? `${user.profile.first_name} ${user.profile.last_name || ''}`.trim()
                          : user?.username || 'SecOps Analyst'}
                      </div>
                      <div className="text-[11px] text-[#646C7B] dark:text-[#A6AFBF] font-mono truncate">
                        {user?.email || 'analyst@sentinelx.local'}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold uppercase tracking-wider bg-red-500/10 text-[#E52D20] dark:text-[#F04444] border border-red-500/20">
                          {user?.role || 'SECURITY_ANALYST'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Logout Button with 44x44px Touch Target */}
                  <button
                    onClick={() => {
                      onClose();
                      logout();
                    }}
                    className="min-h-[44px] min-w-[44px] px-3 flex items-center gap-1.5 rounded-xl border border-red-500/20 text-[#E52D20] dark:text-[#F04444] bg-red-500/5 hover:bg-red-500/10 text-xs font-medium transition-colors cursor-pointer"
                    aria-label="Log out of SentinelX"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span className="text-[11px] font-semibold">Exit</span>
                  </button>
                </div>
              </div>

              {/* System Health Status Indicator */}
              <div className="p-3.5 rounded-2xl border border-[#E4E2DC] dark:border-[#292E3A] bg-white/70 dark:bg-[#11141C]/80 backdrop-blur-md">
                <div className="flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className={cn('animate-ping absolute inline-flex h-full w-full rounded-full opacity-75', isConnected ? 'bg-emerald-500' : 'bg-red-500')} />
                      <span className={cn('relative inline-flex rounded-full h-2.5 w-2.5', isConnected ? 'bg-emerald-500' : 'bg-red-500')} />
                    </span>
                    <span className="font-semibold text-[#181A20] dark:text-[#F4F5F8]">
                      {isConnected ? 'Detection Engine Nominal' : 'Engine Syncing...'}
                    </span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
                    14.5 EPS
                  </span>
                </div>
                <p className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF] font-mono mt-1">
                  Zero WAN egress • Offline-first sovereign broker active
                </p>
              </div>

              {/* Secondary Navigation Module List */}
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#646C7B] dark:text-[#A6AFBF] px-1 pb-1 font-semibold">
                  Extended Operations
                </div>

                <div className="space-y-1.5">
                  {filteredModules.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeModule === item.id;

                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          onNavigate(item.id);
                          onClose();
                        }}
                        className={cn(
                          'w-full min-h-[48px] px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between transition-all duration-150 cursor-pointer',
                          isActive
                            ? 'bg-[#E52D20]/10 dark:bg-[#F04444]/15 border border-[#E52D20]/30 dark:border-[#F04444]/40 text-[#E52D20] dark:text-[#F04444]'
                            : 'border border-transparent hover:border-[#E4E2DC] dark:hover:border-[#292E3A] bg-white/60 dark:bg-[#11141C]/60 hover:bg-white dark:hover:bg-[#171B25] text-[#20232B] dark:text-[#F4F5F8]'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                              isActive
                                ? 'bg-[#E52D20] text-white dark:bg-[#F04444]'
                                : 'bg-black/5 dark:bg-white/5 text-[#646C7B] dark:text-[#A6AFBF]'
                            )}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold tracking-tight truncate">
                              {item.label}
                            </div>
                            <div className="text-[10px] text-[#646C7B] dark:text-[#A6AFBF] font-mono truncate">
                              {item.description}
                            </div>
                          </div>
                        </div>

                        <ChevronRight className="w-4 h-4 text-[#A6AFBF] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
