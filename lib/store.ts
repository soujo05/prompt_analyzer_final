import { create } from 'zustand';
import { EvaluationResult } from './evaluator';

export type AppState = 'idle' | 'parsing' | 'evaluating' | 'success' | 'error';

interface StoreState {
  appState: AppState;
  promptText: string;
  fileName: string;
  errorMessage: string;
  evaluation: EvaluationResult | null;
  
  setAppState: (state: AppState) => void;
  setPromptData: (text: string, fileName: string) => void;
  setEvaluationResult: (result: EvaluationResult) => void;
  setError: (message: string) => void;
  reset: () => void;
}

export const useStore = create<StoreState>((set) => ({
  appState: 'idle',
  promptText: '',
  fileName: '',
  errorMessage: '',
  evaluation: null,

  setAppState: (state) => set({ appState: state }),
  setPromptData: (text, fileName) => set({ promptText: text, fileName: fileName, appState: 'idle', errorMessage: '' }),
  setEvaluationResult: (result) => set({ evaluation: result, appState: 'success' }),
  setError: (message) => set({ errorMessage: message, appState: 'error' }),
  reset: () => set({ 
    appState: 'idle', 
    promptText: '', 
    fileName: '', 
    errorMessage: '', 
    evaluation: null 
  }),
}));
