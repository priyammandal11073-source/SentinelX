import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    fontWeight: {
      thin: '400',
      extralight: '400',
      light: '400',
      normal: '500',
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
        'glass-floating': 'var(--glass-shadow-prominent), 0 0 25px -4px rgba(99, 102, 241, 0.28)',
        'glass-glow-primary': '0 0 25px -5px rgba(59, 130, 246, 0.35)',
        'glass-glow-critical': '0 0 25px -5px rgba(239, 68, 68, 0.35)',
        'glass-glow-online': '0 0 20px -5px rgba(34, 197, 94, 0.35)',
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
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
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
    },
  },
  plugins: [],
};

export default config;
