import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'path';
import fs from 'fs';
import type { Connect } from 'vite';

/** 开发模式下将仓库 editor/ 目录映射到 /legacy-editor/ */
function legacyEditorPlugin() {
  const editorRoot = resolve(__dirname, '../editor');
  return {
    name: 'legacy-editor-static',
    configureServer(server: { middlewares: Connect.Server }) {
      server.middlewares.use('/legacy-editor', (req, res, next) => {
        const urlPath = req.url?.split('?')[0] ?? '/index.html';
        let filePath = resolve(editorRoot, urlPath.replace(/^\//, ''));
        if (urlPath.endsWith('/') || !urlPath.includes('.')) {
          filePath = resolve(editorRoot, 'index.html');
        }
        if (!filePath.startsWith(editorRoot)) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        if (!fs.existsSync(filePath)) {
          next();
          return;
        }
        const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
        const mime: Record<string, string> = {
          html: 'text/html',
          js: 'application/javascript',
          css: 'text/css',
          json: 'application/json',
          png: 'image/png',
          svg: 'image/svg+xml',
          ico: 'image/x-icon',
          woff: 'font/woff',
          woff2: 'font/woff2',
        };
        res.setHeader('Content-Type', mime[ext] ?? 'application/octet-stream');
        fs.createReadStream(filePath).pipe(res);
      });
    },
  };
}

export default defineConfig({
  plugins: [vue(), legacyEditorPlugin()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    open: true,
    fs: {
      allow: [resolve(__dirname, '..')],
    },
    proxy: {
      // 虚实组网：对接 fangzhen-network 后端 (默认 localhost:3070)
      '/api/network': {
        target: process.env.VITE_NETWORK_API ?? 'http://localhost:3070',
        changeOrigin: true,
      },
      '/outputs': {
        target: process.env.VITE_NETWORK_API ?? 'http://localhost:3070',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
