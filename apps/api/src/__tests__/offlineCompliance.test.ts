import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { env } from '../config/env.js';

describe('Offline-First Architecture & CDN Absence Tests', () => {
  const rootDir = path.resolve(__dirname, '../../../../');
  const indexHtmlPath = path.resolve(rootDir, 'apps/web/index.html');
  const tailwindConfigPath = path.resolve(rootDir, 'apps/web/tailwind.config.ts');
  const dockerComposePath = path.resolve(rootDir, 'docker-compose.db.yml');

  it('should verify apps/web/index.html does not load Google Fonts or external CDNs', () => {
    expect(fs.existsSync(indexHtmlPath)).toBe(true);
    const htmlContent = fs.readFileSync(indexHtmlPath, 'utf-8');

    // Verify absence of Google Fonts CDN
    expect(htmlContent).not.toContain('fonts.googleapis.com');
    expect(htmlContent).not.toContain('fonts.gstatic.com');

    // Verify absence of third-party public CDNs
    expect(htmlContent).not.toContain('cdnjs.cloudflare.com');
    expect(htmlContent).not.toContain('cdn.jsdelivr.net');
    expect(htmlContent).not.toContain('unpkg.com');

    // Verify no remote stylesheet or script tags
    const remoteLinkMatch = htmlContent.match(/<link[^>]+href=["']https?:\/\/[^"']+["']/gi);
    expect(remoteLinkMatch).toBeNull();

    const remoteScriptMatch = htmlContent.match(/<script[^>]+src=["']https?:\/\/[^"']+["']/gi);
    expect(remoteScriptMatch).toBeNull();
  });

  it('should verify apps/web/tailwind.config.ts configures offline system font fallbacks', () => {
    expect(fs.existsSync(tailwindConfigPath)).toBe(true);
    const tailwindContent = fs.readFileSync(tailwindConfigPath, 'utf-8');

    // Must include system font fallbacks for sans
    expect(tailwindContent).toContain('-apple-system');
    expect(tailwindContent).toContain('BlinkMacSystemFont');
    expect(tailwindContent).toContain('sans-serif');

    // Must include monospace fallbacks
    expect(tailwindContent).toContain('Consolas');
    expect(tailwindContent).toContain('monospace');
  });

  it('should verify core API configuration defaults to offline loopback endpoints', () => {
    // API should default to localhost / 127.0.0.1 for all internal and database services
    expect(env.MONGO_URI).toMatch(/^mongodb:\/\/(127\.0\.0\.1|localhost)/);
    expect(env.DETECTION_SERVICE_URL).toMatch(/^https?:\/\/(127\.0\.0\.1|localhost)/);
    expect(env.CORS_ORIGIN).toMatch(/^https?:\/\/(127\.0\.0\.1|localhost)/);
  });

  it('should verify docker-compose.db.yml binds MongoDB strictly to local loopback', () => {
    expect(fs.existsSync(dockerComposePath)).toBe(true);
    const composeContent = fs.readFileSync(dockerComposePath, 'utf-8');

    // MongoDB port mapping must bind to 127.0.0.1, not 0.0.0.0:27017 or unrestricted :27017
    expect(composeContent).toContain('127.0.0.1:27017:27017');
    expect(composeContent).not.toContain('"0.0.0.0:27017:27017"');
  });
});

