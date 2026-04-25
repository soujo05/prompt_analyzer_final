"use client";

import React, { useRef, useEffect } from 'react';
import { useStore } from '@/lib/store';
import { extractTextFromFile } from '@/lib/pdf-parser';
import { evaluatePrompt } from '@/lib/evaluator';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Report } from '@/components/Report';
import { UploadCloud, FileText, AlertCircle, Trash2 } from 'lucide-react';

export default function Home() {
  const { 
    appState, 
    promptText, 
    fileName, 
    teamName,
    leaderName,
    errorMessage, 
    history,
    setAppState, 
    setPromptData, 
    setTeamName,
    setLeaderName,
    setEvaluationResult, 
    setError,
    loadHistory,
    deleteFromHistory
  } = useStore();
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load history on mount
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.md') && file.type !== 'text/plain' && file.type !== 'text/markdown') {
      setError('Please upload a valid MD or TXT file.');
      return;
    }

    setAppState('parsing');

    try {
      const text = await extractTextFromFile(file);
      if (!text || text.trim().length === 0) {
        throw new Error('No content found in the file.');
      }
      setPromptData(text, file.name);
    } catch (err: any) {
      setError(err.message || 'Failed to extract text from file');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGenerateReport = async () => {
    if (!promptText) return;

    setAppState('evaluating');

    try {
      const result = await evaluatePrompt(promptText);
      setEvaluationResult(result);
    } catch (err: any) {
      setError(err.message || 'Evaluation failed. Please try again.');
    }
  };

  return (
    <main className="min-h-screen p-4 md:p-8 lg:p-12 print:p-0 bg-neutral-50 print:bg-white text-neutral-900">
      <div className="max-w-7xl mx-auto space-y-8 print:max-w-full">
        
        <header className="print:hidden pb-4 border-b border-neutral-200 mb-8 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight">Prompt Analyzer</h1>
            <p className="text-neutral-500 mt-1">Manual Evaluation Tool for Vibeathon MVP</p>
          </div>
        </header>

        {errorMessage && (
          <div className="print:hidden bg-error/10 border border-error/20 p-4 rounded-md flex items-start text-error mb-6">
            <AlertCircle className="w-5 h-5 mr-3 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-medium text-error">Error</h3>
              <p className="text-sm mt-1">{errorMessage}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 print:block">
          
          <div className="space-y-6 print:hidden">
            <Card className="flex flex-col items-center justify-center p-8 bg-white transition-colors">
              <div className="w-full mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <Input 
                    label="Team Name" 
                    placeholder="Enter team name..."
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                  />
                  <Input 
                    label="Team Leader" 
                    placeholder="Enter leader name..."
                    value={leaderName}
                    onChange={(e) => setLeaderName(e.target.value)}
                  />
                </div>

                <div className="w-full h-px bg-neutral-200 mb-6"></div>

                <UploadCloud className="w-10 h-10 text-neutral-400 mb-4" />
                <p className="text-sm font-medium text-neutral-700 mb-1">Upload Participant File</p>
                <p className="text-xs text-neutral-500 mb-4 text-center">We will extract the Markdown prompt automatically</p>
                
                <input 
                  type="file" 
                  accept=".md, .txt, text/plain, text/markdown"
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                />
                <Button 
                  variant="secondary" 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={appState === 'parsing' || appState === 'evaluating' || !teamName.trim()}
                  isLoading={appState === 'parsing'}
                  title={!teamName.trim() ? "Please enter a team name first" : ""}
                >
                  {appState === 'parsing' ? 'Processing File...' : 'Select MD or TXT File'}
                </Button>
              </div>
            </Card>

            {promptText && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold flex items-center text-neutral-700">
                    <FileText className="w-4 h-4 mr-2" />
                    Extracted Prompt Preview
                  </h3>
                  <span className="text-xs text-neutral-500 max-w-[200px] truncate">{fileName}</span>
                </div>
                <div className="max-h-[300px] overflow-auto bg-neutral-900 text-neutral-50 border border-neutral-800 rounded-lg p-3">
                  <pre className="text-xs font-mono whitespace-pre-wrap break-words leading-relaxed selection:bg-neutral-700 selection:text-white">
                    {promptText}
                  </pre>
                </div>
                
                <Button 
                  className="w-full py-6 text-lg" 
                  onClick={handleGenerateReport}
                  isLoading={appState === 'evaluating'}
                  disabled={appState === 'evaluating' || appState === 'parsing'}
                >
                  {appState === 'evaluating' ? 'Analyzing with Gemini...' : 'Generate Report'}
                </Button>
              </div>
            )}

            {history.length > 0 && (
              <Card className="mt-8 bg-white border border-neutral-200">
                <h3 className="font-semibold text-neutral-800 mb-4">Evaluation History</h3>
                <div className="space-y-3 max-h-[400px] overflow-auto pr-2">
                  {history.map(item => (
                    <div key={item.id} className="flex items-center justify-between p-3 bg-neutral-50 rounded-lg border border-neutral-200 hover:border-neutral-300 transition-colors">
                      <div className="overflow-hidden">
                        <p className="font-medium text-sm text-neutral-800 truncate" title={item.name}>{item.name}</p>
                        <p className="text-xs text-neutral-500">
                          {new Date(item.date).toLocaleDateString()} at {new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <div className="flex items-center space-x-4 pl-2 shrink-0">
                        <div className="text-right">
                          <p className={`font-bold ${item.score >= 85 ? 'text-success' : item.score >= 70 ? 'text-primary-600' : item.score >= 50 ? 'text-warning' : 'text-error'}`}>
                            {item.score}
                          </p>
                          <p className="text-[10px] text-neutral-500 uppercase">{item.category}</p>
                        </div>
                        <button 
                          onClick={() => deleteFromHistory(item.id)}
                          className="text-neutral-400 hover:text-error transition-colors p-1"
                          title="Delete record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>

          <div className="lg:mt-0 print:w-full">
            {appState === 'idle' && !promptText && (
              <div className="h-full min-h-[400px] flex items-center justify-center border-2 border-dashed border-neutral-200 rounded-lg bg-neutral-50/30 print:hidden text-center p-8 text-neutral-500">
                Enter a team name and upload a file to begin evaluation.
              </div>
            )}
            
            {appState === 'success' && <Report />}
          </div>

        </div>
      </div>
    </main>
  );
}
