import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const CLOVA_TTS_ENDPOINT = 'https://naveropenapi.apigw.ntruss.com/tts-premium/v1/tts';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const tmapAppKey = (env.VITE_TMAP_APP_KEY ?? '').trim();
  const apiBaseUrl = (env.VITE_API_BASE_URL ?? '').trim();
  let apiOrigin = '';
  if (apiBaseUrl) {
    try {
      apiOrigin = new URL(apiBaseUrl).origin;
    } catch {
      apiOrigin = '';
    }
  }
  const clovaClientId = (env.NCP_CLOVA_CLIENT_ID ?? env.NAVER_CLOVA_CLIENT_ID ?? '').trim();
  const clovaClientSecret = (
    env.NCP_CLOVA_CLIENT_SECRET ??
    env.NAVER_CLOVA_CLIENT_SECRET ??
    ''
  ).trim();

  return {
    plugins: [
      react(),
      {
        name: 'inject-tmap-sdk',
        transformIndexHtml(html) {
          let nextHtml = html;
          if (apiOrigin) {
            const preconnectTag = `    <link rel="preconnect" href="${apiOrigin}" crossorigin />\n`;
            nextHtml = nextHtml.replace('  </head>', `${preconnectTag}  </head>`);
          }
          if (!tmapAppKey) return nextHtml;
          const scriptTag = `    <script src="https://apis.openapi.sk.com/tmap/jsv2?version=1&appKey=${encodeURIComponent(tmapAppKey)}"></script>\n`;
          return nextHtml.replace('  </body>', `${scriptTag}  </body>`);
        },
      },
      {
        name: 'clova-tts-dev-middleware',
        configureServer(server) {
          server.middlewares.use('/api/tts', async (req, res, next) => {
            if (req.method !== 'POST') {
              next();
              return;
            }

            if (!clovaClientId || !clovaClientSecret) {
              res.statusCode = 503;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(
                JSON.stringify({
                  code: 'TTS_NOT_CONFIGURED',
                  message: 'NCP_CLOVA_CLIENT_ID / NCP_CLOVA_CLIENT_SECRET가 설정되지 않았습니다.',
                }),
              );
              return;
            }

            try {
              const chunks: Buffer[] = [];
              for await (const chunk of req) {
                chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer));
              }
              const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as {
                text?: unknown;
                speaker?: unknown;
                speed?: unknown;
                volume?: unknown;
                pitch?: unknown;
                emotion?: unknown;
              };

              const text = typeof parsed.text === 'string' ? parsed.text.trim() : '';
              if (!text) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(
                  JSON.stringify({ code: 'INVALID_REQUEST', message: '텍스트가 비어 있습니다.' }),
                );
                return;
              }

              const speaker =
                typeof parsed.speaker === 'string' && /^[a-z0-9_]+$/i.test(parsed.speaker.trim())
                  ? parsed.speaker.trim()
                  : 'vyuna';
              const params = new URLSearchParams({
                speaker,
                volume: String(Number.isFinite(Number(parsed.volume)) ? Number(parsed.volume) : 0),
                speed: String(Number.isFinite(Number(parsed.speed)) ? Number(parsed.speed) : 1),
                pitch: String(Number.isFinite(Number(parsed.pitch)) ? Number(parsed.pitch) : 0),
                emotion: String(
                  Number.isFinite(Number(parsed.emotion)) ? Number(parsed.emotion) : 0,
                ),
                format: 'mp3',
                text,
              });

              const upstream = await fetch(CLOVA_TTS_ENDPOINT, {
                method: 'POST',
                headers: {
                  'X-NCP-APIGW-API-KEY-ID': clovaClientId,
                  'X-NCP-APIGW-API-KEY': clovaClientSecret,
                  'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: params.toString(),
              });

              if (!upstream.ok) {
                res.statusCode = upstream.status === 429 ? 429 : 502;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(
                  JSON.stringify({
                    code: 'EXTERNAL_API_ERROR',
                    message: await upstream.text().catch(() => 'CLOVA Voice 요청 실패'),
                  }),
                );
                return;
              }

              const audioBuffer = Buffer.from(await upstream.arrayBuffer());
              res.statusCode = 200;
              res.setHeader('Content-Type', 'audio/mpeg');
              res.setHeader('Content-Length', String(audioBuffer.length));
              res.end(audioBuffer);
            } catch {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(
                JSON.stringify({
                  code: 'EXTERNAL_API_ERROR',
                  message: 'CLOVA Voice 로컬 프록시 처리 중 오류가 발생했습니다.',
                }),
              );
            }
          });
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
