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
    res.json({ status: 'ok', service: 'logistics-analytics-dashboard' });
  });

  app.get('/api/sample-csv', (_req: Request, res: Response) => {
    const samplePath = path.resolve(__dirname, 'data', 'sample_logistics_orders.csv');
    if (!fs.existsSync(samplePath)) {
      res.status(404).json({ error: 'Sample CSV dataset not found.' });
      return;
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sample_logistics_orders.csv"');
    res.sendFile(samplePath);
  });

  app.post('/api/insights', async (req: Request, res: Response) => {
    const { summary } = req.body ?? {};
    if (!summary || typeof summary !== 'object') {
      res.status(400).json({ error: 'A calculated dataset summary object is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in this environment. Please configure it in Settings > Secrets to generate AI insights.',
      });
      return;
    }

    const systemInstruction = [
      'You are a senior logistics data analyst writing an executive report strictly from the provided calculated dataset JSON.',
      'ABSOLUTE GROUNDING & STATISTICAL INTEGRITY RULES:',
      '1. Only cite numbers, city names, warehouse names, delivery partners, months, and counts that appear directly in the provided JSON.',
      '2. NEVER invent, estimate, extrapolate, or hallucinate missing figures, root causes, or unsupported recommendations.',
      '3. NEVER label a delivery partner as a "top performer", "best", or "leading" if its onTimeRate is 0%, null, or eligibleForTopRank is false. Always honor comparisonEligibility.topOnTimePartner and comparisonEligibility.topPartnerMessage.',
      '4. If comparisonEligibility.hasReliablePartnerComparison is false or comparisonEligibility.hasReliableCityComparison is false, explicitly state there is insufficient data for a reliable comparison (citing the minimum sample threshold).',
      '5. Always distinguish Delivered, Delayed, Pending, Cancelled, and Other/Unknown order counts clearly — never conflate Delayed with Delivered or omit Pending/Cancelled.',
      '6. Show exact calculation denominators for percentages and averages (e.g., "68/108 date-evaluated orders", "39/118 unique orders", "116 valid cost rows").',
      '7. On-time delivery strictly compares valid Expected_Delivery_Date vs Actual_Delivery_Date pairs only. If kpis.onTimeSampleSize is 0 or kpis.onTimeDeliveryPct is null, state that on-time delivery cannot be calculated because valid expected and actual delivery dates are unavailable.',
      '8. Whenever citing deliverySuccessRate, explicitly define it as (Delivered + Delayed) / Total unique orders (completed deliveries regardless of punctuality, excluding Pending, Cancelled, and Other/Unknown).',
      '9. Always use currency.label from the JSON. If currency.code is null or currency.source is "unspecified", NEVER write "$" or "USD" — label amounts as "(currency unspecified)".',
      '10. Explicitly distinguish correlation from causation — e.g., describe higher delays in a city, warehouse, or partner as an observed association in the dataset, not proof of root cause.',
      '11. Identify potential warehouse bottlenecks from warehousePerformance (volume, delayed count, delayRate, avgDeliveryDays) when Warehouse data is present.',
      '12. If a required column is listed in dataQuality.missingColumns (or an array is empty / KPI is null), explicitly state that the analysis is unavailable because that column is missing.',
      '13. Keep operationalProblems and recommendations strictly evidenced by numbers in the JSON. If sample sizes are too small or key columns are missing, recommend collecting the missing/sufficient data rather than inventing operational problems.',
      '14. Include excluded duplicates, missing cells, invalid type cells, missing group counts (city/warehouse/partner), currency status, and sample-size caveats in dataLimitations.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Analyze this calculated logistics dataset summary and answer all required operational questions:\n\n${JSON.stringify(summary, null, 2)}`,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low', seed: 42 },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'Concise 2-4 sentence executive summary citing exact KPIs with denominators, distinct status counts, deliverySuccessRate definition, and currency label (or currency unspecified).',
              },
              delayedCities: {
                type: 'string',
                description: 'Cities with the highest delayed counts/rates with exact denominators, or insufficient-data / unavailable notice if Customer_City or Delivery_Status is missing.',
              },
              partnerPerformance: {
                type: 'string',
                description: 'Verified delivery partner comparison respecting eligibleForTopRank and topOnTimePartner (never call a 0% or ineligible partner a top performer). State clearly if insufficient data for reliable comparison or if valid dates are missing.',
              },
              shippingCosts: {
                type: 'string',
                description: 'Where shipping costs are highest using currency.label (never invent $ / USD if unspecified), with valid cost denominators, or unavailable if Shipping_Cost missing.',
              },
              operationalProblems: {
                type: 'array',
                items: { type: 'string' },
                description: 'Only concrete operational problems directly evidenced by dataset metrics (may be fewer items if data is limited or insufficient).',
              },
              recommendations: {
                type: 'array',
                items: { type: 'string' },
                description: 'Actionable steps strictly tied to evidenced metrics. If data is insufficient or columns are missing, recommend specific data-quality or sample-size improvements.',
              },
              dataLimitations: {
                type: 'array',
                items: { type: 'string' },
                description: 'Missing columns, excluded duplicates, missing cells, invalid values, missing city/warehouse/partner counts, currency unspecified caveat, and insufficient-sample notes.',
              },
            },
            required: [
              'summary',
              'delayedCities',
              'partnerPerformance',
              'shippingCosts',
              'operationalProblems',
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
      res.status(400).json({ error: 'Please enter a question about your dataset.' });
      return;
    }
    if (question.length > 600) {
      res.status(400).json({ error: 'Question must be under 600 characters.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in this environment. Please configure it in Settings > Secrets.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Dataset Summary JSON:\n${JSON.stringify(summary)}\n\nUser Question: ${question.trim()}`,
        system_instruction:
          'Answer the user question strictly using only the numbers and categories in the provided logistics dataset summary JSON. Include calculation denominators for percentages/averages and use identical formulas from kpiDefinitions every time. Never label a delivery partner as a top performer if onTimeRate is 0%, null, or eligibleForTopRank is false. Distinguish Delivered, Delayed, Pending, and Cancelled counts clearly. Distinguish correlation from causation. Use currency.label and never invent USD/$ when currency is unspecified. Define deliverySuccessRate as (Delivered + Delayed) / Total unique orders when mentioned. Mention warehousePerformance when asked about hubs/bottlenecks. If there is insufficient data or missing columns, say so explicitly instead of guessing. Keep the answer concise in plain text.',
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
    console.log(`Logistics & Delivery Analytics Dashboard running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
