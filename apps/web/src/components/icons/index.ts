export * from './iconBase';
export * from './socIcons';
export * from './socSquircleIcons';
export * from './uiIcons';

import type { SentinelIcon } from './iconBase';
import { SENTINEL_SQUIRCLE_ICONS } from './socSquircleIcons';

/**
 * Centralized SentinelX Module Icon Registry
 * Maps route/module IDs to their tile-less Sample 1 Segmented Color-Blocking icon.
 */
export const SENTINEL_MODULE_ICONS: Record<string, SentinelIcon> = SENTINEL_SQUIRCLE_ICONS;
