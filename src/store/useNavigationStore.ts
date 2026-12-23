import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type NavigationStatus = 'idle' | 'guiding' | 'resting' | 'gps-lost' | 'arrived';

const SESSION_MAX_AGE_MS = 6 * 60 * 60 * 1000; // 6시간 초과 세션만 만료

interface NavigationState {
  status: NavigationStatus;
  currentStepIndex: number;
  voiceEnabled: boolean;
  notifiedShelterIds: string[];
  showStopModal: boolean;
  sessionUpdatedAt: number | null;
  startGuidance: () => void;
  nextStep: (totalSteps: number) => void;
  prevStep: () => void;
  setStepIndex: (index: number) => void;
  setStatus: (status: NavigationStatus) => void;
  toggleVoice: () => void;
  setVoiceEnabled: (enabled: boolean) => void;
  markShelterNotified: (shelterId: string) => void;
  setShowStopModal: (open: boolean) => void;
  resetNavigation: () => void;
}

export const useNavigationStore = create<NavigationState>()(
  persist(
    (set) => ({
      status: 'idle',
      currentStepIndex: 0,
      voiceEnabled: true,
      notifiedShelterIds: [],
      showStopModal: false,
      sessionUpdatedAt: null,
      startGuidance: () =>
        set({
          status: 'guiding',
          currentStepIndex: 0,
          notifiedShelterIds: [],
          showStopModal: false,
          sessionUpdatedAt: Date.now(),
        }),
      nextStep: (totalSteps) =>
        set((state) => {
          if (state.currentStepIndex + 1 >= totalSteps) {
            return { status: 'arrived', sessionUpdatedAt: Date.now() };
          }
          return {
            currentStepIndex: state.currentStepIndex + 1,
            status: 'guiding',
            sessionUpdatedAt: Date.now(),
          };
        }),
      prevStep: () =>
        set((state) => {
          if (state.currentStepIndex <= 0) {
            return state;
          }
          return {
            currentStepIndex: state.currentStepIndex - 1,
            status: 'guiding',
            sessionUpdatedAt: Date.now(),
          };
        }),
      setStepIndex: (currentStepIndex) =>
        set({ currentStepIndex, sessionUpdatedAt: Date.now() }),
      setStatus: (status) => set({ status, sessionUpdatedAt: Date.now() }),
      toggleVoice: () => set((state) => ({ voiceEnabled: !state.voiceEnabled })),
      setVoiceEnabled: (voiceEnabled) => set({ voiceEnabled }),
      markShelterNotified: (shelterId) =>
        set((state) =>
          state.notifiedShelterIds.includes(shelterId)
            ? state
            : {
                notifiedShelterIds: [...state.notifiedShelterIds, shelterId],
                sessionUpdatedAt: Date.now(),
              },
        ),
      setShowStopModal: (showStopModal) => set({ showStopModal }),
      resetNavigation: () =>
        set({
          status: 'idle',
          currentStepIndex: 0,
          notifiedShelterIds: [],
          showStopModal: false,
          sessionUpdatedAt: null,
        }),
    }),
    {
      name: 'shimpyo-navigation-session',
      partialize: (state) => ({
        status: state.status,
        currentStepIndex: state.currentStepIndex,
        voiceEnabled: state.voiceEnabled,
        notifiedShelterIds: state.notifiedShelterIds,
        sessionUpdatedAt: state.sessionUpdatedAt,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<NavigationState> | undefined) ?? {};
        const updatedAt = persisted.sessionUpdatedAt ?? null;
        const isExpired =
          updatedAt !== null && Date.now() - updatedAt > SESSION_MAX_AGE_MS;

        if (isExpired) {
          return {
            ...currentState,
            voiceEnabled: persisted.voiceEnabled ?? currentState.voiceEnabled,
          };
        }

        // 앱 재개 시 gps-lost 상태로 멈춰 있었다면 guiding으로 복구 후 GPS 재측정
        const restoredStatus: NavigationStatus =
          persisted.status === 'gps-lost' ? 'guiding' : (persisted.status ?? currentState.status);

        return {
          ...currentState,
          ...persisted,
          status: restoredStatus,
          showStopModal: false,
        };
      },
    },
  ),
);
