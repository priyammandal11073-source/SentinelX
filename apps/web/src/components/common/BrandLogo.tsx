import React from 'react';
import { cn } from '../../lib/utils';

export type BrandLogoVariant = 'full' | 'icon' | 'monochrome' | 'horizontal';
export type BrandLogoTheme = 'auto' | 'light' | 'dark';
export type BrandLogoFormat = 'svg' | 'png';
export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | number;

export interface BrandLogoProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: BrandLogoVariant;
  theme?: BrandLogoTheme;
  format?: BrandLogoFormat;
  size?: BrandLogoSize;
  priority?: boolean;
  alt?: string;
  className?: string;
}

const ICON_SIZE_CLASSES: Record<string, string> = {
  xs: 'h-4 w-4',
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
  xl: 'h-12 w-12',
  '2xl': 'h-16 w-16',
  '3xl': 'h-24 w-24',
  '4xl': 'h-32 w-32',
};

const FULL_SIZE_CLASSES: Record<string, string> = {
  xs: 'h-8 w-8',
  sm: 'h-12 w-12',
  md: 'h-16 w-16',
  lg: 'h-24 w-24',
  xl: 'h-32 w-32',
  '2xl': 'h-48 w-48',
  '3xl': 'h-64 w-64',
  '4xl': 'h-80 w-80',
};

const HORIZONTAL_ICON_SIZE: Record<string, string> = {
  xs: 'h-4 w-4',
  sm: 'h-5 w-5',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  xl: 'h-10 w-10',
  '2xl': 'h-12 w-12',
  '3xl': 'h-16 w-16',
  '4xl': 'h-20 w-20',
};

const HORIZONTAL_TEXT_SIZE: Record<string, string> = {
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-xl',
  xl: 'text-2xl',
  '2xl': 'text-3xl',
  '3xl': 'text-4xl',
  '4xl': 'text-5xl',
};

/**
 * BrandLogo — Centralized SentinelX brand asset renderer.
 *
 * Implements strict theme matching:
 * - Light backgrounds require dark emblem/wordmark ink (`logo-icon.svg`, `logo-dark.svg`)
 * - Dark backgrounds require crisp alabaster emblem/wordmark ink (`logo-icon-light.svg`, `logo-light.svg`)
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'full',
  theme = 'auto',
  format = 'svg',
  size = 'md',
  priority = true,
  alt,
  className,
  style,
  ...rest
}) => {
  const isCustomNumeric = typeof size === 'number';
  const customDimensionStyle = isCustomNumeric ? { width: size, height: size } : undefined;
  const mergedStyle = { ...customDimensionStyle, ...style };

  const ext = format === 'png' ? 'png' : 'svg';
  const defaultAlt = alt || (variant === 'icon' ? 'SentinelX Emblem' : 'SentinelX Logo');

  const renderIconImg = (iconCls: string) => {
    if (theme === 'light') {
      return (
        <img
          src={`/branding/logo-icon.${ext}`}
          alt={defaultAlt}
          className={cn('shrink-0 object-contain aspect-square', iconCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      );
    }
    if (theme === 'dark') {
      return (
        <img
          src={`/branding/logo-icon-light.${ext}`}
          alt={defaultAlt}
          className={cn('shrink-0 object-contain aspect-square', iconCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      );
    }
    return (
      <>
        <img
          src={`/branding/logo-icon.${ext}`}
          alt={defaultAlt}
          className={cn('block dark:hidden shrink-0 object-contain aspect-square', iconCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
        <img
          src={`/branding/logo-icon-light.${ext}`}
          alt={defaultAlt}
          className={cn('hidden dark:block shrink-0 object-contain aspect-square', iconCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      </>
    );
  };

  // 1. Horizontal Lockup (Emblem + Typographic Wordmark)
  if (variant === 'horizontal') {
    const iconCls = typeof size === 'string' ? HORIZONTAL_ICON_SIZE[size] || 'h-6 w-6' : 'h-6 w-6';
    const textCls = typeof size === 'string' ? HORIZONTAL_TEXT_SIZE[size] || 'text-base' : 'text-base';

    return (
      <div
        className={cn('inline-flex items-center gap-2 select-none', className)}
        style={mergedStyle}
        {...rest}
      >
        {renderIconImg(iconCls)}
        <span className={cn('font-bold tracking-tight text-foreground leading-none', textCls)}>
          Sentinel<span className="text-[var(--red,#B91C1C)]">X</span>
        </span>
      </div>
    );
  }

  // 2. Icon-only Emblem
  if (variant === 'icon') {
    const iconSizeCls = typeof size === 'string' ? ICON_SIZE_CLASSES[size] || 'h-8 w-8' : 'h-full w-full';

    return (
      <div
        className={cn('inline-flex items-center justify-center shrink-0', className)}
        style={mergedStyle}
        {...rest}
      >
        {renderIconImg(iconSizeCls)}
      </div>
    );
  }

  // 3. Monochrome Silhouette
  if (variant === 'monochrome') {
    const monoSizeCls = typeof size === 'string' ? FULL_SIZE_CLASSES[size] || 'h-16 w-16' : '';

    return (
      <div
        className={cn('inline-flex items-center justify-center shrink-0', className)}
        style={mergedStyle}
        {...rest}
      >
        <img
          src="/branding/logo-monochrome.svg"
          alt={defaultAlt}
          className={cn('shrink-0 object-contain aspect-square', monoSizeCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      </div>
    );
  }

  // 4. Full Artwork Lockup (Theme-aware)
  const fullSizeCls = typeof size === 'string' ? FULL_SIZE_CLASSES[size] || 'h-16 w-16' : '';

  // Forced light theme (dark wordmark text on light background)
  if (theme === 'light') {
    return (
      <div
        className={cn('inline-flex items-center justify-center shrink-0', className)}
        style={mergedStyle}
        {...rest}
      >
        <img
          src={`/branding/logo-dark.${ext}`}
          alt={defaultAlt}
          className={cn('shrink-0 object-contain aspect-square', fullSizeCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      </div>
    );
  }

  // Forced dark theme (white wordmark text on dark background)
  if (theme === 'dark') {
    return (
      <div
        className={cn('inline-flex items-center justify-center shrink-0', className)}
        style={mergedStyle}
        {...rest}
      >
        <img
          src={`/branding/logo-light.${ext}`}
          alt={defaultAlt}
          className={cn('shrink-0 object-contain aspect-square', fullSizeCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      </div>
    );
  }

  // Automatic theme switching (Zero-flash Tailwind dark: selector)
  return (
    <div
      className={cn('inline-flex items-center justify-center shrink-0', className)}
      style={mergedStyle}
      {...rest}
    >
      {/* Light theme: displays logo-dark (dark charcoal typography) */}
      <img
        src={`/branding/logo-dark.${ext}`}
        alt={defaultAlt}
        className={cn('block dark:hidden shrink-0 object-contain aspect-square', fullSizeCls)}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
      />
      {/* Dark theme: displays logo-light (crisp white typography) */}
      <img
        src={`/branding/logo-light.${ext}`}
        alt={defaultAlt}
        className={cn('hidden dark:block shrink-0 object-contain aspect-square', fullSizeCls)}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
      />
    </div>
  );
};
