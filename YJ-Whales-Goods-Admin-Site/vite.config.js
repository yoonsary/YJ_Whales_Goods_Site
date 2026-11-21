import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import uploadHandler from './api/upload.js';

const R2_SERVER_VARIABLES = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'R2_PUBLIC_URL'
];

function localUploadApi(environment) {
  return {
    name: 'local-r2-upload-api',
    configureServer(server) {
      server.middlewares.use('/api/upload', async (req, res, next) => {
        if (req.method !== 'POST') return next();

        try {
          const chunks = [];
          let bodySize = 0;
          for await (const chunk of req) {
            bodySize += chunk.length;
            if (bodySize > 16 * 1024) {
              res.statusCode = 413;
              res.end(JSON.stringify({ error: '요청 크기가 너무 큽니다.' }));
              return;
            }
            chunks.push(chunk);
          }

          req.body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          for (const name of R2_SERVER_VARIABLES) {
            if (environment[name]) process.env[name] = environment[name];
          }

          const apiResponse = {
            statusCode: 200,
            setHeader(name, value) {
              res.setHeader(name, value);
            },
            status(code) {
              this.statusCode = code;
              return this;
            },
            json(payload) {
              res.statusCode = this.statusCode;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(payload));
            }
          };

          await uploadHandler(req, apiResponse);
        } catch (error) {
          console.error('Local upload API error:', error);
          if (!res.headersSent) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: '업로드 요청을 처리하지 못했습니다.' }));
          }
        }
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), localUploadApi(environment)]
  };
});
