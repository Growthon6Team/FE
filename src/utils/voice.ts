import { getAppEnv } from './env';
import { logger } from './logger';

const CLOVA_DEFAULT_SPEAKER = 'vyuna';
const CLOVA_DEFAULT_SPEED = 1; // CLOVA Voice는 양수(+1~+10)가 느리게, 음수(-5~-1)가 빠르게
const CLOVA_REQUEST_TIMEOUT_MS = 6000;
const CLOVA_UNAVAILABLE_COOLDOWN_MS = 60000;
const MAX_AUDIO_CACHE_ENTRIES = 40;
// 1프레임 무음 WAV (iOS Safari / 모바일 브라우저 오디오 자동재생 잠금 해제용)
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

const WEB_SPEECH_DEFAULT_RATE = 0.96;
const WEB_SPEECH_DEFAULT_PITCH = 1.07;

export interface SpeakOptions {
  speaker?: string;
  speed?: number;
  volume?: number;
  pitch?: number;
  emotion?: number;
  webRate?: number;
  webPitch?: number;
}

let sharedAudioContext: AudioContext | null = null;
let sharedAudioElement: HTMLAudioElement | null = null;
let audioUnlocked = false;
let unlockListenersAttached = false;
let activeSpeechId = 0;
let activeFetchController: AbortController | null = null;
let clovaUnavailableUntil = 0;
let cachedBestKoreanVoice: SpeechSynthesisVoice | null = null;
let voiceListenersAttached = false;
let loggedSelectedVoiceName: string | null = null;

const audioCache = new Map<string, string>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }
  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {});
  }
  return sharedAudioContext;
}

function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudioElement) {
    sharedAudioElement = new Audio();
    sharedAudioElement.preload = 'auto';
  }
  return sharedAudioElement;
}

/**
 * 기기/브라우저에 설치된 한국어 음성 중 가장 젊고 부드러운 자연어(Natural/Neural/Yuna/Google) 음성을 우선 선택합니다.
 */
function scoreKoreanVoice(voice: SpeechSynthesisVoice): number {
  const lang = (voice.lang || '').toLowerCase();
  if (!lang.startsWith('ko')) return -1;

  const name = voice.name || '';
  const uri = voice.voiceURI || '';
  const combined = `${name} ${uri}`;
  let score = 10;

  // 1) 가장 자연스럽고 젊은 톤의 여성 뉴럴/프리미엄 음성 최우선
  if (/sunhi/i.test(combined) && /natural|online|neural/i.test(combined)) score += 120;
  else if (/seohyeon|jimin|yujin|soonbok/i.test(combined) && /natural|online|neural/i.test(combined))
    score += 115;
  else if (/yuna/i.test(combined)) {
    score += 105;
    if (/premium|enhanced|siri/i.test(combined)) score += 15;
  } else if (/sora/i.test(combined)) {
    score += 100;
    if (/premium|enhanced|siri/i.test(combined)) score += 15;
  } else if (/google\s*한국의|google\s*korean/i.test(combined)) {
    score += 95;
  } else if (/ko-kr-x-(ism|kob)/i.test(combined)) {
    // Android Google TTS 여성 자연어 음성
    score += 92;
    if (/network/i.test(combined)) score += 8;
  } else if (/natural|neural|online|enhanced|premium/i.test(combined)) {
    score += 75;
  } else if (/google/i.test(combined)) {
    score += 65;
  } else if (/samsung/i.test(combined)) {
    score += 45;
  }

  // 클라우드/네트워크 기반 음성이 로컬 구형 TTS보다 훨씬 덜 딱딱함
  if (!voice.localService) {
    score += 12;
  }

  // 구형 기계음(Heami) 및 낮은 남성 톤 감점
  if (/heami/i.test(combined)) score -= 35;
  if (/injoon|bongjin|gookmin|hyunsu|minsu|jinho|ko-kr-x-(koc|kod)|\bmale\b/i.test(combined)) {
    score -= 60;
  }

  return score;
}

function selectBestKoreanVoice(): SpeechSynthesisVoice | null {
  if (!isWebSpeechSupported()) return null;

  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return cachedBestKoreanVoice;

  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    const score = scoreKoreanVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  cachedBestKoreanVoice = bestVoice;
  if (bestVoice && loggedSelectedVoiceName !== bestVoice.name) {
    loggedSelectedVoiceName = bestVoice.name;
    logger.info(`Web Speech 선택 음성: ${bestVoice.name} (${bestVoice.lang})`);
  }
  return bestVoice;
}

function attachVoiceChangeListener(): void {
  if (!isWebSpeechSupported() || voiceListenersAttached) return;
  voiceListenersAttached = true;

  const refresh = () => {
    selectBestKoreanVoice();
  };

  refresh();
  window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

/**
 * 모바일(iOS Safari / Chrome) 환경에서 오디오/음성 재생이 자동재생 정책에 막히지 않도록
 * 최초 사용자 탭 시 오디오를 미리 잠금 해제합니다.
 */
export function unlockTTSAudio(): void {
  if (isWebSpeechSupported()) {
    selectBestKoreanVoice();
  }

  if (audioUnlocked || !getAppEnv().enableClovaTts) return;
  const audio = getSharedAudioElement();
  if (!audio) return;

  try {
    audio.muted = true;
    audio.src = SILENT_WAV_DATA_URI;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
          audioUnlocked = true;
        })
        .catch(() => {
          audio.muted = false;
        });
    } else {
      audio.muted = false;
      audioUnlocked = true;
    }
  } catch {
    audio.muted = false;
  }
}

function attachAudioUnlockListeners(): void {
  if (typeof window === 'undefined' || unlockListenersAttached) return;
  unlockListenersAttached = true;

  const handleFirstGesture = () => {
    unlockTTSAudio();
    if (audioUnlocked || !getAppEnv().enableClovaTts) {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('click', handleFirstGesture);
    }
  };

  window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
  window.addEventListener('touchstart', handleFirstGesture, { passive: true });
  window.addEventListener('click', handleFirstGesture, { passive: true });
}

attachVoiceChangeListener();
attachAudioUnlockListeners();

export function playBeepChime(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    logger.warn('Web Audio API 미지원');
    return;
  }

  try {
    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.3);
    });
  } catch (err) {
    logger.error('효과음 재생 오류', err);
  }
}

export function triggerVibration(pattern: number | number[] = [200, 100, 200]): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  return navigator.vibrate(pattern);
}

function isWebSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isTTSSupported(): boolean {
  return (
    isWebSpeechSupported() ||
    (getAppEnv().enableClovaTts && typeof window !== 'undefined' && typeof Audio !== 'undefined')
  );
}

/**
 * 딱딱한 끊김을 줄이고 부드럽게 읽히도록 구두점을 자연스럽게 다듬어 Web Speech로 발화합니다.
 */
function speakWithWebSpeech(
  text: string,
  rate = WEB_SPEECH_DEFAULT_RATE,
  pitch = WEB_SPEECH_DEFAULT_PITCH,
): void {
  if (!isWebSpeechSupported() || !text.trim()) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (synth.paused) {
      synth.resume();
    }

    const smoothedText = text.replace(/\s*·\s*/g, ', ').replace(/\s+/g, ' ').trim();
    const utter = new SpeechSynthesisUtterance(smoothedText);
    utter.lang = 'ko-KR';
    utter.rate = rate;
    utter.pitch = pitch;
    utter.volume = 1;

    const bestVoice = selectBestKoreanVoice();
    if (bestVoice) {
      utter.voice = bestVoice;
      utter.lang = bestVoice.lang || 'ko-KR';
      // 이미 밝고 자연스러운 뉴럴/유나 음성은 과도한 피치 왜곡 없이 자연스럽게 유지
      if (/natural|neural|online|yuna|sora|google/i.test(bestVoice.name)) {
        utter.pitch = Math.min(pitch, 1.04);
      }
    }

    synth.speak(utter);
  } catch (err) {
    logger.error('Web Speech TTS 발화 오류', err);
  }
}

function getCachedAudioUrl(cacheKey: string): string | null {
  const existing = audioCache.get(cacheKey);
  if (!existing) return null;
  audioCache.delete(cacheKey);
  audioCache.set(cacheKey, existing);
  return existing;
}

function setCachedAudioUrl(cacheKey: string, objectUrl: string): void {
  if (audioCache.has(cacheKey)) {
    const prev = audioCache.get(cacheKey);
    if (prev && prev !== objectUrl) {
      URL.revokeObjectURL(prev);
    }
    audioCache.delete(cacheKey);
  } else if (audioCache.size >= MAX_AUDIO_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestUrl = audioCache.get(oldestKey);
      if (oldestUrl) {
        URL.revokeObjectURL(oldestUrl);
      }
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(cacheKey, objectUrl);
}

// [비활성화 상태 — VITE_ENABLE_CLOVA_TTS=true 설정 시 자동 활성화]
async function fetchClovaVoiceUrl(
  text: string,
  options: { speaker: string; speed: number; volume: number; pitch: number; emotion: number },
  signal: AbortSignal,
): Promise<string> {
  const cacheKey = `${options.speaker}:${options.speed}:${options.volume}:${options.pitch}:${options.emotion}:${text}`;
  const cached = getCachedAudioUrl(cacheKey);
  if (cached) return cached;

  const { ttsApiUrl } = getAppEnv();
  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), CLOVA_REQUEST_TIMEOUT_MS);

  const forwardAbort = () => timeoutController.abort();
  signal.addEventListener('abort', forwardAbort, { once: true });

  try {
    const response = await fetch(ttsApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        speaker: options.speaker,
        speed: options.speed,
        volume: options.volume,
        pitch: options.pitch,
        emotion: options.emotion,
      }),
      signal: timeoutController.signal,
    });

    if (!response.ok) {
      if (response.status === 503) {
        clovaUnavailableUntil = Date.now() + CLOVA_UNAVAILABLE_COOLDOWN_MS;
      }
      throw new Error(`CLOVA TTS HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('audio')) {
      throw new Error(`CLOVA TTS 예상치 못한 응답 타입: ${contentType}`);
    }

    const blob = await response.blob();
    if (blob.size === 0) {
      throw new Error('CLOVA TTS 빈 오디오 응답');
    }

    const objectUrl = URL.createObjectURL(blob);
    setCachedAudioUrl(cacheKey, objectUrl);
    return objectUrl;
  } finally {
    window.clearTimeout(timeoutId);
    signal.removeEventListener('abort', forwardAbort);
  }
}

async function playAudioObjectUrl(objectUrl: string, requestId: number): Promise<void> {
  const audio = getSharedAudioElement();
  if (!audio) {
    throw new Error('Audio element unavailable');
  }

  if (requestId !== activeSpeechId) return;

  audio.pause();
  audio.muted = false;
  audio.src = objectUrl;
  audio.currentTime = 0;

  await audio.play();
}

export function stopSpeaking(): void {
  activeSpeechId += 1;

  if (activeFetchController) {
    activeFetchController.abort();
    activeFetchController = null;
  }

  if (sharedAudioElement) {
    try {
      sharedAudioElement.pause();
      sharedAudioElement.currentTime = 0;
    } catch {
      // ignore
    }
  }

  if (isWebSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

/**
 * 한국어 음성 안내를 재생합니다.
 * - 기본값: API 키 없이 Web Speech API에서 가장 젊고 자연스러운 한국어 음성(SunHi Natural / Yuna / Sora / Google 한국의 등)을 우선 선택해 발화합니다.
 * - 추후 VITE_ENABLE_CLOVA_TTS=true 및 CLOVA 키 설정 시 네이버 CLOVA Voice 유나(vyuna)가 자동 활성화됩니다.
 */
export function speakKorean(text: string, options: SpeakOptions = {}): void {
  const trimmed = text.trim();
  if (!trimmed || !isTTSSupported()) return;

  stopSpeaking();
  const requestId = activeSpeechId;
  const webRate = options.webRate ?? WEB_SPEECH_DEFAULT_RATE;
  const webPitch = options.webPitch ?? WEB_SPEECH_DEFAULT_PITCH;

  const { enableClovaTts } = getAppEnv();
  if (!enableClovaTts || typeof Audio === 'undefined' || Date.now() < clovaUnavailableUntil) {
    speakWithWebSpeech(trimmed, webRate, webPitch);
    return;
  }

  const resolvedClova = {
    speaker: options.speaker ?? CLOVA_DEFAULT_SPEAKER,
    speed: options.speed ?? CLOVA_DEFAULT_SPEED,
    volume: options.volume ?? 0,
    pitch: options.pitch ?? 0,
    emotion: options.emotion ?? 0,
  };

  const controller = new AbortController();
  activeFetchController = controller;

  void fetchClovaVoiceUrl(trimmed, resolvedClova, controller.signal)
    .then(async (audioUrl) => {
      if (requestId !== activeSpeechId) return;
      await playAudioObjectUrl(audioUrl, requestId);
    })
    .catch((err) => {
      if (requestId !== activeSpeechId || controller.signal.aborted) return;
      logger.warn('CLOVA Voice 유나 재생 실패로 Web Speech 음성으로 전환합니다.', err);
      speakWithWebSpeech(trimmed, webRate, webPitch);
    })
    .finally(() => {
      if (activeFetchController === controller) {
        activeFetchController = null;
      }
    });
}
