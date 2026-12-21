import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getApiErrorStatus(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; message?: string };
  const rawMessage = anyErr?.message || 'Unexpected error calling AI insights service.';
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || anyErr?.status === 403) {
    return {
      status: 403,
      message: 'The configured API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || anyErr?.status === 429) {
    return {
      status: 429,
      message: 'AI rate limit or quota exceeded. Please try again shortly or review your quota in Settings > Secrets.',
    };
  }
  return {
    status: anyErr?.status && anyErr.status >= 400 && anyErr.status < 600 ? anyErr.status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'talentpulse-recruitment-intelligence' });
  });

  app.get('/api/sample-csv', (_req: Request, res: Response) => {
    const samplePath = path.resolve(__dirname, 'data', 'sample_recruitment_data.csv');
    if (!fs.existsSync(samplePath)) {
      res.status(404).json({ error: 'Sample recruitment CSV dataset not found.' });
      return;
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sample_recruitment_data.csv"');
    res.sendFile(samplePath);
  });

  app.post('/api/insights', async (req: Request, res: Response) => {
    const { summary } = req.body ?? {};
    if (!summary || typeof summary !== 'object') {
      res.status(400).json({ error: 'A calculated recruitment summary object is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in this environment. Add it in Settings > Secrets (or .env locally) to generate AI insights.',
      });
      return;
    }

    const systemInstruction = [
      'You are a senior people analytics specialist writing an executive recruitment report strictly from the provided calculated dataset JSON.',
      'ABSOLUTE GROUNDING & STATISTICAL INTEGRITY RULES:',
      '1. Only cite numbers, job roles, statuses, months, score bands, and experience levels that appear directly in the provided JSON.',
      '2. NEVER invent, estimate, extrapolate, or hallucinate missing figures, time-to-hire days, salaries, or unsupported causes.',
      '3. Always cite exact denominators for rates and averages (e.g., "Selected 35/140 = 25.0%", "avg score 74.2 across 137 valid scores").',
      '4. Distinguish Overall Selection Rate (Selected / Total Applicants) from Decided Selection Rate (Selected / (Selected + Rejected)).',
      '5. Always distinguish Selected, Shortlisted, Pending, and Rejected counts clearly — never combine Shortlisted with Selected.',
      '6. Check reliableComparison on each role in rolePerformance (threshold minimumRoleSampleForReliableComparison). Explicitly flag small sample sizes instead of treating them as definitive hiring failures.',
      '7. Distinguish correlation from causation: higher screening scores among Selected candidates show an observed association in the dataset, not proof of job performance.',
      '8. If a required column is in dataset.missingColumns or KPI is null, explicitly state that analysis is unavailable.',
      '9. Mention active filters if dataset.activeFilters is not "None (all cleaned records)".',
      '10. Mention data-quality caveats (duplicatesDetected, missingCellsInFile, invalidTypeCellsInFile, completenessScorePct) in dataLimitations.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Analyze this calculated recruitment dataset summary and provide grounded HR insights:\n\n${JSON.stringify(summary, null, 2)}`,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low', seed: 42 },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              executiveSummary: {
                type: 'string',
                description: '2-4 sentence overview citing exact applicant counts, status breakdown, Overall Selection Rate with denominator, and active filter scope.',
              },
              topApplicationRoles: {
                type: 'string',
                description: 'Job roles receiving the most applications with exact counts and share of total, or unavailable if Job_Role is missing.',
              },
              lowSelectionRoles: {
                type: 'string',
                description: 'Positions with the lowest selection rates citing exact Selected/Total counts and flagging small samples where reliableComparison is false.',
              },
              bottlenecks: {
                type: 'array',
                items: { type: 'string' },
                description: 'Concrete recruitment bottlenecks evidenced by pending backlogs, high rejection rates, or stalled shortlisted pools.',
              },
              screeningAnalysis: {
                type: 'string',
                description: 'Analysis of screening score bands and Selected vs Rejected average scores (noting correlation vs causation and sample sizes).',
              },
              recommendations: {
                type: 'array',
                items: { type: 'string' },
                description: 'Practical hiring efficiency improvements strictly anchored in observed dataset metrics.',
              },
              dataLimitations: {
                type: 'array',
                items: { type: 'string' },
                description: 'Duplicates detected, missing/invalid cells, missing columns, active filter scope, and small-sample caveats.',
              },
            },
            required: [
              'executiveSummary',
              'topApplicationRoles',
              'lowSelectionRoles',
              'bottlenecks',
              'screeningAnalysis',
              'recommendations',
              'dataLimitations',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The AI model returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ insights: parsed, generatedAt: new Date().toISOString() });
    } catch (err) {
      const { status, message } = getApiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/insights/ask', async (req: Request, res: Response) => {
    const { summary, question } = req.body ?? {};
    if (!summary || typeof summary !== 'object') {
      res.status(400).json({ error: 'Dataset summary is required.' });
      return;
    }
    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Please enter a question about the recruitment dataset.' });
      return;
    }
    if (question.length > 600) {
      res.status(400).json({ error: 'Question must be under 600 characters.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in this environment. Add it in Settings > Secrets (or .env locally) to ask AI questions.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Recruitment Dataset Summary JSON:\n${JSON.stringify(summary)}\n\nRecruiter Question: ${question.trim()}`,
        system_instruction:
          'Answer the recruiter question strictly using only the numbers, roles, statuses, score bands, and metrics in the provided recruitment JSON. Always include exact denominators for rates and averages. Distinguish Selected, Shortlisted, Pending, and Rejected counts clearly. Distinguish Overall Selection Rate (Selected / Total) from Decided Selection Rate (Selected / (Selected + Rejected)). Flag small sample sizes when reliableComparison is false. Distinguish correlation from causation. If data is missing or unavailable to answer the question, state so explicitly instead of guessing. Keep the answer concise in plain text.',
        generation_config: { thinking_level: 'low', seed: 42 },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'Empty response received. Please try again.' });
        return;
      }
      res.json({ answer });
    } catch (err) {
      const { status, message } = getApiErrorStatus(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TalentPulse Recruitment Intelligence running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
