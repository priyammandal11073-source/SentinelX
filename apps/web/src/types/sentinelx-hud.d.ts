export type SentinelXTheme = 'dark' | 'light';

export type SentinelXSceneName =
  | 'core'
  | 'monitor'
  | 'investigate'
  | 'detect'
  | 'respond';

export type SentinelXHudMode = 'soc' | 'login';

export interface SentinelXHudOptions {
  theme?: SentinelXTheme | null;
  mode?: SentinelXHudMode;
  scrollTheme?: boolean;
  intensity?: number;
  speed?: number;
  scroller?: string | null;
}

export interface SentinelXHudApi {
  init: (options?: SentinelXHudOptions) => void;
  setTheme: (theme: SentinelXTheme) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    SentinelXHUD?: SentinelXHudApi;
    addEventListener(
      type: 'sentinelx:theme',
      listener: (event: CustomEvent<{ theme: SentinelXTheme }>) => void,
      options?: boolean | AddEventListenerOptions
    ): void;
    removeEventListener(
      type: 'sentinelx:theme',
      listener: (event: CustomEvent<{ theme: SentinelXTheme }>) => void,
      options?: boolean | EventListenerOptions
    ): void;
  }
}

declare module '*sentinelx-scenes.js' {}
