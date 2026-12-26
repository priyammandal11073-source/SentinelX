import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

interface RouterContextType {
  path: string;
  search: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextType | undefined>(undefined);

function escapeCssSelectorValue(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, '');
}

function extractPathname(to: string): string {
  if (typeof window === 'undefined') {
    return to.split('?')[0].split('#')[0] || '/';
  }
  try {
    return new URL(to, window.location.origin).pathname || '/';
  } catch {
    return to.split('?')[0].split('#')[0] || '/';
  }
}

function extractSearch(to: string): string {
  if (typeof window === 'undefined') {
    const withoutHash = to.split('#')[0];
    const qIdx = withoutHash.indexOf('?');
    return qIdx >= 0 ? withoutHash.slice(qIdx) : '';
  }
  try {
    return new URL(to, window.location.origin).search || '';
  } catch {
    const withoutHash = to.split('#')[0];
    const qIdx = withoutHash.indexOf('?');
    return qIdx >= 0 ? withoutHash.slice(qIdx) : '';
  }
}

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [path, setPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.location.pathname || '/';
    }
    return '/';
  });
  const [search, setSearch] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.location.search || '';
    }
    return '';
  });
  const pendingTimersRef = useRef<number[]>([]);

  const scheduleTimer = useCallback((fn: () => void, delayMs: number) => {
    if (typeof window === 'undefined') return;
    const id = window.setTimeout(() => {
      pendingTimersRef.current = pendingTimersRef.current.filter((t) => t !== id);
      fn();
    }, delayMs);
    pendingTimersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      pendingTimersRef.current.forEach((id) => window.clearTimeout(id));
      pendingTimersRef.current = [];
    };
  }, []);

  // Helper to scroll to target element with offset and fallback alias resolution
  const scrollToTarget = useCallback((targetId: string): boolean => {
    if (typeof window === 'undefined') return false;
    const cleanId = targetId.toLowerCase().replace('#', '').trim();
    if (!cleanId) return false;

    // Prefer mapping friendly IDs to the 6 continuous 3D chapter containers
    const TARGET_MAP: Record<string, string[]> = {
      overview: ['overview', 'hero'],
      world: ['overview', 'hero'],
      capabilities: ['capabilities'],
      detection: ['detection', 'detect'],
      detect: ['detection', 'detect'],
      monitor: ['detection', 'capabilities'],
      observe: ['capabilities', 'detection'],
      response: ['response', 'respond'],
      respond: ['response', 'respond'],
      visibility: ['visibility', 'investigate'],
      investigate: ['visibility', 'investigate'],
      architecture: ['architecture'],
      deploy: ['deploy', 'guardian'],
      guardian: ['deploy', 'guardian'],
      platform: ['architecture', 'capabilities'],
    };

    const candidates = TARGET_MAP[cleanId] || [cleanId];
    let el: HTMLElement | null = null;

    for (const candidate of candidates) {
      const found = document.getElementById(candidate);
      if (found) {
        // If this is a 0-height empty anchor span, prefer its parent section
        if (found.tagName === 'SPAN' && (found.offsetHeight === 0 || found.clientHeight === 0)) {
          const parentSection = found.closest('section');
          if (parentSection) {
            el = parentSection;
            break;
          }
        }
        el = found;
        break;
      }
    }

    if (!el) {
      const safeId = escapeCssSelectorValue(cleanId);
      if (safeId) {
        el = document.querySelector(`section[id*="${safeId}"]`) || document.querySelector(`[id*="${safeId}"]`);
      }
    }

    if (el) {
      if (cleanId === 'overview' || cleanId === 'hero') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return true;
      }

      const NAVBAR_OFFSET = el.id.startsWith('scene-') ? 0 : 72;
      const rect = el.getBoundingClientRect();
      const initialY = window.scrollY;
      const targetY = Math.max(0, Math.round(rect.top + window.scrollY - NAVBAR_OFFSET));

      try {
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      } catch {
        window.scrollTo(0, targetY);
      }

      // Safety fallback: only intervene if browser smooth scrolling completely failed to start
      const targetEl = el;
      scheduleTimer(() => {
        const currentY = window.scrollY;
        // If scroll position hasn't moved at all from the start, fall back to scrollIntoView
        if (Math.abs(currentY - initialY) < 10 && Math.abs(currentY - targetY) > 40) {
          try {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } catch {
            window.scrollTo(0, targetY);
          }
        }
      }, 250);

      return true;
    }
    return false;
  }, [scheduleTimer]);

  const navigate = useCallback((to: string) => {
    if (typeof window === 'undefined') return;

    // Handle in-page hash links (e.g. #capabilities or /#capabilities)
    if (to.startsWith('#')) {
      const targetId = to.substring(1);
      if (window.location.pathname !== '/' && window.location.pathname !== '') {
        window.history.pushState(null, '', `/${to}`);
        setPath('/');
        setSearch('');
        scheduleTimer(() => {
          scrollToTarget(targetId);
        }, 120);
      } else {
        const scrolled = scrollToTarget(targetId);
        if (!scrolled) {
          requestAnimationFrame(() => scrollToTarget(targetId));
        }
        window.history.pushState(null, '', to);
      }
      return;
    }

    if (to.includes('#')) {
      const [targetPath, hash] = to.split('#');
      const currentPath = window.location.pathname;
      const normalizedTargetPath = extractPathname(targetPath || '/');
      if (normalizedTargetPath === currentPath || (targetPath === '' && (currentPath === '/' || currentPath === ''))) {
        if (scrollToTarget(hash)) {
          window.history.pushState(null, '', to.startsWith('/') ? to : `#${hash}`);
          setSearch(extractSearch(to));
          return;
        }
      } else {
        window.history.pushState(null, '', to);
        setPath(normalizedTargetPath);
        setSearch(extractSearch(to));
        scheduleTimer(() => {
          scrollToTarget(hash);
        }, 120);
        return;
      }
    }

    // Standard path navigation: preserve query string in URL while storing pathname & search in route state
    window.history.pushState(null, '', to);
    setPath(extractPathname(to));
    setSearch(extractSearch(to));
    window.scrollTo(0, 0);
  }, [scheduleTimer, scrollToTarget]);

  // Handle browser back/forward and hash changes
  useEffect(() => {
    const handlePopState = () => {
      setPath(window.location.pathname || '/');
      setSearch(window.location.search || '');
      if (window.location.hash) {
        scrollToTarget(window.location.hash.substring(1));
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [scrollToTarget]);

  // Initial scroll if page loaded with a hash anchor
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const hash = window.location.hash.substring(1);
      if (hash) {
        const timer = setTimeout(() => {
          scrollToTarget(hash);
        }, 150);
        return () => clearTimeout(timer);
      }
    }
  }, [scrollToTarget]);

  return (
    <RouterContext.Provider value={{ path, search, navigate }}>
      {children}
    </RouterContext.Provider>
  );
};

export const useRouter = () => {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error('useRouter must be used within a RouterProvider');
  }
  return context;
};

