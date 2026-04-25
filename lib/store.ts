import { create } from 'zustand';
import { EvaluationResult } from './evaluator';

export type AppState = 'idle' | 'parsing' | 'evaluating' | 'success' | 'error';

export interface HistoryItem {
  id: string;
  name: string;
  score: number;
  category: string;
  date: string;
}

interface StoreState {
  appState: AppState;
  promptText: string;
  fileName: string;
  teamName: string;
  leaderName: string;
  errorMessage: string;
  evaluation: EvaluationResult | null;
  history: HistoryItem[];
  
  setAppState: (state: AppState) => void;
  setPromptData: (text: string, fileName: string) => void;
  setTeamName: (name: string) => void;
  setLeaderName: (name: string) => void;
  setEvaluationResult: (result: EvaluationResult) => void;
  setError: (message: string) => void;
  reset: () => void;

  loadHistory: () => void;
  saveToHistory: (result: EvaluationResult) => void;
  deleteFromHistory: (id: string) => void;
}

export const useStore = create<StoreState>((set, get) => ({
  appState: 'idle',
  promptText: '',
  fileName: '',
  teamName: '',
  leaderName: '',
  errorMessage: '',
  evaluation: null,
  history: [],

  setAppState: (state) => set({ appState: state }),
  
  setPromptData: (text, fileName) => set({ 
    promptText: text, 
    fileName: fileName, 
    appState: 'idle', 
    errorMessage: '' 
  }),
  
  setTeamName: (name) => set({ teamName: name }),
  
  setLeaderName: (name) => set({ leaderName: name }),
  
  setEvaluationResult: (result) => {
    set({ evaluation: result, appState: 'success' });
    get().saveToHistory(result);
  },
  
  setError: (message) => set({ errorMessage: message, appState: 'error' }),
  
  reset: () => set({ 
    appState: 'idle', 
    promptText: '', 
    fileName: '', 
    teamName: '',
    leaderName: '',
    errorMessage: '', 
    evaluation: null 
  }),

  loadHistory: () => {
    try {
      const stored = localStorage.getItem('prompt_analyzer_history');
      if (stored) {
        set({ history: JSON.parse(stored) });
      }
    } catch (e) {
      console.error('Failed to load history', e);
    }
  },

  saveToHistory: (result) => {
    const { teamName, history } = get();
    
    // Create new history item
    const newItem: HistoryItem = {
      id: crypto.randomUUID(),
      name: teamName || 'Unknown Team',
      score: result.final_score || 0,
      category: result.category || 'Unknown',
      date: new Date().toISOString(),
    };

    const newHistory = [newItem, ...history];
    
    try {
      localStorage.setItem('prompt_analyzer_history', JSON.stringify(newHistory));
      set({ history: newHistory });
    } catch (e) {
      console.error('Failed to save history', e);
    }
  },

  deleteFromHistory: (id) => {
    const { history } = get();
    const newHistory = history.filter(item => item.id !== id);
    
    try {
      localStorage.setItem('prompt_analyzer_history', JSON.stringify(newHistory));
      set({ history: newHistory });
    } catch (e) {
      console.error('Failed to delete history item', e);
    }
  }
}));
