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
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        surface: {
          DEFAULT: 'hsl(var(--surface))',
          elevated: 'hsl(var(--surface-elevated))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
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
          'Roboto',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif',
        ],
        condensed: [
          '"Roboto Condensed"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          '"Cascadia Code"',
          '"Segoe UI Mono"',
          'Consolas',
          'Menlo',
          'Monaco',
          '"Courier New"',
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
        instant: '120ms',
        fast: '180ms',
        standard: '250ms',
        page: '300ms',
        max: '400ms',
      },
      transitionTimingFunction: {
        enter: 'cubic-bezier(0.22, 1, 0.36, 1)',
        exit: 'cubic-bezier(0.22, 1, 0.36, 1)',
        standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
        snappy: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
