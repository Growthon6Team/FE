import type { IncomingMessage, ServerResponse } from 'node:http';

const CLOVA_TTS_ENDPOINT = 'https://naveropenapi.apigw.ntruss.com/tts-premium/v1/tts';
const DEFAULT_SPEAKER = 'vyuna';
const MAX_TEXT_LENGTH = 500;

interface TtsRequestBody {
  text?: unknown;
  speaker?: unknown;
  speed?: unknown;
  volume?: unknown;
  pitch?: unknown;
  emotion?: unknown;
  emotionStrength?: unknown;
}

type VercelRequest = IncomingMessage & {
  body?: unknown;
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sendJson(res: ServerResponse, statusCode: number, payload: Record<string, string>): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readRequestBody(req: VercelRequest): Promise<TtsRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as TtsRequestBody;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as TtsRequestBody;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer));
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as TtsRequestBody;
}

export default async function handler(req: VercelRequest, res: ServerResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', message: 'POST 요청만 지원합니다.' });
    return;
  }

  const clientId = (
    process.env.NCP_CLOVA_CLIENT_ID ??
    process.env.NAVER_CLOVA_CLIENT_ID ??
    ''
  ).trim();
  const clientSecret = (
    process.env.NCP_CLOVA_CLIENT_SECRET ??
    process.env.NAVER_CLOVA_CLIENT_SECRET ??
    ''
  ).trim();

  if (!clientId || !clientSecret) {
    sendJson(res, 503, {
      code: 'TTS_NOT_CONFIGURED',
      message: 'NCP_CLOVA_CLIENT_ID 또는 NCP_CLOVA_CLIENT_SECRET 환경변수가 설정되지 않았습니다.',
    });
    return;
  }

  let body: TtsRequestBody;
  try {
    body = await readRequestBody(req);
  } catch {
    sendJson(res, 400, { code: 'INVALID_REQUEST', message: '올바른 JSON 형식이 아닙니다.' });
    return;
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    sendJson(res, 400, { code: 'INVALID_REQUEST', message: '변환할 텍스트가 비어 있습니다.' });
    return;
  }
  if (text.length > MAX_TEXT_LENGTH) {
    sendJson(res, 400, {
      code: 'INVALID_REQUEST',
      message: `텍스트는 최대 ${MAX_TEXT_LENGTH}자까지 지원합니다.`,
    });
    return;
  }

  const speaker =
    typeof body.speaker === 'string' && /^[a-z0-9_]+$/i.test(body.speaker.trim())
      ? body.speaker.trim()
      : DEFAULT_SPEAKER;
  const speed = clampInt(body.speed, -5, 10, 1);
  const volume = clampInt(body.volume, -5, 5, 0);
  const pitch = clampInt(body.pitch, -5, 5, 0);
  const emotion = clampInt(body.emotion, 0, 3, 0);

  const params = new URLSearchParams({
    speaker,
    volume: String(volume),
    speed: String(speed),
    pitch: String(pitch),
    emotion: String(emotion),
    format: 'mp3',
    text,
  });

  if (body.emotionStrength !== undefined) {
    params.set('emotion-strength', String(clampInt(body.emotionStrength, 0, 2, 1)));
  }

  try {
    const upstream = await fetch(CLOVA_TTS_ENDPOINT, {
      method: 'POST',
      headers: {
        'X-NCP-APIGW-API-KEY-ID': clientId,
        'X-NCP-APIGW-API-KEY': clientSecret,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    if (!upstream.ok) {
      const errorDetail = await upstream.text().catch(() => '');
      sendJson(res, upstream.status === 429 ? 429 : 502, {
        code: 'EXTERNAL_API_ERROR',
        message: errorDetail || `CLOVA Voice 요청 실패 (${upstream.status})`,
      });
      return;
    }

    const audioBuffer = Buffer.from(await upstream.arrayBuffer());
    res.statusCode = 200;
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(audioBuffer.length));
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.end(audioBuffer);
  } catch {
    sendJson(res, 502, {
      code: 'EXTERNAL_API_ERROR',
      message: 'CLOVA Voice 서버 연결에 실패했습니다.',
    });
  }
}

