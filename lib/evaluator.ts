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
// CONTENT QUALITY SIGNALS (keyword-independent)
// Measures HOW well something is written, not WHAT words are used
// ==========================================

function computeQualityModifier(promptText: string): number {
  let modifier = 0;
  const text = promptText.trim();
  const lines = text.split('\n').filter(l => l.trim().length > 0);

  // 1. Length quality (-5 to +5)
  const wordCount = text.split(/\s+/).length;
  if (wordCount < 50) modifier -= 5;         // too short = lazy
  else if (wordCount < 150) modifier -= 2;    // minimal effort
  else if (wordCount < 500) modifier += 2;    // decent detail
  else if (wordCount < 1500) modifier += 5;   // comprehensive
  else modifier += 3;                          // very long, possibly verbose

  // 2. Structure quality (-3 to +5)
  const headings = (text.match(/^#{1,4}\s/gm) || []).length;
  const numberedItems = (text.match(/^\d+[\.\)]/gm) || []).length;
  const bulletPoints = (text.match(/^[\-\*\•]\s/gm) || []).length;
  const codeBlocks = (text.match(/```/g) || []).length / 2;

  if (headings === 0 && numberedItems === 0 && bulletPoints === 0) {
    modifier -= 3; // wall of text
  } else {
    modifier += Math.min(5, headings + Math.floor(numberedItems / 3) + Math.floor(bulletPoints / 5) + codeBlocks);
  }

  // 3. Specificity (-2 to +3) — concrete details signal quality
  const hasNumbers = (text.match(/\d+/g) || []).length;
  const hasQuotedStrings = (text.match(/["'`][^"'`]+["'`]/g) || []).length;
  const hasJsonLike = text.includes('{') && text.includes('}');

  if (hasNumbers > 5) modifier += 1;
  if (hasQuotedStrings > 3) modifier += 1;
  if (hasJsonLike) modifier += 1;
  if (hasNumbers <= 1 && !hasJsonLike) modifier -= 2;

  // Range: roughly -10 to +13
  return modifier;
}

// ==========================================
// LLM EVALUATION (primary scorer)
// Uses RATING LABELS instead of numbers — LLMs classify better than they score
// ==========================================

const LLM_PROMPT = `You are evaluating a prompt written to instruct an AI to build a Resume Analyzer tool. This is for a competitive hackathon screening round.

For each category, assign a RATING from: "poor", "below_average", "average", "good", "excellent"

RATING GUIDE:
- "poor": Category is completely missing or irrelevant
- "below_average": Mentioned vaguely, no useful detail  
- "average": Present with some detail but nothing special
- "good": Well-covered with specific, actionable detail
- "excellent": Exceptionally thorough, production-quality — very rare

CATEGORIES TO RATE:
1. prompt_vs_spec: Does it function as an AI prompt (role, constraints, behavior) or just a feature list?
2. alignment: How specifically does it define the resume analysis goal with measurable outcomes?
3. functional: Does it cover core modules (parsing, extraction, feedback, scoring, gap detection)?
4. structure: Is it well-organized with headings, steps, logical flow?
5. code_guidance: Does it specify architecture, libraries, modularity, error handling?
6. output_spec: Does it define structured output formats (JSON/schemas/data models)?
7. edge_cases: Does it address error scenarios (empty files, invalid input, encoding)?
8. prompt_technique: Does it use advanced techniques (role prompting, chain-of-thought, few-shot, constraints)?

Also provide qualitative feedback.

Return ONLY valid JSON:
{
  "ratings": {
    "prompt_vs_spec": "poor|below_average|average|good|excellent",
    "alignment": "poor|below_average|average|good|excellent",
    "functional": "poor|below_average|average|good|excellent",
    "structure": "poor|below_average|average|good|excellent",
    "code_guidance": "poor|below_average|average|good|excellent",
    "output_spec": "poor|below_average|average|good|excellent",
    "edge_cases": "poor|below_average|average|good|excellent",
    "prompt_technique": "poor|below_average|average|good|excellent"
  },
  "strengths": ["string", "string", "string", "string", "string"],
  "weaknesses": ["string", "string", "string", "string", "string"],
  "suggestions": ["string", "string", "string"],
  "ai_likeness": "low|medium|high"
}`;

// Convert rating labels to numeric scores
const RATING_TO_PERCENT: Record<string, number> = {
  'poor': 0.05,
  'below_average': 0.20,
  'average': 0.38,
  'good': 0.58,
  'excellent': 0.75,
};

function ratingToScore(rating: string, max: number): number {
  const pct = RATING_TO_PERCENT[rating?.toLowerCase()] ?? 0.5;
  return Math.round(max * pct);
}

interface LLMResponse {
  ratings: Record<string, string>;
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
          temperature: 0.3,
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
                temperature: 0.3,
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
  
  if (llmResult?.ratings) {
    scores = {
      prompt_vs_spec: ratingToScore(llmResult.ratings.prompt_vs_spec, MAX_SCORES.prompt_vs_spec),
      alignment: ratingToScore(llmResult.ratings.alignment, MAX_SCORES.alignment),
      functional: ratingToScore(llmResult.ratings.functional, MAX_SCORES.functional),
      structure: ratingToScore(llmResult.ratings.structure, MAX_SCORES.structure),
      code_guidance: ratingToScore(llmResult.ratings.code_guidance, MAX_SCORES.code_guidance),
      output_spec: ratingToScore(llmResult.ratings.output_spec, MAX_SCORES.output_spec),
      edge_cases: ratingToScore(llmResult.ratings.edge_cases, MAX_SCORES.edge_cases),
      prompt_technique: ratingToScore(llmResult.ratings.prompt_technique, MAX_SCORES.prompt_technique),
    };
  } else {
    // Fallback: all average if LLM is down
    scores = {
      prompt_vs_spec: ratingToScore('average', MAX_SCORES.prompt_vs_spec),
      alignment: ratingToScore('average', MAX_SCORES.alignment),
      functional: ratingToScore('average', MAX_SCORES.functional),
      structure: ratingToScore('average', MAX_SCORES.structure),
      code_guidance: ratingToScore('average', MAX_SCORES.code_guidance),
      output_spec: ratingToScore('average', MAX_SCORES.output_spec),
      edge_cases: ratingToScore('average', MAX_SCORES.edge_cases),
      prompt_technique: ratingToScore('average', MAX_SCORES.prompt_technique),
    };
  }

  // Step 3: Apply content quality modifier (keyword-independent)
  const qualityMod = computeQualityModifier(promptContent);

  // Step 4: Calculate total
  let totalScore = Object.values(scores).reduce((acc, val) => acc + val, 0);
  totalScore += qualityMod;

  const aiLikeness = llmResult?.ai_likeness || 'medium';
  if (aiLikeness === 'high') totalScore -= 5;
  else if (aiLikeness === 'medium') totalScore -= 2;

  // Hard cap at 94
  totalScore = Math.max(0, Math.min(94, totalScore));

  let category: EvaluationResult['category'];
  if (totalScore >= 85) category = 'Top Tier';
  else if (totalScore >= 70) category = 'Strong';
  else if (totalScore >= 50) category = 'Average';
  else category = 'Weak';

  return {
    scores,
    strengths: llmResult?.strengths || ['Prompt submitted for evaluation'],
    weaknesses: llmResult?.weaknesses || ['AI feedback unavailable — try again shortly'],
    suggestions: llmResult?.suggestions || ['Retry for detailed AI feedback'],
    ai_likeness: aiLikeness,
    final_score: totalScore,
    category,
  };
};
