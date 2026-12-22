import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const API_TARGET = process.env.VITE_API_URL || 'http://localhost:3000';
const API_TARGET_ORIGIN = new URL(API_TARGET).origin;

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
          'vendor-icons': ['lucide-react'],
          'vendor-net': ['socket.io-client', '@simplewebauthn/browser', 'qrcode'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    allowedHosts: true,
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
