import { useCallback } from 'react';
import { playBeepChime, triggerVibration } from '../utils/voice';

export function useSound() {
  const playChime = useCallback(() => {
    playBeepChime();
  }, []);

  const vibrate = useCallback((pattern?: number | number[]) => {
    return triggerVibration(pattern);
  }, []);

  const notifyAlert = useCallback(() => {
    playBeepChime();
    triggerVibration([200, 100, 200]);
  }, []);

  return {
    playChime,
    vibrate,
    notifyAlert,
  };
}
