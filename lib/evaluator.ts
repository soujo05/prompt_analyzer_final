export interface EvaluationScores {
  alignment: number;
  functional: number;
  structure: number;
  code_guidance: number;
  output_spec: number;
  edge_cases: number;
  prompt_quality: number;
  hinglish_clarity: number;
}

export interface EvaluationResult {
  scores: EvaluationScores;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  ai_likeness: 'low' | 'medium' | 'high';
  final_score?: number; // Calculated field
  category?: 'Top Tier' | 'Strong' | 'Average' | 'Weak'; // Calculated field
}

const EVALUATION_PROMPT = `You are an expert prompt engineering evaluator.

The prompt you are evaluating is designed to generate a Python-based Resume Analyzer tool.

Evaluate it based on:

1. Problem alignment (resume analysis clarity) (Out of 20)
2. Functional coverage (input, parsing, feedback, suggestions) (Out of 20)
3. Instruction clarity and structure (Out of 15)
4. Code generation guidance (modularity, readability) (Out of 15)
5. Output format specification (Out of 10)
6. Edge case handling (Out of 10)
7. Prompt engineering quality (Out of 5)
8. Hinglish clarity (mixed language robustness) (Out of 5)

Return STRICT JSON matching this schema:

{
  "scores": {
    "alignment": number,
    "functional": number,
    "structure": number,
    "code_guidance": number,
    "output_spec": number,
    "edge_cases": number,
    "prompt_quality": number,
    "hinglish_clarity": number
  },
  "strengths": ["string", "string", "string"],
  "weaknesses": ["string", "string", "string"],
  "suggestions": ["string", "string", "string"],
  "ai_likeness": "low|medium|high"
}

Ensure the response contains ONLY the JSON string. Do not use Markdown formatting for the JSON block (\`\`\`json).`;

export const evaluatePrompt = async (promptContent: string): Promise<EvaluationResult> => {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_api_key_here') {
    throw new Error('Gemini API Key is not configured.');
  }

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: EVALUATION_PROMPT },
              { text: `\n\nHere is the prompt to evaluate:\n\n${promptContent}` },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`API Error ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!resultText) {
      throw new Error('Invalid response received from Gemini API');
    }

    const evaluationJSON = JSON.parse(resultText) as EvaluationResult;
    
    // Calculate final score
    let totalScore = 
      evaluationJSON.scores.alignment +
      evaluationJSON.scores.functional +
      evaluationJSON.scores.structure +
      evaluationJSON.scores.code_guidance +
      evaluationJSON.scores.output_spec +
      evaluationJSON.scores.edge_cases +
      evaluationJSON.scores.prompt_quality +
      evaluationJSON.scores.hinglish_clarity;

    if (evaluationJSON.ai_likeness.toLowerCase() === 'high') {
      totalScore -= 3;
    }

    // Clamp score to 0-100
    totalScore = Math.max(0, Math.min(100, totalScore));

    evaluationJSON.final_score = totalScore;
    
    if (totalScore >= 85) {
      evaluationJSON.category = 'Top Tier';
    } else if (totalScore >= 70) {
      evaluationJSON.category = 'Strong';
    } else if (totalScore >= 50) {
      evaluationJSON.category = 'Average';
    } else {
      evaluationJSON.category = 'Weak';
    }

    return evaluationJSON;
  } catch (error: any) {
    console.error('Evaluation Error:', error);
    if (error.message && error.message.includes('API Error')) {
      throw error;
    }
    throw new Error(`Evaluation failed: ${error.message || 'Unknown error'}`);
  }
};
