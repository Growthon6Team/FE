import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const tmapAppKey = (env.VITE_TMAP_APP_KEY ?? '').trim();

  return {
    plugins: [
      react(),
      {
        name: 'inject-tmap-sdk',
        transformIndexHtml(html) {
          if (!tmapAppKey) return html;
          const scriptTag = `    <script src="https://apis.openapi.sk.com/tmap/jsv2?version=1&appKey=${encodeURIComponent(tmapAppKey)}"></script>\n`;
          return html.replace('  </head>', `${scriptTag}  </head>`);
        },
      },
    ],
    server: {
      proxy: {
        '/api': {
          target: 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  };
});
