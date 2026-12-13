import React, { useEffect, useRef } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useTheme } from '../../context/ThemeContext';
import { useReducedMotionPreference } from '../../lib/motion';

import type { SentinelXHudMode } from '../../types/sentinelx-hud';

const APP_SCROLLER_SELECTOR = 'main.sentinelx-3d-main';

interface HudTargetConfig {
  mode: SentinelXHudMode;
  intensity: number;
  scroller: string | null;
}

function resolveHudConfig(path: string): HudTargetConfig | null {
  const normalized = path.split('?')[0].trim() || '/';
  // Landing page renders its own dedicated single-canvas Three.js PersistentWorld
  if (normalized === '/' || normalized === '') {
    return null;
  }
  if (normalized === '/login' || normalized === '/signup') {
    return { mode: 'login', intensity: 0.9, scroller: null };
  }
  return { mode: 'soc', intensity: 0.65, scroller: APP_SCROLLER_SELECTOR };
}

export const SentinelXHudHost: React.FC = () => {
  const { path } = useRouter();
  const { getChosenTheme } = useTheme();
  const isReducedMotion = useReducedMotionPreference();
  const hudSpeed = isReducedMotion ? 0 : 1;
  const config = resolveHudConfig(path);

  const scriptReadyRef = useRef<boolean>(false);
  const activeConfigRef = useRef<{
    mode: SentinelXHudMode;
    intensity: number;
    speed: number;
    scrollerSelector: string | null;
    scrollerElement: Element | null;
  } | null>(null);

  // Client-only dynamic import once at root layout, destroy cleanly on unmount
  useEffect(() => {
    let cancelled = false;

    import('../../lib/sentinelx-scenes.js')
      .then(() => {
        if (cancelled) {
          window.SentinelXHUD?.destroy();
          return;
        }
        scriptReadyRef.current = true;
        window.dispatchEvent(new CustomEvent('sentinelx:hud-loaded'));
      })
      .catch((err) => {
        console.error('[SentinelXHudHost] Failed to load sentinelx-scenes.js:', err);
      });

    return () => {
      cancelled = true;
      scriptReadyRef.current = false;
      activeConfigRef.current = null;
      window.SentinelXHUD?.destroy();
    };
  }, []);

  // Re-initialize only when intensity or target scroll container changes across routes
  useEffect(() => {
    let cancelled = false;
    let observer: MutationObserver | null = null;

    const trySync = () => {
      if (cancelled || !scriptReadyRef.current || !window.SentinelXHUD) {
        return;
      }

      if (!config) {
        if (activeConfigRef.current !== null) {
          activeConfigRef.current = null;
          window.SentinelXHUD.destroy();
        }
        return;
      }

      const targetEl = config.scroller ? document.querySelector(config.scroller) : null;
      if (config.scroller && !targetEl) {
        // Wait for inner scroll panel (<main class="sentinelx-3d-main">) to mount
        return;
      }

      const prev = activeConfigRef.current;
      const unchanged =
        prev !== null &&
        prev.mode === config.mode &&
        prev.intensity === config.intensity &&
        prev.speed === hudSpeed &&
        prev.scrollerSelector === config.scroller &&
        prev.scrollerElement === targetEl;

      if (unchanged) {
        return;
      }

      activeConfigRef.current = {
        mode: config.mode,
        intensity: config.intensity,
        speed: hudSpeed,
        scrollerSelector: config.scroller,
        scrollerElement: targetEl,
      };

      window.SentinelXHUD.init({
        theme: getChosenTheme(),
        mode: config.mode,
        intensity: config.intensity,
        speed: hudSpeed,
        scroller: config.scroller,
      });
    };

    trySync();

    if (config?.scroller && !document.querySelector(config.scroller) && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        if (document.querySelector(config.scroller!)) {
          observer?.disconnect();
          observer = null;
          trySync();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }

    const onLoaded = () => trySync();
    window.addEventListener('sentinelx:hud-loaded', onLoaded);

    return () => {
      cancelled = true;
      window.removeEventListener('sentinelx:hud-loaded', onLoaded);
      if (observer) {
        observer.disconnect();
      }
    };
  }, [config?.mode, config?.intensity, config?.scroller, hudSpeed, getChosenTheme]);

  return null;
};
