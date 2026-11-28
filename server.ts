import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface AuditCardInput {
  cardId: string;
  sku: string;
  title: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  preset: string;
  views: number;
  addToCartRate: number;
  revenue: number;
}

interface AuditCatalogInput {
  id: string;
  sku: string;
  title: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  views: number;
  addToCartRate: number;
  revenue: number;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai/merchandising-audit', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
      });
    }

    const { storeName, hero, cards, dynamicRules, fullCatalog } = req.body as {
      storeName?: string;
      hero?: { headline: string; subtitle: string; ctaLabel: string };
      cards?: AuditCardInput[];
      dynamicRules?: {
        sourceMode?: string;
        categoryFilter?: string;
        sortBy?: string;
        hideOutOfStock?: boolean;
        limit?: number;
      };
      fullCatalog?: AuditCatalogInput[];
    };

    if (!Array.isArray(cards) || cards.length === 0) {
      return res.status(400).json({ error: 'Catalog cards payload is required.' });
    }

    try {
      const reserveSkus = Array.isArray(fullCatalog)
        ? fullCatalog.filter(
            (s) => !cards.some((c) => c.sku.toLowerCase() === s.sku.toLowerCase()),
          )
        : [];

      const prompt = [
        `You are a senior e-commerce conversion rate optimization (CRO) & visual merchandising strategist reviewing the storefront "${storeName || 'Store'}".`,
        `Current Hero Banner:`,
        `- Headline: "${hero?.headline ?? ''}"`,
        `- Subtitle: "${hero?.subtitle ?? ''}"`,
        `- CTA: "${hero?.ctaLabel ?? ''}"`,
        ``,
        `Grid Configuration: mode=${dynamicRules?.sourceMode ?? 'manual'}, category=${dynamicRules?.categoryFilter ?? 'all'}, sort=${dynamicRules?.sortBy ?? 'manual'}, hideOutOfStock=${Boolean(dynamicRules?.hideOutOfStock)}, limit=${dynamicRules?.limit ?? cards.length}`,
        ``,
        `Current Product Grid Cards (in display order):`,
        ...cards.map(
          (c, idx) =>
            `${idx + 1}. [${c.cardId}] ${c.title} (${c.sku}) | $${c.price}${
              c.compareAtPrice ? ` (was $${c.compareAtPrice})` : ''
            } | Stock: ${c.stock} | Preset: ${c.preset} | Views: ${c.views} | ATC Rate: ${c.addToCartRate}% | Revenue: $${c.revenue}`,
        ),
        ``,
        ...(reserveSkus.length > 0
          ? [
              `Reserve Catalog SKUs available to swap into weak or out-of-stock grid slots:`,
              ...reserveSkus.map(
                (s) =>
                  `- [${s.id}] ${s.title} (${s.sku}) | $${s.price} | Stock: ${s.stock} | ATC Rate: ${s.addToCartRate}% | Revenue: $${s.revenue}`,
              ),
              ``,
            ]
          : []),
        `Provide concise, actionable optimization recommendations:`,
        `1. A sharp executive summary (2 sentences max).`,
        `2. An improved high-converting Hero headline, subtitle, and CTA label.`,
        `3. Up to 3 specific card recommendations (cardId from the input, recommendedPreset in ["minimal","marketplace","quick-order","editorial"], whether to enableBadge, whether to moveToTop for high-opportunity/high-margin SKUs, optional replacementSkuId and replacementSkuTitle ONLY if swapping a weak/out-of-stock card with a stronger reserve SKU from Reserve Catalog SKUs, and a concise 1-sentence reason).`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Respond strictly as valid JSON matching the requested schema. Reference only real cardIds and replacementSkuIds provided in the prompt.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              heroSuggestion: {
                type: Type.OBJECT,
                properties: {
                  headline: { type: Type.STRING },
                  subtitle: { type: Type.STRING },
                  ctaLabel: { type: Type.STRING },
                },
                required: ['headline', 'subtitle', 'ctaLabel'],
              },
              cardRecommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    cardId: { type: Type.STRING },
                    skuTitle: { type: Type.STRING },
                    recommendedPreset: { type: Type.STRING },
                    enableBadge: { type: Type.BOOLEAN },
                    moveToTop: { type: Type.BOOLEAN },
                    replacementSkuId: { type: Type.STRING },
                    replacementSkuTitle: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: [
                    'cardId',
                    'skuTitle',
                    'recommendedPreset',
                    'enableBadge',
                    'moveToTop',
                    'reason',
                  ],
                },
              },
            },
            required: ['summary', 'heroSuggestion', 'cardRecommendations'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (err: unknown) {
      let message =
        err instanceof Error ? err.message : 'Failed to run AI Merchandising Audit.';
      try {
        const parsedErr = JSON.parse(message) as { error?: { message?: string } };
        if (parsedErr?.error?.message) {
          message = parsedErr.error.message;
        }
      } catch {
        // keep original error message string
      }
      return res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Store Engine 2.0 running at http://0.0.0.0:${PORT}`);
  });
}

createServer();
