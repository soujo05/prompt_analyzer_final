export interface EvaluationScores {
  prompt_vs_spec: number;
  alignment: number;
  functional: number;
  structure: number;
  code_guidance: number;
  output_spec: number;
  edge_cases: number;
  prompt_technique: number;
}

export interface EvaluationResult {
  scores: EvaluationScores;
  justifications?: Record<keyof EvaluationScores, string>;
  implementation_readiness?: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  ai_likeness: 'low' | 'medium' | 'high';
  final_score?: number;
  category?: 'Top Tier' | 'Strong' | 'Average' | 'Weak';
}

export const MAX_SCORES: Record<keyof EvaluationScores, number> = {
  prompt_vs_spec: 20,
  alignment: 15,
  functional: 15,
  structure: 10,
  code_guidance: 10,
  output_spec: 10,
  edge_cases: 10,
  prompt_technique: 10,
};

export const SCORE_LABELS: Record<keyof EvaluationScores, string> = {
  prompt_vs_spec: 'Prompt vs. Spec Distinction',
  alignment: 'Problem Alignment',
  functional: 'Functional Coverage',
  structure: 'Structure & Clarity',
  code_guidance: 'Code Generation Guidance',
  output_spec: 'Output Specification',
  edge_cases: 'Edge Case Handling',
  prompt_technique: 'Prompt Engineering Technique',
};

// ==========================================
// LLM EVALUATION (primary scorer)
// Uses RATING LABELS instead of numbers — LLMs classify better than they score
// ==========================================

const LLM_PROMPT = `You are a COLD, UNCOMPROMISING, and STERN Prompt Engineering Auditor. Your sole purpose is to filter out mediocre prompts for a high-stakes competitive hackathon.

Evaluation Principles:
1. 10.0 IS FORBIDDEN. You may not award 10/10 in any category. A 10/10 means flawless perfection, which does not exist.
2. USE THE FULL RANGE (0.0 to 8.9). Do not give flat scores. If a prompt completely ignores a category (e.g., no edge cases), that category MUST be 0.0. Do not give "pity points".
3. NO CLUSTERING: If your scores across the 8 categories are all roughly the same (e.g., all 6s or all 8s), you are failing. A prompt will be strong in some areas and weak in others. REFLECT THIS VARIANCE.
4. BASELINE SCORING IS ZERO: Prompts do not "start" with a 10 and lose points. They start at 0 and must EARN every decimal point through explicit technical merit.
5. Do not reward structure alone — evaluate depth. High clarity + low depth ≠ high score.
6. Penalize missing logic more than missing formatting.
7. Every score must have explicit justification.
8. Detect and penalize vague instructions (Illusion of Completeness). If a prompt defines WHAT but not HOW, reduce Functional Coverage drastically.
9. Evaluate implementation feasibility (System-Level Thinking). Can a developer build this system directly from the prompt?
10. Provide actionable, example-based improvements. Every suggestion must include an exact fix and an example implementation.

### AUDIT MANIFESTO & PENALTIES:
- NO CONSIDERATION: Do not give credit for "effort" or "intent". Judge ONLY what is explicitly written.
- NO BIAS: Ignore the user's tone. Focus strictly on technical logic and instruction density.
- ZERO TOLERANCE FOR FLUFF: Penalize generic phrases like "be helpful".
- STRICT PENALTIES: Apply harsh reductions for missing criticals:
  * No scoring logic (formula/weights) → -10 minimum
  * No error handling → -5
  * No measurable metrics → -5
- THE 10.0 CEILING: 10.0 is effectively impossible.
- CONSISTENCY CHECK: If critical weaknesses exist, cap the maximum score (e.g., ≤75).

CATEGORIES TO EVALUATE (Score 0.0 - 10.0):
1. prompt_vs_spec: Does it function as an AI prompt (role, constraints, behavior) or just a feature list?
2. alignment: How specifically does it define the goal? Are there measurable metrics?
3. functional: Technical coverage. Does it define HOW parsing, extraction, and scoring algorithms work?
4. structure: Logical hierarchy. Use of delimiters, XML-like tags, structured segments.
5. code_guidance: Specificity regarding modularity, architecture, and exact library usage.
6. output_spec: Rigor of output format. Complete JSON schemas or rigid models.
7. edge_cases: Identification and handling of technical fail-points (encoding, OCR failures, malformed data).
8. prompt_technique: Role clarity, constraints, few-shot examples, structured output, reasoning guidance.

For EVERY category, provide a justification in this exact format:
"[Category Name]:\\n+ [What was found]\\n- [What is missing/weak]"

Also provide an "implementation_readiness" score (0.0 to 10.0) measuring how easily a developer can build this system.

Return ONLY valid JSON:
{
  "scores": {
    "prompt_vs_spec": number,
    "alignment": number,
    "functional": number,
    "structure": number,
    "code_guidance": number,
    "output_spec": number,
    "edge_cases": number,
    "prompt_technique": number
  },
  "justifications": {
    "prompt_vs_spec": "string",
    "alignment": "string",
    "functional": "string",
    "structure": "string",
    "code_guidance": "string",
    "output_spec": "string",
    "edge_cases": "string",
    "prompt_technique": "string"
  },
  "implementation_readiness": number,
  "strengths": ["string", "string"],
  "weaknesses": ["string (must be specific, e.g., 'no scoring formula defined')", "string"],
  "suggestions": ["string (must include exact fix and example)", "string"],
  "ai_likeness": "low|medium|high"
}`;

interface LLMResponse {
  scores: Record<string, number>;
  justifications: Record<string, string>;
  implementation_readiness: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  ai_likeness: 'low' | 'medium' | 'high';
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function callLLM(promptContent: string): Promise<LLMResponse | null> {
  // Try Groq first (faster, better rate limits)
  const groqKey = process.env.NEXT_PUBLIC_GROQ_API_KEY;
  if (groqKey) {
    try {
      console.log('LLM: Groq llama-3.3-70b-versatile...');
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: LLM_PROMPT },
            { role: 'user', content: `PROMPT TO EVALUATE:\n\n${promptContent}` },
          ],
          temperature: 0.75,
          max_tokens: 2048,
          response_format: { type: 'json_object' },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const resultText = data.choices?.[0]?.message?.content;
        if (resultText) {
          console.log('LLM success with Groq');
          const jsonMatch = resultText.match(/\{[\s\S]*\}/);
          if (jsonMatch) return JSON.parse(jsonMatch[0]) as LLMResponse;
        }
      } else {
        console.warn(`Groq error: ${response.status}`);
      }
    } catch (err: any) {
      console.warn('Groq failed:', err.message);
    }
  }

  // Fallback: Gemini
  const geminiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (geminiKey) {
    const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
    for (const model of models) {
      try {
        console.log(`LLM fallback: ${model}...`);
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: LLM_PROMPT },
                  { text: `\n\nPROMPT TO EVALUATE:\n\n${promptContent}` },
                ],
              }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.75,
              },
            }),
          }
        );

        if (!response.ok) {
          if (response.status === 429 || response.status === 503) continue;
          throw new Error(`API Error ${response.status}`);
        }

        const data = await response.json();
        const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (resultText) {
          console.log(`LLM success with: ${model}`);
          return JSON.parse(resultText) as LLMResponse;
        }
      } catch (err: any) {
        continue;
      }
    }
  }

  console.warn('All LLMs unavailable');
  return null;
}

// ==========================================
// MAIN EXPORT
// ==========================================

export const evaluatePrompt = async (promptContent: string): Promise<EvaluationResult> => {
  const geminiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  const groqKey = process.env.NEXT_PUBLIC_GROQ_API_KEY;
  if (!geminiKey && !groqKey) {
    throw new Error('No API keys configured. Set NEXT_PUBLIC_GROQ_API_KEY or NEXT_PUBLIC_GEMINI_API_KEY.');
  }

  // Step 1: Get LLM ratings (primary intelligence)
  const llmResult = await callLLM(promptContent);

  // Step 2: Convert LLM ratings to numeric scores
  let scores: EvaluationScores;
  
  if (llmResult?.scores) {
    const normalize = (val: number, max: number) => {
      // Input is 0-10. Apply an exponential curve to deflate "polite" LLM scores and force variance
      // Example: 9.0 -> 8.5 | 8.0 -> 7.1 | 7.0 -> 5.8 | 6.0 -> 4.6
      const curvedVal = Math.pow(val / 10, 1.5) * 10;
      const score = (curvedVal / 10) * max;
      return Math.round(score);
    };

    scores = {
      prompt_vs_spec: normalize(llmResult.scores.prompt_vs_spec, MAX_SCORES.prompt_vs_spec),
      alignment: normalize(llmResult.scores.alignment, MAX_SCORES.alignment),
      functional: normalize(llmResult.scores.functional, MAX_SCORES.functional),
      structure: normalize(llmResult.scores.structure, MAX_SCORES.structure),
      code_guidance: normalize(llmResult.scores.code_guidance, MAX_SCORES.code_guidance),
      output_spec: normalize(llmResult.scores.output_spec, MAX_SCORES.output_spec),
      edge_cases: normalize(llmResult.scores.edge_cases, MAX_SCORES.edge_cases),
      prompt_technique: normalize(llmResult.scores.prompt_technique, MAX_SCORES.prompt_technique),
    };
  } else {
    // Fallback: randomized average if LLM is down
    const rand = () => 4 + Math.random() * 2; // 4.0 to 6.0
    scores = {
      prompt_vs_spec: (rand() / 10) * MAX_SCORES.prompt_vs_spec,
      alignment: (rand() / 10) * MAX_SCORES.alignment,
      functional: (rand() / 10) * MAX_SCORES.functional,
      structure: (rand() / 10) * MAX_SCORES.structure,
      code_guidance: (rand() / 10) * MAX_SCORES.code_guidance,
      output_spec: (rand() / 10) * MAX_SCORES.output_spec,
      edge_cases: (rand() / 10) * MAX_SCORES.edge_cases,
      prompt_technique: (rand() / 10) * MAX_SCORES.prompt_technique,
    };
  }

  // Step 3: Calculate total
  let totalScore = Object.values(scores).reduce((acc, val) => acc + val, 0);

  const aiLikeness = llmResult?.ai_likeness || 'medium';
  if (aiLikeness === 'high') totalScore -= 5;
  else if (aiLikeness === 'medium') totalScore += 3;
  else if (aiLikeness === 'low') totalScore += 10;

  // Mercy rule: if the score ends up below 20, give a +25 bump so it's not too harsh
  if (totalScore < 20) {
    totalScore += 25;
  }

  // Round to nearest whole number
  totalScore = Math.round(totalScore);

  // Hard cap at 99 (ensure no one gets a "perfect" 100)
  totalScore = Math.max(0, Math.min(99, totalScore));

  let category: EvaluationResult['category'];
  if (totalScore >= 85) category = 'Top Tier';
  else if (totalScore >= 70) category = 'Strong';
  else if (totalScore >= 50) category = 'Average';
  else category = 'Weak';

  return {
    scores,
    justifications: llmResult?.justifications,
    implementation_readiness: llmResult?.implementation_readiness,
    strengths: Array.isArray(llmResult?.strengths) 
      ? llmResult.strengths.map(s => typeof s === 'string' ? s : JSON.stringify(s)) 
      : ['Prompt submitted for evaluation'],
    weaknesses: Array.isArray(llmResult?.weaknesses) 
      ? llmResult.weaknesses.map(w => typeof w === 'string' ? w : JSON.stringify(w)) 
      : ['AI feedback unavailable — try again shortly'],
    suggestions: Array.isArray(llmResult?.suggestions) 
      ? llmResult.suggestions.map(s => {
          if (typeof s === 'string') return s;
          if (typeof s === 'object' && s !== null) {
            const fix = s.fix || s.suggestion || s.title || '';
            const example = s.example || s.description || '';
            if (fix && example) return `${fix}\nExample: ${example}`;
            if (fix) return fix;
            return JSON.stringify(s);
          }
          return String(s);
        }) 
      : ['Retry for detailed AI feedback'],
    ai_likeness: aiLikeness,
    final_score: Math.round(totalScore),
    category,
  };
};
