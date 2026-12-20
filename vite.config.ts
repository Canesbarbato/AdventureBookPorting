import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';

function devLocalSourceBookPlugin(): Plugin {
  return {
    name: 'dev-local-sourcebook-adventures',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dev-adventures.json', (_req, res) => {
        const sourceJsonDir = path.resolve(process.cwd(), 'sourceBook/sourceJson');
        const list: unknown[] = [];

        if (fs.existsSync(sourceJsonDir)) {
          for (const entry of fs.readdirSync(sourceJsonDir).sort()) {
            if (/\.semantic\.json$/.test(entry)) {
              try {
                const raw = fs.readFileSync(path.join(sourceJsonDir, entry), 'utf8');
                list.push(JSON.parse(raw));
              } catch (error) {
                console.error(`Failed to load local semantic adventure "${entry}".`, error);
                res.statusCode = 500;
                res.setHeader('Content-Type', 'text/plain; charset=utf-8');
                res.end(`Unable to load semantic adventure file: ${entry}`);
                return;
              }
            }
          }
        }

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(list));
      });

      server.middlewares.use('/__dev-illustrations', (req, res) => {
        const sourceDir = path.resolve(
          process.cwd(),
          'sourceBook/flightfromthedark/lw/01fftd',
        );
        const requestedPath = req.url?.split('?')[0] ?? '';
        let assetName = '';
        try {
          assetName = decodeURIComponent(path.basename(requestedPath));
        } catch {
          res.statusCode = 404;
          res.end();
          return;
        }

        if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.png$/i.test(assetName)) {
          res.statusCode = 404;
          res.end();
          return;
        }

        const assetPath = path.resolve(sourceDir, assetName);
        if (path.dirname(assetPath) !== sourceDir || !fs.existsSync(assetPath)) {
          res.statusCode = 404;
          res.end();
          return;
        }

        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'no-store');
        res.end(fs.readFileSync(assetPath));
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [vue(), devLocalSourceBookPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll('\\', '/');

          if (normalizedId.includes('/node_modules/')) {
            if (/\/node_modules\/(?:vue|pinia|vue-router)(?:\/|$)/.test(normalizedId)) {
              return 'vendor-vue';
            }
            if (/\/node_modules\/(?:jszip|linkedom)(?:\/|$)/.test(normalizedId)) {
              return 'vendor-import';
            }
            return 'vendor';
          }

          if (normalizedId.includes('/src/services/browserImport/')) {
            return 'scope-browser-import';
          }
          if (
            normalizedId.includes('/src/engine/') ||
            normalizedId.includes('/src/stores/') ||
            normalizedId.includes('/src/services/storage') ||
            normalizedId.includes('/src/services/adventureLoader') ||
            normalizedId.includes('/src/data/')
          ) {
            return 'scope-game-engine';
          }
          if (normalizedId.includes('/src/components/')) {
            return 'scope-components';
          }
          if (normalizedId.includes('/src/views/')) {
            return 'scope-views';
          }
          return undefined;
        },
      },
    },
  },
});
