import React from 'react';
import { cn } from '../../lib/utils';

export type BrandLogoVariant =
  | 'full'
  | 'icon'
  | 'icon-mono'
  | 'monochrome'
  | 'horizontal'
  | 'wordmark'
  | 'app-icon';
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

// Horizontal lockup is 757x256 (2.96:1 aspect ratio) — scale by height with w-auto to prevent distortion.
const HORIZONTAL_HEIGHT_CLASSES: Record<string, string> = {
  xs: 'h-6 w-auto',
  sm: 'h-7 w-auto',
  md: 'h-9 w-auto',
  lg: 'h-11 w-auto',
  xl: 'h-12 w-auto',
  '2xl': 'h-16 w-auto',
  '3xl': 'h-20 w-auto',
  '4xl': 'h-24 w-auto',
};

// Wordmark only is 545x128 (4.26:1 aspect ratio) — scale by height with w-auto.
const WORDMARK_HEIGHT_CLASSES: Record<string, string> = {
  xs: 'h-4 w-auto',
  sm: 'h-5 w-auto',
  md: 'h-6 w-auto',
  lg: 'h-8 w-auto',
  xl: 'h-10 w-auto',
  '2xl': 'h-12 w-auto',
  '3xl': 'h-16 w-auto',
  '4xl': 'h-20 w-auto',
};

/**
 * BrandLogo — Centralized SentinelX Apex Vulpine brand asset renderer.
 *
 * Strictly follows BRAND_GUIDELINES.md surface polarity:
 * - Light surface (`theme="light"`): dark ink assets (`logo-icon.svg`, `logo-horizontal-dark.svg`, `logo-dark.svg`, `logo-wordmark.svg`)
 * - Dark surface (`theme="dark"`): light ink assets (`logo-icon-light.svg`, `logo-horizontal-light.svg`, `logo-light.svg`, `logo-wordmark-light.svg`)
 * - Auto (`theme="auto"`): zero-flash Tailwind `dark:` switching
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
  const isWideVariant = variant === 'horizontal' || variant === 'wordmark';
  const isCustomNumeric = typeof size === 'number';
  const customDimensionStyle = isCustomNumeric
    ? isWideVariant
      ? { height: size, width: 'auto' }
      : { width: size, height: size }
    : undefined;
  const mergedStyle = { ...customDimensionStyle, ...style };

  const ext = format === 'png' ? 'png' : 'svg';
  const defaultAlt =
    alt ||
    (variant === 'icon' || variant === 'icon-mono'
      ? 'SentinelX Emblem'
      : variant === 'app-icon'
      ? 'SentinelX App Icon'
      : variant === 'wordmark'
      ? 'SentinelX Wordmark'
      : 'SentinelX Logo');

  const renderDualAsset = (lightSurfaceSrc: string, darkSurfaceSrc: string, imgCls: string) => {
    const imgStyle = isCustomNumeric && isWideVariant ? { height: size, width: 'auto' } : undefined;
    if (theme === 'light') {
      return (
        <img
          src={lightSurfaceSrc}
          alt={defaultAlt}
          style={imgStyle}
          className={cn('shrink-0 object-contain', imgCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      );
    }
    if (theme === 'dark') {
      return (
        <img
          src={darkSurfaceSrc}
          alt={defaultAlt}
          style={imgStyle}
          className={cn('shrink-0 object-contain', imgCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      );
    }
    return (
      <>
        <img
          src={lightSurfaceSrc}
          alt={defaultAlt}
          style={imgStyle}
          className={cn('block dark:hidden shrink-0 object-contain', imgCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
        <img
          src={darkSurfaceSrc}
          alt={defaultAlt}
          style={imgStyle}
          className={cn('hidden dark:block shrink-0 object-contain', imgCls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      </>
    );
  };

  // 1. Horizontal Lockup (Official 2.96:1 SVG/PNG lockup — navbars, headers, footers, sidebars)
  if (variant === 'horizontal') {
    const cls = typeof size === 'string' ? HORIZONTAL_HEIGHT_CLASSES[size] || 'h-9 w-auto' : 'h-full w-auto';
    return (
      <div
        className={cn('inline-flex items-center shrink-0 select-none', className)}
        style={mergedStyle}
        {...rest}
      >
        {renderDualAsset(
          `/branding/logo-horizontal-dark.${ext}`,
          `/branding/logo-horizontal-light.${ext}`,
          cls
        )}
      </div>
    );
  }

  // 2. Wordmark Only (Official 4.26:1 geometric SVG logotype)
  if (variant === 'wordmark') {
    const cls = typeof size === 'string' ? WORDMARK_HEIGHT_CLASSES[size] || 'h-6 w-auto' : 'h-full w-auto';
    return (
      <div
        className={cn('inline-flex items-center shrink-0 select-none', className)}
        style={mergedStyle}
        {...rest}
      >
        {renderDualAsset('/branding/logo-wordmark.svg', '/branding/logo-wordmark-light.svg', cls)}
      </div>
    );
  }

  // 3. App Icon (Self-contained dark obsidian rounded tile with emblem)
  if (variant === 'app-icon') {
    const cls = typeof size === 'string' ? ICON_SIZE_CLASSES[size] || 'h-8 w-8' : 'h-full w-full';
    return (
      <div
        className={cn('inline-flex items-center justify-center shrink-0 select-none', className)}
        style={mergedStyle}
        {...rest}
      >
        <img
          src="/branding/app-icon.svg"
          alt={defaultAlt}
          className={cn('shrink-0 object-contain aspect-square', cls)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
        />
      </div>
    );
  }

  // 4. Icon-only Emblem (Theme-aware Apex Vulpine emblem)
  if (variant === 'icon') {
    const cls = typeof size === 'string' ? ICON_SIZE_CLASSES[size] || 'h-8 w-8' : 'h-full w-full';
    return (
      <div
        className={cn('inline-flex items-center justify-center shrink-0 select-none', className)}
        style={mergedStyle}
        {...rest}
      >
        {renderDualAsset(
          `/branding/logo-icon.${ext}`,
          `/branding/logo-icon-light.${ext}`,
          cn('aspect-square', cls)
        )}
      </div>
    );
  }

  // 5. Monochrome Icon-only Emblem (Single-color silhouette for colored tiles/badges)
  if (variant === 'icon-mono') {
    const cls = typeof size === 'string' ? ICON_SIZE_CLASSES[size] || 'h-8 w-8' : 'h-full w-full';
    return (
      <div
        className={cn('inline-flex items-center justify-center shrink-0 select-none', className)}
        style={mergedStyle}
        {...rest}
      >
        {renderDualAsset(
          '/branding/logo-icon-mono-black.svg',
          '/branding/logo-icon-mono-white.svg',
          cn('aspect-square', cls)
        )}
      </div>
    );
  }

  // 6. Monochrome Stacked Silhouette (Theme-aware)
  if (variant === 'monochrome') {
    const cls = typeof size === 'string' ? FULL_SIZE_CLASSES[size] || 'h-16 w-16' : 'h-full w-full';
    return (
      <div
        className={cn('inline-flex items-center justify-center shrink-0 select-none', className)}
        style={mergedStyle}
        {...rest}
      >
        {renderDualAsset(
          '/branding/logo-monochrome.svg',
          '/branding/logo-monochrome-white.svg',
          cn('aspect-square', cls)
        )}
      </div>
    );
  }

  // 7. Full Stacked Square Lockup (Theme-aware)
  const fullCls = typeof size === 'string' ? FULL_SIZE_CLASSES[size] || 'h-16 w-16' : 'h-full w-full';
  return (
    <div
      className={cn('inline-flex items-center justify-center shrink-0 select-none', className)}
      style={mergedStyle}
      {...rest}
    >
      {renderDualAsset(
        `/branding/logo-dark.${ext}`,
        `/branding/logo-light.${ext}`,
        cn('aspect-square', fullCls)
      )}
    </div>
  );
};
