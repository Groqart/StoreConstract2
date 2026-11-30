import React, { useState } from 'react';
import {
  ArrowRight,
  KeyRound,
  LayoutTemplate,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  AiProviderConfig,
  Locale,
  NichePresetId,
  ProductSku,
  StoreDocument,
} from '../engine/types';
import {
  buildDocumentFromAiJson,
  buildPromptBasedStore,
  GeneratedStoreAiPayload,
  NICHE_STARTER_KITS,
} from '../engine/presets';
import { callUnifiedAi, extractJsonFromText } from '../engine/aiProviderClient';

interface NewStoreWizardModalProps {
  open: boolean;
  locale: Locale;
  byokConfig: AiProviderConfig;
  hasByokKey: boolean;
  onSelectNiche: (nicheId: NichePresetId) => void;
  onApplyGeneratedStore: (doc: StoreDocument, catalog: ProductSku[], label: string) => void;
  onOpenByokSettings: () => void;
  onClose: () => void;
}

const EXAMPLE_PHRASES_RU = [
  'Магазин авторской керамики в скандинавском стиле',
  'Студийные наушники и минималистичные гаджеты для рабочего стола',
  'Органическая косметика и сыворотки с гиалуроновой кислотой',
];

const EXAMPLE_PHRASES_EN = [
  'Scandinavian handmade ceramic vessels & warm linen table lamps',
  'Precision studio audio gear & anodized desktop hardware',
  'Clean botanical skincare serums and barrier creams',
];

export const NewStoreWizardModal: React.FC<NewStoreWizardModalProps> = ({
  open,
  locale,
  byokConfig,
  hasByokKey,
  onSelectNiche,
  onApplyGeneratedStore,
  onOpenByokSettings,
  onClose,
}) => {
  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  if (!open) return null;

  const isRu = locale === 'ru';
  const examples = isRu ? EXAMPLE_PHRASES_RU : EXAMPLE_PHRASES_EN;

  const handleGenerateFromPhrase = async () => {
    const clean = prompt.trim();
    if (!clean || generating) return;
    setGenerating(true);
    setAiError(null);

    try {
      const response = await callUnifiedAi(
        {
          systemPrompt:
            'You are an ecommerce brand & storefront architect. Return strictly valid JSON with keys: storeName, brandName, headline, subtitle, ctaLabel, themePresetId ("swiss-minimal"|"dark-tech"|"soft-luxury"|"high-contrast-brutalism"), nicheImageCategory ("Sneakers"|"Interior"|"Tech"|"Cosmetics"|"Minimalist"), and products (array of 6 objects with title, category, price number, optional compareAtPrice number, optional badge string, sizes string array).',
          maxTokens: 2000,
          messages: [
            {
              role: 'user',
              content: `Language: ${isRu ? 'Russian' : 'English'}. Create a complete storefront for: "${clean}"`,
            },
          ],
        },
        byokConfig,
        { allowServerFallback: true },
      );

      const parsed = (response.json ?? extractJsonFromText(response.text)) as
        | GeneratedStoreAiPayload
        | undefined;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('AI returned an invalid storefront payload.');
      }
      const built = buildDocumentFromAiJson(parsed, locale);
      onApplyGeneratedStore(built.doc, built.catalog, built.doc.header.brandName);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI service unavailable';
      setAiError(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleApplySmartLocal = () => {
    const clean = prompt.trim() || (isRu ? 'Авторский минималистичный магазин' : 'Curated Minimalist Studio');
    const built = buildPromptBasedStore(clean, locale);
    onApplyGeneratedStore(built.doc, built.catalog, built.doc.header.brandName);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isRu ? 'Быстрый запуск витрины' : 'New Storefront Quick-Start'}
      data-testid="new-store-wizard-modal"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#14171D] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 bg-[#11141A]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white tracking-tight truncate">
                {isRu ? 'Запустите витрину за 10 секунд' : 'Launch Your Storefront in 10 Seconds'}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {isRu
                  ? 'Выберите готовый нишевый шаблон без API-ключа или опишите магазин одной фразой'
                  : 'Pick a ready-made niche starter kit (zero API key needed) or describe your store in one phrase'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={isRu ? 'Закрыть мастер старта' : 'Close starter wizard'}
            data-testid="wizard-close-btn"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Option B: 1-Phrase AI Generator */}
          <div className="p-4 rounded-xl bg-[#0D0F13] border border-blue-500/25 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-blue-400" />
                <span className="text-xs font-semibold text-white">
                  {isRu ? 'Вариант Б — AI-генерация витрины по 1 фразе' : 'Option B — 1-Phrase Storefront Generator'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                {hasByokKey
                  ? `BYOK: ${byokConfig.provider}`
                  : isRu
                    ? 'Работает с ключом или локально'
                    : 'Works with AI key or local engine'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                data-testid="wizard-ai-prompt-input"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && prompt.trim()) {
                    void handleGenerateFromPhrase();
                  }
                }}
                placeholder={
                  isRu
                    ? 'Опишите ваш магазин (например: магазин авторской керамики в скандинавском стиле)'
                    : 'Describe your store (e.g. Scandinavian handmade ceramic vessels & warm lamps)'
                }
                className="flex-1 bg-[#161920] border border-white/12 rounded-lg px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                data-testid="wizard-ai-generate-btn"
                disabled={generating || !prompt.trim()}
                onClick={() => void handleGenerateFromPhrase()}
                className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                {generating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{isRu ? 'Создать с AI' : 'Generate Store'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {examples.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPrompt(ex)}
                  className="px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] text-zinc-300 text-left truncate max-w-full"
                >
                  {ex}
                </button>
              ))}
            </div>

            {aiError && (
              <div
                data-testid="wizard-ai-fallback-banner"
                className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div className="text-amber-100">
                  <span className="font-semibold">
                    {isRu ? 'AI-сервис без ключа или недоступен: ' : 'AI key missing or offline: '}
                  </span>
                  <span className="text-amber-200/80">{aiError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenByokSettings}
                    className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-zinc-100 text-[11px] font-medium flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3 text-emerald-400" />
                    <span>{isRu ? 'Ввести ключ' : 'Enter API Key'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="wizard-smart-local-btn"
                    onClick={handleApplySmartLocal}
                    className="px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-semibold whitespace-nowrap"
                  >
                    {isRu ? 'Собрать умным генератором' : 'Build with Smart Local Engine'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Option A: 4 Niche Starter Kits */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LayoutTemplate className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold text-white">
                  {isRu ? 'Вариант А — Готовые нишевые пресеты (без ключа)' : 'Option A — Niche Starter Kits (No API Key Needed)'}
                </span>
              </div>
              <span className="text-[11px] text-zinc-400">
                {isRu ? '1 клик → готовая витрина' : '1 click → instant storefront'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {NICHE_STARTER_KITS.map((kit) => (
                <button
                  key={kit.id}
                  type="button"
                  data-testid={`wizard-niche-${kit.id}`}
                  onClick={() => onSelectNiche(kit.id)}
                  className="group rounded-xl border border-white/[0.1] hover:border-blue-500/60 bg-[#0D0F13] hover:bg-[#161B24] overflow-hidden text-left transition-all flex flex-col"
                >
                  <div className="relative aspect-[16/10] w-full bg-zinc-900 overflow-hidden">
                    <img
                      src={kit.previewImageUrl}
                      alt={isRu ? kit.titleRu : kit.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span
                      style={{ backgroundColor: kit.accentHex }}
                      className="absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-mono font-bold text-white shadow"
                    >
                      {kit.brandName}
                    </span>
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-white group-hover:text-blue-300 transition-colors">
                        {isRu ? kit.titleRu : kit.title}
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-snug">
                        {isRu ? kit.subtitleRu : kit.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.06] text-[11px] font-medium text-blue-400">
                      <span>{isRu ? 'Выбрать шаблон' : 'Use Template'}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#11141A] border-t border-white/[0.08] flex items-center justify-between text-xs">
          <span className="text-zinc-500">
            {isRu
              ? 'На старте включён чистый режим Lite. В любой момент можно переключиться в Pro.'
              : 'Starts in clean Lite mode. Switch to Pro IDE anytime in the top bar.'}
          </span>
          <button
            type="button"
            data-testid="wizard-skip-btn"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 font-medium"
          >
            {isRu ? 'Открыть текущий холст' : 'Continue to Editor'}
          </button>
        </div>
      </div>
    </div>
  );
};
