import { useCallback, useEffect } from 'react';
import { useNavigationStore } from '../store/useNavigationStore';
import { isTTSSupported, speakKorean, stopSpeaking, unlockTTSAudio } from '../utils/voice';

export function useTTS() {
  const voiceEnabled = useNavigationStore((state) => state.voiceEnabled);
  const toggleVoice = useNavigationStore((state) => state.toggleVoice);
  const setVoiceEnabled = useNavigationStore((state) => state.setVoiceEnabled);

  const speak = useCallback(
    (text: string, force = false) => {
      if (!force && !voiceEnabled) return;
      speakKorean(text);
    },
    [voiceEnabled],
  );

  const stop = useCallback(() => {
    stopSpeaking();
  }, []);

  const handleToggleVoice = useCallback(() => {
    const next = !voiceEnabled;
    toggleVoice();
    if (!next) {
      stopSpeaking();
    } else {
      unlockTTSAudio();
      speakKorean('음성 안내가 켜졌습니다.');
    }
  }, [toggleVoice, voiceEnabled]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  return {
    supported: isTTSSupported(),
    voiceEnabled,
    speak,
    stop,
    toggleVoice: handleToggleVoice,
    setVoiceEnabled,
  };
}
