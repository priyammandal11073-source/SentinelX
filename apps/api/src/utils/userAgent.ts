import { Request } from 'express';

export interface ParsedDeviceInfo {
  browser: string;
  os: string;
  device_name: string;
  user_agent: string;
}

/**
 * Normalizes a client IP address from headers/socket (takes first forwarded IP, strips IPv4-mapped IPv6 prefix).
 */
export function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  let raw = '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    raw = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    raw = String(forwarded[0]).split(',')[0].trim();
  } else {
    raw = req.ip || req.socket?.remoteAddress || '127.0.0.1';
  }
  return raw.replace(/^::ffff:/i, '') || '127.0.0.1';
}

/**
 * Parses a User-Agent header into human-readable browser, OS, and device label.
 * Used strictly for operator session visibility & anomaly notifications (never as a security guarantee).
 */
export function parseUserAgent(userAgentHeader?: string): ParsedDeviceInfo {
  const ua = (userAgentHeader || 'Unknown').trim();

  let browser = 'Unknown Browser';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua) && !/Chromium|Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome|Chromium|Edg\//i.test(ua)) browser = 'Safari';
  else if (/curl\//i.test(ua)) browser = 'cURL';
  else if (/node|undici|supertest|vitest/i.test(ua)) browser = 'API Client';

  let os = 'Unknown OS';
  if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10/11';
  else if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : 'macOS';
  } else if (/Android/i.test(ua)) os = 'Android';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let deviceType = 'Desktop';
  if (/Mobile|iPhone|Android.*Mobile/i.test(ua)) deviceType = 'Mobile';
  else if (/iPad|Tablet/i.test(ua)) deviceType = 'Tablet';
  else if (browser === 'API Client' || browser === 'cURL') deviceType = 'CLI / Automated';

  const device_name =
    os === 'Unknown OS' && browser === 'Unknown Browser'
      ? 'Unknown Device'
      : `${browser} on ${os} (${deviceType})`;

  return {
    browser,
    os,
    device_name,
    user_agent: ua.slice(0, 512),
  };
}
