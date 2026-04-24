import React from 'react';
import { useStore } from '@/lib/store';
import { MAX_SCORES, SCORE_LABELS, EvaluationScores } from '@/lib/evaluator';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Printer } from 'lucide-react';

const getBarColor = (score: number, max: number): string => {
  const pct = (score / max) * 100;
  if (pct >= 75) return 'bg-green-500';
  if (pct >= 50) return 'bg-yellow-400';
  if (pct >= 30) return 'bg-orange-400';
  return 'bg-red-500';
};

export const Report = () => {
  const { evaluation } = useStore();

  if (!evaluation) return null;

  const handlePrint = () => {
    window.print();
  };

  const { scores, strengths, weaknesses, suggestions, ai_likeness, final_score, category } = evaluation;

  const scoreKeys = Object.keys(MAX_SCORES) as (keyof EvaluationScores)[];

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
        {/* Final Score */}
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

        {/* Score Breakdown + Strengths side by side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6 border-t border-neutral-200 pt-6">
          {/* Score Breakdown with Progress Bars */}
          <div>
            <h4 className="font-medium text-neutral-700 mb-4">Score Breakdown</h4>
            <div className="space-y-3">
              {scoreKeys.map((key) => {
                const score = scores[key];
                const max = MAX_SCORES[key];
                const pct = (score / max) * 100;
                const barColor = getBarColor(score, max);

                return (
                  <div key={key}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm text-neutral-600">{SCORE_LABELS[key]}</span>
                      <span className="text-sm font-medium text-neutral-700">{score} / {max}</span>
                    </div>
                    <div className="w-full bg-neutral-200 rounded-full h-2.5">
                      <div
                        className={`h-2.5 rounded-full ${barColor} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Strengths */}
          <div>
            <h4 className="font-medium text-neutral-700 mb-4">Strengths</h4>
            <ul className="list-disc list-inside text-sm text-neutral-600 space-y-2 ml-1">
              {strengths.map((str, i) => <li key={i}>{str}</li>)}
            </ul>
          </div>
        </div>

        {/* Weaknesses & Suggestions */}
        <div className="mt-6 border-t border-neutral-200 pt-6 space-y-6">
          <div>
            <h4 className="font-medium text-neutral-700 mb-2">Weaknesses</h4>
            <ul className="list-disc list-inside text-sm text-neutral-600 space-y-1.5 ml-1">
              {weaknesses.map((wk, i) => <li key={i}>{wk}</li>)}
            </ul>
          </div>
          <div>
            <h4 className="font-medium text-neutral-700 mb-2">Improvement Suggestions</h4>
            <ul className="list-disc list-inside text-sm text-neutral-600 space-y-1.5 ml-1 pb-2">
              {suggestions.map((sug, i) => <li key={i}>{sug}</li>)}
            </ul>
          </div>
        </div>

        {/* AI Likeness */}
        {ai_likeness && (
          <div className="mt-4 pt-4 border-t border-neutral-200">
            <p className="text-sm text-neutral-500 flex items-center">
              <span className="font-medium mr-2">AI Likeness:</span> 
              <Badge variant={ai_likeness === 'high' ? 'error' : ai_likeness === 'medium' ? 'warning' : 'success'}>
                {ai_likeness.toUpperCase()}
              </Badge>
              {ai_likeness.toLowerCase() === 'high' && <span className="ml-2 text-xs text-error">(-5 penalty applied)</span>}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
};
