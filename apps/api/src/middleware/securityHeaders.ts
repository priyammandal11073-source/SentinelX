import { Request, Response, NextFunction } from 'express';

/**
 * Hardens HTTP response headers across all API endpoints against clickjacking,
 * MIME-type sniffing, cross-site scripting, and framing vulnerabilities.
 */
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  // Prevent MIME-sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevent framing / clickjacking attacks
  res.setHeader('X-Frame-Options', 'DENY');

  // Cross-site scripting legacy filter disable (standard modern defense)
  res.setHeader('X-XSS-Protection', '0');

  // Enforce HSTS (1 year, subdomains)
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Restrict content sources and disallow framing
  res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none';");

  next();
}
