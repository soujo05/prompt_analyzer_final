"use client";

import React, { useRef } from 'react';
import { useStore } from '@/lib/store';
import { extractTextFromFile } from '@/lib/pdf-parser';
import { evaluatePrompt } from '@/lib/evaluator';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Report } from '@/components/Report';
import { UploadCloud, FileText, AlertCircle } from 'lucide-react';

export default function Home() {
  const { 
    appState, 
    promptText, 
    fileName, 
    errorMessage, 
    setAppState, 
    setPromptData, 
    setEvaluationResult, 
    setError 
  } = useStore();
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && file.type !== 'text/plain') {
      setError('Please upload a valid PDF or TXT file.');
      return;
    }

    setAppState('parsing');

    try {
      const text = await extractTextFromFile(file);
      if (!text || text.trim().length === 0) {
        throw new Error('No text content found in the PDF.');
      }
      setPromptData(text, file.name);
    } catch (err: any) {
      setError(err.message || 'Failed to extract text from PDF');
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
        
        <header className="print:hidden pb-4 border-b border-neutral-200 mb-8">
          <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight">Prompt Analyzer</h1>
          <p className="text-neutral-500 mt-1">Manual Evaluation Tool for Vibeathon MVP</p>
        </header>

        {errorMessage && (
          <div className="print:hidden bg-error/10 border border-error/20 p-4 rounded-md flex items-start text-error">
            <AlertCircle className="w-5 h-5 mr-3 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-medium text-error">Error</h3>
              <p className="text-sm mt-1">{errorMessage}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 print:block">
          
          <div className="space-y-6 print:hidden">
            <Card className="flex flex-col items-center justify-center border-dashed border-2 p-8 bg-neutral-50/50 transition-colors hover:bg-neutral-100">
              <UploadCloud className="w-10 h-10 text-neutral-400 mb-4" />
              <p className="text-sm font-medium text-neutral-700 mb-1">Upload Participant File</p>
              <p className="text-xs text-neutral-500 mb-4 text-center">We will extract the Markdown prompt automatically</p>
              
              <input 
                type="file" 
                accept="application/pdf, text/plain"
                className="hidden" 
                ref={fileInputRef}
                onChange={handleFileUpload}
              />
              <Button 
                variant="secondary" 
                onClick={() => fileInputRef.current?.click()}
                disabled={appState === 'parsing' || appState === 'evaluating'}
                isLoading={appState === 'parsing'}
              >
                {appState === 'parsing' ? 'Processing File...' : 'Select PDF or TXT File'}
              </Button>
            </Card>

            {promptText && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold flex items-center text-neutral-700">
                    <FileText className="w-4 h-4 mr-2" />
                    Extracted Prompt Preview
                  </h3>
                  <span className="text-xs text-neutral-500">{fileName}</span>
                </div>
                <div className="max-h-[500px] overflow-auto bg-neutral-900 text-neutral-50 border border-neutral-800 rounded-lg p-3">
                  <pre className="text-xs font-mono whitespace-pre-wrap break-words leading-relaxed selection:bg-neutral-700 selection:text-white">
                    {promptText}
                  </pre>
                </div>
                
                <Button 
                  className="w-full mt-4 py-6 text-lg" 
                  onClick={handleGenerateReport}
                  isLoading={appState === 'evaluating'}
                  disabled={appState === 'evaluating' || appState === 'parsing'}
                >
                  {appState === 'evaluating' ? 'Analyzing with Gemini...' : 'Generate Report'}
                </Button>
              </div>
            )}
          </div>

          <div className="lg:mt-0 print:w-full">
            {appState === 'idle' && !promptText && (
              <div className="h-full min-h-[400px] flex items-center justify-center border-2 border-dashed border-neutral-200 rounded-lg bg-neutral-50/30 print:hidden text-center p-8 text-neutral-500">
                Upload a PDF or TXT file to begin evaluating the prompt.
              </div>
            )}
            
            {appState === 'success' && <Report />}
          </div>

        </div>
      </div>
    </main>
  );
}
