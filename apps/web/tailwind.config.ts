import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    fontWeight: {
      thin: '100',
      extralight: '200',
      light: '300',
      normal: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
      extrabold: '800',
      black: '900',
    },
    extend: {
      colors: {
        // Core Brand Palette + Supporting Semantic Colors
        white: '#FFF0DC',
        black: '#0B090A',
        brand: {
          crimson: '#790B13',
          cream: '#FFF0DC',
          obsidian: '#0B090A',
          charcoal: '#171416',
          burgundy: {
            dark: '#2B090E',
            muted: '#4A111A',
          },
        },
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        surface: {
          DEFAULT: 'hsl(var(--surface))',
          elevated: 'hsl(var(--surface-elevated))',
        },
        muted: {
          DEFAULT: 'hsl(var(--surface-muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        card: 'var(--card)',
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        severity: {
          critical: 'hsl(var(--severity-critical))',
          high: 'hsl(var(--severity-high))',
          medium: 'hsl(var(--severity-medium))',
          low: 'hsl(var(--severity-low))',
          info: 'hsl(var(--severity-info))',
        },
        status: {
          online: 'hsl(var(--status-online))',
          offline: 'hsl(var(--status-offline))',
          degraded: 'hsl(var(--status-degraded))',
        },
        // Semantic Typography Tokens (WCAG 2.2 AA Compliant)
        text: {
          primary: 'hsl(var(--text-primary))',
          secondary: 'hsl(var(--text-secondary))',
          muted: 'hsl(var(--text-muted))',
          disabled: 'hsl(var(--text-disabled))',
          interactive: 'hsl(var(--text-interactive))',
          'interactive-hover': 'hsl(var(--text-interactive-hover))',
          link: 'hsl(var(--text-link))',
          'link-hover': 'hsl(var(--text-link-hover))',
          placeholder: 'hsl(var(--text-placeholder))',
        },
        // Liquid Glass Semantic Colors
        glass: {
          subtle: 'var(--glass-bg-subtle)',
          regular: 'var(--glass-bg-regular)',
          prominent: 'var(--glass-bg-prominent)',
          interactive: 'var(--glass-bg-interactive)',
          pill: 'var(--glass-bg-pill)',
          'solid-backing': 'var(--glass-solid-backing)',
          border: 'var(--glass-border)',
          highlight: 'var(--glass-border-highlight)',
          'border-pill': 'var(--glass-border-pill)',
        },
      },
      opacity: {
        12: '0.12',
        14: '0.14',
        18: '0.18',
      },
      boxShadow: {
        'glass-subtle': 'var(--glass-shadow-subtle)',
        'glass-regular': 'var(--glass-shadow-regular)',
        'glass-prominent': 'var(--glass-shadow-prominent)',
        'glass-interactive': 'var(--glass-shadow-interactive)',
        'glass-pill': 'var(--glass-shadow-pill)',
        'glass-floating': '0 20px 48px -12px rgba(0, 0, 0, 0.45)',
        'glass-glow-primary': 'none',
        'glass-glow-critical': 'none',
        'glass-glow-online': 'none',
      },
      backdropBlur: {
        xs: '3px',
        glass: '16px',
        'glass-prominent': '24px',
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          'sans-serif',
        ],
        condensed: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'Consolas',
          'monospace',
        ],
      },
      borderRadius: {
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        '2xl': '20px',
        '3xl': '24px',
      },
      transitionDuration: {
        instant: '100ms',
        fast: '150ms',
        standard: '220ms',
        page: '260ms',
        max: '290ms',
        modal: '240ms',
        drawer: '280ms',
      },
      transitionTimingFunction: {
        enter: 'cubic-bezier(0.23, 1, 0.32, 1)',
        exit: 'cubic-bezier(0.23, 1, 0.32, 1)',
        standard: 'cubic-bezier(0.23, 1, 0.32, 1)',
        snappy: 'cubic-bezier(0.23, 1, 0.32, 1)',
        'in-out-quint': 'cubic-bezier(0.77, 0, 0.175, 1)',
        drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
