import React from 'react';
import { useStore } from '@/lib/store';
import { MAX_SCORES, SCORE_LABELS, EvaluationScores } from '@/lib/evaluator';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Printer, Download } from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const getBarColor = (score: number, max: number): string => {
  const pct = (score / max) * 100;
  if (pct >= 75) return 'bg-green-500';
  if (pct >= 50) return 'bg-yellow-400';
  if (pct >= 30) return 'bg-orange-400';
  return 'bg-red-500';
};

export const Report = () => {
  const { evaluation, teamName, leaderName } = useStore();
  const reportRef = React.useRef<HTMLDivElement>(null);

  if (!evaluation) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    
    const canvas = await html2canvas(reportRef.current, {
      scale: 2,
      useCORS: true,
      logging: false,
    });
    
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'px',
      format: [canvas.width, canvas.height]
    });
    
    pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
    const downloadName = `${teamName.replace(/\s+/g, '_')}_${leaderName.replace(/\s+/g, '_')}.pdf`;
    pdf.save(downloadName || 'Evaluation_Report.pdf');
  };

  const { scores, justifications, implementation_readiness, strengths, weaknesses, suggestions, ai_likeness, final_score, category } = evaluation;

  const scoreKeys = Object.keys(MAX_SCORES) as (keyof EvaluationScores)[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <h2 className="text-2xl font-bold text-neutral-900">Evaluation Report</h2>
        <div className="flex space-x-3">
          <Button onClick={handleDownloadPDF} variant="primary">
            <Download className="mr-2 h-4 w-4" />
            Download PDF
          </Button>
          <Button onClick={handlePrint} variant="secondary">
            <Printer className="mr-2 h-4 w-4" />
            Export / Print
          </Button>
        </div>
      </div>

      <div ref={reportRef} className="bg-white">
        <Card className="print:border-0 print:shadow-none print:p-0">
          {(teamName || leaderName) && (
            <div className="mb-8 pb-6 border-b border-neutral-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              {teamName && (
                <div>
                  <p className="text-neutral-500 uppercase text-[10px] font-bold tracking-wider mb-1">Team Name</p>
                  <p className="text-neutral-800 font-semibold">{teamName}</p>
                </div>
              )}
              {leaderName && (
                <div>
                  <p className="text-neutral-500 uppercase text-[10px] font-bold tracking-wider mb-1">Team Leader</p>
                  <p className="text-neutral-800 font-semibold">{leaderName}</p>
                </div>
              )}
            </div>
          )}
        {/* Final Score */}
        <div className="mb-6 flex flex-col items-center sm:flex-row sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-neutral-800">Final Score</h3>
            <p className="text-sm text-neutral-500">Out of 100 possible points</p>
          </div>
          <div className="mt-4 flex items-center space-x-4 sm:mt-0">
            <span className="text-4xl font-bold text-primary-600">{Math.round(final_score || 0)}</span>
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
            <div className="space-y-5">
              {scoreKeys.map((key) => {
                const score = scores[key];
                const max = MAX_SCORES[key];
                const pct = (score / max) * 100;
                const barColor = getBarColor(score, max);

                return (
                  <div key={key}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm text-neutral-600">{SCORE_LABELS[key]}</span>
                      <span className="text-sm font-medium text-neutral-700">{Math.round(score)} / {max}</span>
                    </div>
                    <div className="w-full bg-neutral-200 rounded-full h-2.5 mb-2">
                      <div
                        className={`h-2.5 rounded-full ${barColor} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      ></div>
                    </div>
                    {justifications && justifications[key] && (
                      <div className="text-[11px] text-neutral-600 leading-relaxed whitespace-pre-wrap bg-neutral-50/80 p-2 rounded border border-neutral-100">
                        {justifications[key]}
                      </div>
                    )}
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

        {/* Readiness & AI Likeness */}
        <div className="mt-4 pt-4 border-t border-neutral-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {implementation_readiness !== undefined && (
            <div>
              <p className="text-sm text-neutral-500 flex items-center">
                <span className="font-medium mr-2">Implementation Readiness:</span> 
                <span className={`font-semibold ${implementation_readiness >= 8 ? 'text-green-600' : implementation_readiness >= 5 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {implementation_readiness} / 10.0
                </span>
              </p>
            </div>
          )}
          {ai_likeness && (
            <div>
              <p className="text-sm text-neutral-500 flex items-center">
                <span className="font-medium mr-2">AI Likeness:</span> 
                <Badge variant={ai_likeness === 'high' ? 'error' : ai_likeness === 'medium' ? 'warning' : 'success'}>
                  {ai_likeness.toUpperCase()}
                </Badge>
                {ai_likeness.toLowerCase() === 'high' && <span className="ml-2 text-xs text-error">(-5 penalty)</span>}
                {ai_likeness.toLowerCase() === 'medium' && <span className="ml-2 text-xs text-green-600">(+3 reward)</span>}
                {ai_likeness.toLowerCase() === 'low' && <span className="ml-2 text-xs text-green-600">(+10 reward)</span>}
              </p>
            </div>
          )}
        </div>
        </Card>
      </div>
    </div>
  );
};
