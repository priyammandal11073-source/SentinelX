import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const RAW_API_TARGET = (process.env.VITE_API_URL || '').trim();
let API_TARGET = 'http://localhost:3000';
let API_TARGET_ORIGIN = 'http://localhost:3000';
if (RAW_API_TARGET) {
  try {
    const parsed = new URL(RAW_API_TARGET);
    API_TARGET = RAW_API_TARGET;
    API_TARGET_ORIGIN = parsed.origin;
  } catch {
    // Ignore relative VITE_API_URL (e.g. "/api") during dev proxy setup and keep default localhost target
  }
}

function attachOriginRewrite(proxy: any) {
  const rewrite = (proxyReq: any) => {
    if (proxyReq.getHeader('origin')) {
      proxyReq.setHeader('origin', API_TARGET_ORIGIN);
    }
    const referer = proxyReq.getHeader('referer');
    if (typeof referer === 'string') {
      try {
        const refUrl = new URL(referer);
        proxyReq.setHeader('referer', `${API_TARGET_ORIGIN}${refUrl.pathname}${refUrl.search}`);
      } catch {
        // Ignore malformed referer
      }
    }
  };
  proxy.on('proxyReq', rewrite);
  proxy.on('proxyReqWs', rewrite);
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-motion': ['motion', 'gsap', '@gsap/react'],
          'vendor-three': ['three'],
          'vendor-net': ['socket.io-client', '@simplewebauthn/browser', 'qrcode'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: process.env.VITE_DEV_HOST || '127.0.0.1',
    allowedHosts: process.env.VITE_ALLOWED_HOSTS
      ? process.env.VITE_ALLOWED_HOSTS.split(',').map((h) => h.trim()).filter(Boolean)
      : ['localhost', '127.0.0.1'],
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
        configure: attachOriginRewrite,
      },
      '/socket.io': {
        target: API_TARGET,
        changeOrigin: true,
        ws: true,
        configure: attachOriginRewrite,
      },
    },
  },
});
