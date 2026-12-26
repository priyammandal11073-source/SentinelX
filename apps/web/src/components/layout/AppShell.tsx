import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar, type EngineStatus } from './TopBar';
import { SocPageTransition } from '../common/SocLoadingMotion';
import { SocOrbitalBackdrop } from '../background/SocOrbitalBackdrop';
import { CommandPalette } from '../glass/CommandPalette';
import { NotificationPanel, type NotificationItem } from '../glass/NotificationPanel';
import { HelpShortcutsModal } from '../glass/HelpShortcutsModal';
import { useTheme } from '../../context/ThemeContext';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { usePlatformSettings } from '../../context/PlatformSettingsContext';
import { usePreferences } from '../../context/PreferencesContext';
import { useToast } from '../toast/ToastContext';
import { playAlertChime } from '../../lib/audio';
import {
  getDashboardMetrics,
  getAlerts,
  getIncidents,
  getSecurityAlerts,
  markSecurityAlertRead,
  markAllSecurityAlertsRead,
} from '../../services/api';

const SEVERITY_RANK: Record<string, number> = {
  INFO: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const CLOSED_ALERT_STATUSES = new Set([
  'RESOLVED',
  'CLOSED',
  'CLOSED_FALSE_POSITIVE',
  'FALSE_POSITIVE',
]);

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

interface AppShellProps {
  children: (activeModule: string, onNavigate: (moduleId: string) => void) => React.ReactNode;
  initialModule?: string;
}

export const AppShell: React.FC<AppShellProps> = ({ children, initialModule = 'dashboard' }) => {
  const { preferences, updatePreferences } = usePreferences();
  const { config } = usePlatformSettings();
  const { authFetch, isAuthenticated, logout } = useAuth();
  const {
    isConnected,
    onAlertNew,
    onAlertStatus,
    onMetricsUpdate,
    onIncidentNew,
    onIncidentStatus,
    onEndpointStatus,
    onSecurityNotification,
  } = useSocket();
  const { toast } = useToast();

  const [activeModule, setActiveModule] = useState<string>(initialModule);
  const [collapsed, setCollapsed] = useState<boolean>(preferences.sidebarState === 'collapsed');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const { theme, toggleTheme } = useTheme();
  const { navigate } = useRouter();
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);

  // Live shell telemetry state (never hardcoded)
  const [openAlertsCount, setOpenAlertsCount] = useState<number>(0);
  const [activeIncidentsCount, setActiveIncidentsCount] = useState<number>(0);
  const [pipelineEps, setPipelineEps] = useState<number | null>(null);
  const [epsHistory, setEpsHistory] = useState<number[]>([]);
  const [degradedAgentsCount, setDegradedAgentsCount] = useState<number>(0);
  const [apiReachable, setApiReachable] = useState<boolean>(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const mainRef = useRef<HTMLElement>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const chordRef = useRef<{ key: string; expiresAt: number } | null>(null);

  const handleNavigate = useCallback(
    (moduleId: string) => {
      const cleanModule = moduleId.split('?')[0].replace(/^\//, '');
      setActiveModule(cleanModule);
      navigate(moduleId.startsWith('/') ? moduleId : `/${moduleId}`);
      setIsMobileNavOpen(false);
    },
    [navigate]
  );

  // Synchronize activeModule only when initialModule prop changes (prevents 1-frame revert flicker)
  useEffect(() => {
    if (initialModule) {
      setActiveModule(initialModule);
    }
  }, [initialModule]);

  // Reset main content scroll position on route / module transition
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [activeModule]);

  // Responsive: default to icon rail collapsed mode on tablet viewports (768px-1023px)
  useEffect(() => {
    const handleViewportResize = () => {
      const width = window.innerWidth;
      if (width >= 768 && width < 1024) {
        setCollapsed(true);
      }
      if (width >= 768) {
        setIsMobileNavOpen(false);
      }
    };
    if (typeof window !== 'undefined' && window.innerWidth >= 768 && window.innerWidth < 1024) {
      setCollapsed(true);
    }
    window.addEventListener('resize', handleViewportResize);
    return () => window.removeEventListener('resize', handleViewportResize);
  }, []);



  // Sync sidebar state when Analyst Preferences change in Settings
  useEffect(() => {
    setCollapsed(preferences.sidebarState === 'collapsed');
  }, [preferences.sidebarState]);

  // Fetch initial live shell telemetry & notifications
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    const loadShellState = async () => {
      try {
        const [metricsRes, incidentsRes, alertsRes, secAlertsRes] = await Promise.all([
          getDashboardMetrics(authFetch, '24h').catch(() => null),
          getIncidents(authFetch, { limit: 100 }).catch(() => null),
          getAlerts(authFetch, { limit: 6, sort_by: 'created_at', sort_order: 'desc' }).catch(() => null),
          getSecurityAlerts(authFetch, 10).catch(() => null),
        ]);

        if (cancelled) return;

        if (metricsRes) {
          setApiReachable(true);
          setOpenAlertsCount(Number(metricsRes.open_triage_alerts ?? 0));
          const eps = Number(metricsRes.ingestion_velocity_eps ?? 0);
          setPipelineEps(eps);
          setEpsHistory((prev) => [...prev.slice(-11), eps]);
          setDegradedAgentsCount(Number(metricsRes.agent_status?.degraded ?? 0));
        } else {
          setApiReachable(false);
          setPipelineEps(null);
        }

        if (incidentsRes) {
          const activeInc = (incidentsRes.incidents || []).filter(
            (i) => i.status !== 'RESOLVED' && i.status !== 'CLOSED'
          ).length;
          setActiveIncidentsCount(activeInc);
        }

        const seededAccountAlerts: NotificationItem[] = (secAlertsRes?.alerts || []).map((sa) => ({
          id: `sec-${sa._id}`,
          title: sa.title,
          description: sa.description,
          timestamp: sa.created_at,
          type: sa.severity,
          source: sa.ip_address || 'Account Security',
          read: sa.read,
          category: 'account-security',
        }));

        const seededSocAlerts: NotificationItem[] =
          alertsRes && Array.isArray(alertsRes.alerts)
            ? alertsRes.alerts.slice(0, 6).map((al: any) => {
                const sev = String(al.severity || 'INFO').toUpperCase();
                return {
                  id: String(al.alert_id || al._id),
                  title: al.title || 'Security Alert',
                  description: al.summary || al.description || `Severity: ${sev}`,
                  timestamp: al.created_at || new Date().toISOString(),
                  type:
                    sev === 'CRITICAL'
                      ? 'critical'
                      : sev === 'HIGH'
                        ? 'high'
                        : sev === 'MEDIUM'
                          ? 'warning'
                          : 'info',
                  source: al.source_host?.hostname || al.endpoint_hostname,
                  read: CLOSED_ALERT_STATUSES.has(String(al.status || '').toUpperCase()),
                  category: 'soc',
                };
              })
            : [];

        const combined = [...seededAccountAlerts, ...seededSocAlerts]
          .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
          .slice(0, 15);
        if (combined.length > 0) {
          setNotifications((prev) => (prev.length > 0 ? prev : combined));
        }
      } catch {
        if (!cancelled) {
          setApiReachable(false);
        }
      }
    };

    loadShellState();
    const timer = window.setInterval(loadShellState, 45_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isAuthenticated, authFetch]);

  // Real-time Socket.IO shell telemetry & notification updates
  useEffect(() => {
    const unsubMetrics = onMetricsUpdate((updatedMetrics: any) => {
      if (!updatedMetrics) return;
      setApiReachable(true);
      if (updatedMetrics.open_triage_alerts !== undefined) {
        setOpenAlertsCount(Number(updatedMetrics.open_triage_alerts));
      }
      if (updatedMetrics.ingestion_velocity_eps !== undefined) {
        const eps = Number(updatedMetrics.ingestion_velocity_eps);
        setPipelineEps(eps);
        setEpsHistory((prev) => [...prev.slice(-11), eps]);
      }
      if (updatedMetrics.agent_status?.degraded !== undefined) {
        setDegradedAgentsCount(Number(updatedMetrics.agent_status.degraded));
      }
    });

    const unsubAlertStatus = onAlertStatus((data: any) => {
      const nextStatus = String(data?.status || '').toUpperCase();
      if (CLOSED_ALERT_STATUSES.has(nextStatus)) {
        setOpenAlertsCount((c) => Math.max(0, c - 1));
      }
    });

    const unsubIncidentNew = onIncidentNew(() => {
      setActiveIncidentsCount((c) => c + 1);
    });

    const unsubIncidentStatus = onIncidentStatus((data: any) => {
      const nextStatus = String(data?.status || '').toUpperCase();
      if (nextStatus === 'RESOLVED' || nextStatus === 'CLOSED') {
        setActiveIncidentsCount((c) => Math.max(0, c - 1));
      }
    });

    const unsubEndpointStatus = onEndpointStatus((ep: any) => {
      if (ep?.degraded !== undefined) {
        setDegradedAgentsCount(Number(ep.degraded));
      }
      if (ep?.hostname && (ep?.status === 'DEGRADED' || ep?.status === 'OFFLINE')) {
        setNotifications((prev) => [
          {
            id: `ep-${ep.hostname}-${Date.now()}`,
            title: `Endpoint ${ep.status === 'OFFLINE' ? 'Offline' : 'Degraded'}`,
            description: `Sensor telemetry reported ${ep.status.toLowerCase()} status on ${ep.hostname}.`,
            timestamp: new Date().toISOString(),
            type: ep.status === 'OFFLINE' ? 'critical' : 'warning',
            source: ep.hostname,
            read: false,
          },
          ...prev.slice(0, 14),
        ]);
      }
    });

    const unsubSecurity = onSecurityNotification((sec: any) => {
      if (!sec) return;
      const sev = (sec.severity || 'warning') as NotificationItem['type'];
      const item: NotificationItem = {
        id: `sec-${sec.id || Date.now()}`,
        title: sec.title || 'Account Security Event',
        description: sec.description || 'Security posture update detected.',
        timestamp: sec.created_at || new Date().toISOString(),
        type: sev,
        source: sec.ip_address || 'Account Security',
        read: false,
        category: 'account-security',
      };
      setNotifications((prev) => [item, ...prev.filter((p) => p.id !== item.id)].slice(0, 15));
      if (sev === 'critical' || sev === 'high') {
        toast.warning(item.title, item.description);
      } else {
        toast.info(item.title, item.description);
      }
    });

    return () => {
      unsubMetrics();
      unsubAlertStatus();
      unsubIncidentNew();
      unsubIncidentStatus();
      unsubEndpointStatus();
      unsubSecurity();
    };
  }, [onMetricsUpdate, onAlertStatus, onIncidentNew, onIncidentStatus, onEndpointStatus, onSecurityNotification, toast]);

  // Global keyboard shortcuts: Ctrl+K, Ctrl+B, Alt+T, ?, and G + <key> chords
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if ((e.ctrlKey || e.metaKey) && key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 'b') {
        e.preventDefault();
        setCollapsed((prev) => {
          const next = !prev;
          updatePreferences({ sidebarState: next ? 'collapsed' : 'expanded' });
          return next;
        });
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && key === 't') {
        e.preventDefault();
        toggleTheme();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey || isEditableElement(e.target)) {
        return;
      }

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setIsHelpOpen((prev) => !prev);
        return;
      }

      const now = Date.now();
      if (chordRef.current && chordRef.current.key === 'g' && now <= chordRef.current.expiresAt) {
        chordRef.current = null;
        if (key === 'd') {
          e.preventDefault();
          handleNavigate('dashboard');
        } else if (key === 'a') {
          e.preventDefault();
          handleNavigate('alerts');
        } else if (key === 'i') {
          e.preventDefault();
          handleNavigate('incidents');
        } else if (key === 'e') {
          e.preventDefault();
          handleNavigate('endpoints');
        }
        return;
      }

      if (key === 'g') {
        chordRef.current = { key: 'g', expiresAt: now + 900 };
      } else {
        chordRef.current = null;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [updatePreferences, toggleTheme, handleNavigate]);

  // Enforce configurable inactivity session timeout from Security & Auth settings
  useEffect(() => {
    const timeoutMinutes = Math.max(1, Number(config.session_timeout_minutes) || 60);
    const timeoutMs = timeoutMinutes * 60_000;
    lastActivityRef.current = Date.now();

    let lastRecorded = 0;
    const bumpActivity = () => {
      const now = Date.now();
      if (now - lastRecorded > 5_000) {
        lastRecorded = now;
        lastActivityRef.current = now;
      }
    };

    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, bumpActivity, { passive: true }));

    const intervalId = window.setInterval(async () => {
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        window.clearInterval(intervalId);
        await logout();
        navigate('/login?reason=timeout');
      }
    }, 15_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bumpActivity));
      window.clearInterval(intervalId);
    };
  }, [config.session_timeout_minutes, logout, navigate]);

  // Live alert notifications + optional Web Audio chime from Notifications settings
  useEffect(() => {
    return onAlertNew((alertData) => {
      setOpenAlertsCount((c) => c + 1);

      const rawSev = String(alertData?.severity || alertData?.alert?.severity || 'MEDIUM').toUpperCase();
      const title =
        alertData?.title ||
        alertData?.alert?.title ||
        alertData?.rule_name ||
        `${rawSev} Security Alert`;
      const host =
        alertData?.endpoint_hostname ||
        alertData?.alert?.endpoint_hostname ||
        alertData?.hostname ||
        alertData?.source_host?.hostname ||
        '';

      setNotifications((prev) => [
        {
          id: String(alertData?.alert_id || alertData?._id || `al-${Date.now()}`),
          title,
          description: alertData?.summary || (host ? `Detected on ${host}` : `Severity: ${rawSev}`),
          timestamp: alertData?.created_at || new Date().toISOString(),
          type:
            rawSev === 'CRITICAL'
              ? 'critical'
              : rawSev === 'HIGH'
                ? 'high'
                : rawSev === 'MEDIUM'
                  ? 'warning'
                  : 'info',
          source: host || undefined,
          read: false,
        },
        ...prev.slice(0, 14),
      ]);

      if (!config.notifications_enabled) return;

      const threshold = String(config.notifications_min_severity || 'HIGH').toUpperCase();
      const alertRank = SEVERITY_RANK[rawSev] ?? SEVERITY_RANK.MEDIUM;
      const minRank = SEVERITY_RANK[threshold] ?? SEVERITY_RANK.HIGH;
      if (alertRank < minRank) return;

      const detail = host ? `Endpoint: ${host}` : `Severity threshold: ${threshold}+`;

      if (rawSev === 'CRITICAL') {
        toast.error(title, detail);
      } else if (rawSev === 'HIGH') {
        toast.warning(title, detail);
      } else {
        toast.info(title, detail);
      }

      if (preferences.soundEnabled) {
        playAlertChime(rawSev);
      }
    });
  }, [
    onAlertNew,
    config.notifications_enabled,
    config.notifications_min_severity,
    preferences.soundEnabled,
    toast,
  ]);

  // Performance & Battery: Pause animations when tab is inactive/hidden
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        document.documentElement.classList.add('tab-inactive');
      } else {
        document.documentElement.classList.remove('tab-inactive');
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      document.documentElement.classList.remove('tab-inactive');
    };
  }, []);

  const engineStatus: EngineStatus =
    !apiReachable && !isConnected
      ? 'Offline'
      : !isConnected || degradedAgentsCount > 0
        ? 'Degraded'
        : 'Online';

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="sentinelx-3d-shell relative flex h-screen w-screen overflow-hidden md:p-0 md:gap-0 text-foreground transition-colors duration-200">
      {/* Primary Collapsible Borderless Sidebar blended with TopBar */}
      <Sidebar
        activeModule={activeModule}
        onSelectModule={handleNavigate}
        collapsed={collapsed}
        onToggleCollapse={() => {
          const next = !collapsed;
          setCollapsed(next);
          updatePreferences({ sidebarState: next ? 'collapsed' : 'expanded' });
        }}
        openAlertsCount={openAlertsCount}
        activeIncidentsCount={activeIncidentsCount}
        engineStatus={engineStatus}
        pipelineEps={pipelineEps}
        epsHistory={epsHistory}
        isMobileNavOpen={isMobileNavOpen}
        onCloseMobileNav={() => setIsMobileNavOpen(false)}
        theme={theme}
      />

      {/* Main View Area */}
      <div className="flex flex-1 flex-col overflow-hidden relative z-10 min-w-0">
        {/* Borderless Top Header */}
        <TopBar
          activeModule={activeModule}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenHelp={() => setIsHelpOpen(true)}
          onToggleNotifications={() => setIsNotificationsOpen((prev) => !prev)}
          isNotificationsOpen={isNotificationsOpen}
          unreadNotificationsCount={unreadNotificationsCount}
          engineStatus={engineStatus}
          pipelineEps={pipelineEps}
          onToggleMobileNav={() => setIsMobileNavOpen((prev) => !prev)}
          isMobileNavOpen={isMobileNavOpen}
        />

        {/* SOC Workspace Area — Animated orbital backdrop strictly clipped here (never behind Sidebar or TopBar) */}
        <div className="relative flex-1 overflow-hidden min-h-0">
          <SocOrbitalBackdrop />

          {/* Dynamic Main Body Content */}
          <main
            ref={mainRef}
            className="sentinelx-3d-main relative z-10 h-full overflow-y-auto px-4 sm:px-6 pt-5 pb-8 md:px-7 md:pt-6 focus:outline-none"
            tabIndex={0}
            role="region"
            aria-label="Main content"
          >
            <SocPageTransition moduleKey={activeModule}>
              {children(activeModule, handleNavigate)}
            </SocPageTransition>
          </main>
        </div>
      </div>

      {/* Liquid Glass Command Palette Modal */}
      <CommandPalette
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenHelp={() => setIsHelpOpen(true)}
      />

      {/* Liquid Glass Notification Panel Popover */}
      <NotificationPanel
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onMarkRead={(id) => {
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
          if (id.startsWith('sec-')) {
            markSecurityAlertRead(authFetch, id.slice(4)).catch(() => {});
          }
        }}
        onMarkAllRead={() => {
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          markAllSecurityAlertsRead(authFetch).catch(() => {});
        }}
        onNavigateToAlerts={() => {
          setIsNotificationsOpen(false);
          handleNavigate('alerts');
        }}
        onNavigateToEndpoints={() => {
          setIsNotificationsOpen(false);
          handleNavigate('endpoints');
        }}
        onNavigateToAccountSecurity={() => {
          setIsNotificationsOpen(false);
          setActiveModule('settings');
          navigate('/settings?section=account-security');
        }}
      />

      {/* Keyboard Shortcuts & SOC Glossary Modal (?) */}
      <HelpShortcutsModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />
    </div>
  );
};
