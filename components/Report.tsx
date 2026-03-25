import React from 'react';
import { useStore } from '@/lib/store';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Printer } from 'lucide-react';

export const Report = () => {
  const { evaluation } = useStore();

  if (!evaluation) return null;

  const handlePrint = () => {
    window.print();
  };

  const { scores, strengths, weaknesses, suggestions, ai_likeness, final_score, category } = evaluation;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <h2 className="text-2xl font-bold text-neutral-900">Evaluation Report</h2>
        <Button onClick={handlePrint} variant="secondary">
          <Printer className="mr-2 h-4 w-4" />
          Export / Print
        </Button>
      </div>

      <Card className="print:border-0 print:shadow-none print:p-0">
        <div className="mb-6 flex flex-col items-center sm:flex-row sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-neutral-800">Final Score</h3>
            <p className="text-sm text-neutral-500">Out of 100 possible points</p>
          </div>
          <div className="mt-4 flex items-center space-x-4 sm:mt-0">
            <span className="text-4xl font-bold text-primary-600">{final_score}</span>
            <Badge variant={
              category === 'Top Tier' ? 'success' : 
              category === 'Strong' ? 'primary' : 
              category === 'Average' ? 'warning' : 'error'
            } className="text-sm px-3 py-1">
              {category}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 border-t border-neutral-200 pt-6">
          <div className="space-y-2">
            <h4 className="font-medium text-neutral-700">Score Breakdown</h4>
            <ul className="space-y-1 text-sm text-neutral-600">
              <li className="flex justify-between"><span>Problem Alignment:</span> <span>{scores.alignment} / 20</span></li>
              <li className="flex justify-between"><span>Functional Coverage:</span> <span>{scores.functional} / 20</span></li>
              <li className="flex justify-between"><span>Structure & Clarity:</span> <span>{scores.structure} / 15</span></li>
              <li className="flex justify-between"><span>Code Guidelines:</span> <span>{scores.code_guidance} / 15</span></li>
              <li className="flex justify-between"><span>Output Specification:</span> <span>{scores.output_spec} / 10</span></li>
              <li className="flex justify-between"><span>Edge Case Handling:</span> <span>{scores.edge_cases} / 10</span></li>
              <li className="flex justify-between"><span>Prompting Quality:</span> <span>{scores.prompt_quality} / 5</span></li>
              <li className="flex justify-between"><span>Hinglish Robustness:</span> <span>{scores.hinglish_clarity} / 5</span></li>
            </ul>
          </div>
          <div className="space-y-4">
            <div>
              <h4 className="font-medium text-neutral-700 flex items-center mb-2">Strengths</h4>
              <ul className="list-disc list-inside text-sm text-neutral-600 space-y-1 ml-1">
                {strengths.map((str, i) => <li key={i}>{str}</li>)}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-neutral-200 pt-6 space-y-4">
          <div>
            <h4 className="font-medium text-neutral-700 mb-2">Weaknesses</h4>
            <ul className="list-disc list-inside text-sm text-neutral-600 space-y-1 ml-1">
              {weaknesses.map((wk, i) => <li key={i}>{wk}</li>)}
            </ul>
          </div>
          <div>
            <h4 className="font-medium text-neutral-700 mb-2">Improvement Suggestions</h4>
            <ul className="list-disc list-inside text-sm text-neutral-600 space-y-1 ml-1 pb-2">
              {suggestions.map((sug, i) => <li key={i}>{sug}</li>)}
            </ul>
          </div>
        </div>

        {ai_likeness && (
          <div className="mt-4 pt-4 border-t border-neutral-200">
            <p className="text-sm text-neutral-500 flex items-center">
              <span className="font-medium mr-2">AI Likeness:</span> 
              <Badge variant={ai_likeness === 'high' ? 'error' : ai_likeness === 'medium' ? 'warning' : 'success'}>
                {ai_likeness.toUpperCase()}
              </Badge>
              {ai_likeness.toLowerCase() === 'high' && <span className="ml-2 text-xs text-error">(-3 penalty applied)</span>}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
};
