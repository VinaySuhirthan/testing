import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function localApiDevPlugin() {
  return {
    name: 'local-api-dev-middleware',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        const urlPath = req.url?.split('?')[0];
        if (!urlPath || !urlPath.startsWith('/api/')) {
          next();
          return;
        }

        try {
          let mod;
          if (urlPath === '/api/auth/login') {
            mod = await import('./api/auth/login.js');
          } else if (urlPath === '/api/auth/logout') {
            mod = await import('./api/auth/logout.js');
          } else if (urlPath === '/api/auth/session') {
            mod = await import('./api/auth/session.js');
          } else if (urlPath === '/api/messages') {
            mod = await import('./api/messages/index.js');
          } else {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Not found.' }));
            return;
          }

          await mod.default(req, res);
        } catch (err) {
          console.error('[dev-api] Middleware error');
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Internal server error.' }));
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiDevPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
