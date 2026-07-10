import { create } from 'zustand';
import { Playlist } from '@/lib/types';

interface TransferWizardState {
  step: 'source' | 'playlist' | 'destination' | 'confirm';
  sourceAccountId: string | null;
  playlist: Playlist | null;
  destinationAccountId: string | null;
  syncEnabled: boolean;
  syncIntervalMinutes: number;
  setSourceAccount: (accountId: string) => void;
  setPlaylist: (playlist: Playlist) => void;
  setDestinationAccount: (accountId: string) => void;
  setSyncEnabled: (enabled: boolean) => void;
  setSyncIntervalMinutes: (minutes: number) => void;
  goTo: (step: TransferWizardState['step']) => void;
  reset: () => void;
}

const initialState = {
  step: 'source' as const,
  sourceAccountId: null,
  playlist: null,
  destinationAccountId: null,
  syncEnabled: false,
  syncIntervalMinutes: 60,
};

export const useTransferWizardStore = create<TransferWizardState>((set) => ({
  ...initialState,
  setSourceAccount: (accountId) => set({ sourceAccountId: accountId, step: 'playlist', playlist: null }),
  setPlaylist: (playlist) => set({ playlist, step: 'destination' }),
  setDestinationAccount: (accountId) => set({ destinationAccountId: accountId, step: 'confirm' }),
  setSyncEnabled: (enabled) => set({ syncEnabled: enabled }),
  setSyncIntervalMinutes: (minutes) => set({ syncIntervalMinutes: minutes }),
  goTo: (step) => set({ step }),
  reset: () => set(initialState),
}));
