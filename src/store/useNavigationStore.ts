import { create } from 'zustand';

export type NavigationStatus = 'idle' | 'guiding' | 'resting' | 'gps-lost' | 'arrived';

interface NavigationState {
  status: NavigationStatus;
  currentStepIndex: number;
  voiceEnabled: boolean;
  notifiedShelterIds: string[];
  showStopModal: boolean;
  startGuidance: () => void;
  nextStep: (totalSteps: number) => void;
  setStepIndex: (index: number) => void;
  setStatus: (status: NavigationStatus) => void;
  toggleVoice: () => void;
  setVoiceEnabled: (enabled: boolean) => void;
  markShelterNotified: (shelterId: string) => void;
  setShowStopModal: (open: boolean) => void;
  resetNavigation: () => void;
}

export const useNavigationStore = create<NavigationState>((set) => ({
  status: 'idle',
  currentStepIndex: 0,
  voiceEnabled: true,
  notifiedShelterIds: [],
  showStopModal: false,
  startGuidance: () =>
    set({
      status: 'guiding',
      currentStepIndex: 0,
      notifiedShelterIds: [],
      showStopModal: false,
    }),
  nextStep: (totalSteps) =>
    set((state) => {
      if (state.currentStepIndex + 1 >= totalSteps) {
        return { status: 'arrived' };
      }
      return {
        currentStepIndex: state.currentStepIndex + 1,
        status: 'guiding',
      };
    }),
  setStepIndex: (currentStepIndex) => set({ currentStepIndex }),
  setStatus: (status) => set({ status }),
  toggleVoice: () => set((state) => ({ voiceEnabled: !state.voiceEnabled })),
  setVoiceEnabled: (voiceEnabled) => set({ voiceEnabled }),
  markShelterNotified: (shelterId) =>
    set((state) =>
      state.notifiedShelterIds.includes(shelterId)
        ? state
        : { notifiedShelterIds: [...state.notifiedShelterIds, shelterId] },
    ),
  setShowStopModal: (showStopModal) => set({ showStopModal }),
  resetNavigation: () =>
    set({
      status: 'idle',
      currentStepIndex: 0,
      notifiedShelterIds: [],
      showStopModal: false,
    }),
}));
