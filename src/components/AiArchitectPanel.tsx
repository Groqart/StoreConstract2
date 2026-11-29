import React, { useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Columns2,
  KeyRound,
  Loader2,
  PlugZap,
  Sparkles,
  Trash2,
  TrendingUp,
  Wand2,
  Wrench,
} from 'lucide-react';
import {
  AiProviderConfig,
  Locale,
  ProductSku,
  RsiMemory,
  StoreDocument,
  StorePlugin,
} from '../engine/types';
import {
  RsiAutoOptimizeProposal,
  RsiStepLog,
  runRsiAutoOptimizeLoop,
  runRsiLogImprovement,
  runRsiPluginGeneration,
} from '../engine/rsiPluginLoop';
import { eventLogger, LogEntry } from '../engine/eventLogger';
import { tr } from '../i18n/translations';

interface AiArchitectPanelProps {
  doc: StoreDocument;
  catalog: ProductSku[];
  locale: Locale;
  byokConfig: AiProviderConfig;
  rsiMemory: RsiMemory;
  userPlugins: StorePlugin[];
  activePlugin: StorePlugin | null;
  runtimeLogs: LogEntry[];
  onUpdateRsiMemory: (next: RsiMemory) => void;
  onInstallGeneratedPlugin: (plugin: StorePlugin, openIde?: boolean) => void;
  onApplyCroOptimization: (proposal: RsiAutoOptimizeProposal) => void;
  onSnapshotCroOptimization: (proposal: RsiAutoOptimizeProposal) => void;
  onOpenByokSettings: () => void;
  onOpenMcpModal: () => void;
}

const PROMPT_PRESETS_RU = [
  'Создай виджет калькулятора рассрочки «Долями на 4 платежа» для карточки товара с выбором цвета акцента',
  'Сделай липкий промо-баннер Black Friday с живым таймером обратного отсчета и кнопкой быстрого перехода',
  'Создай блок социального доказательства «Недавно купили» с бейджем наличия и кнопкой добавления в корзину',
];

const PROMPT_PRESETS_EN = [
  'Create a 4-installment "Split Pay" calculator plugin for product cards with configurable badge color',
  'Build a Black Friday urgency countdown banner section bound to theme tokens with CTA action',
  'Create a live social-proof "Trending Now" capsule widget with direct Add-to-Bag button',
];

export const AiArchitectPanel: React.FC<AiArchitectPanelProps> = ({
  doc,
  catalog,
  locale,
  byokConfig,
  rsiMemory,
  userPlugins,
  activePlugin,
  runtimeLogs,
  onUpdateRsiMemory,
  onInstallGeneratedPlugin,
  onApplyCroOptimization,
  onSnapshotCroOptimization,
  onOpenByokSettings,
  onOpenMcpModal,
}) => {
  const [prompt, setPrompt] = useState('');
  const [selectedPluginId, setSelectedPluginId] = useState<string>(
    activePlugin?.id || userPlugins[0]?.id || '',
  );
  const [generating, setGenerating] = useState(false);
  const [steps, setSteps] = useState<RsiStepLog[]>([]);
  const [genError, setGenError] = useState<string | null>(null);
  const [lastBuiltPlugin, setLastBuiltPlugin] = useState<StorePlugin | null>(null);

  const [optimizingCro, setOptimizingCro] = useState(false);
  const [croProposal, setCroProposal] = useState<RsiAutoOptimizeProposal | null>(null);
  const [croError, setCroError] = useState<string | null>(null);

  const presets = locale === 'ru' ? PROMPT_PRESETS_RU : PROMPT_PRESETS_EN;
  const targetPluginForLogs =
    userPlugins.find((p) => p.id === selectedPluginId) ?? activePlugin ?? userPlugins[0] ?? null;

  const handleGenerate = async () => {
    const clean = prompt.trim();
    if (!clean || generating) return;
    setGenerating(true);
    setGenError(null);
    setSteps([]);
    setLastBuiltPlugin(null);

    eventLogger.info('AIArchitect', `Started RSI plugin loop: "${clean.slice(0, 80)}"`);

    const result = await runRsiPluginGeneration({
      userPrompt: clean,
      catalog,
      themeTokens: doc.themeTokens,
      rsiMemory,
      byokConfig,
      onStep: (step) => setSteps((prev) => [...prev, step]),
    });

    onUpdateRsiMemory(result.updatedMemory);

    if (result.ok && result.plugin) {
      setLastBuiltPlugin(result.plugin);
      setSelectedPluginId(result.plugin.id);
      onInstallGeneratedPlugin(result.plugin, false);
      eventLogger.info(
        'AIArchitect',
        `RSI passed in ${result.iterationsUsed} pass(es) (healed=${result.healedCount}): ${result.plugin.name}`,
      );
    } else {
      setGenError(result.error || 'RSI loop failed to produce a valid plugin.');
      eventLogger.error('AIArchitect', result.error || 'RSI generation failed');
    }

    setGenerating(false);
  };

  const handleImproveFromLogs = async () => {
    if (!targetPluginForLogs || generating) return;
    setGenerating(true);
    setGenError(null);
    setSteps([]);

    eventLogger.info(
      'AIArchitect',
      `Running RSI Log-Improvement on "${targetPluginForLogs.name}" with ${runtimeLogs.length} log entries`,
    );

    const result = await runRsiLogImprovement({
      plugin: targetPluginForLogs,
      runtimeLogs,
      catalog,
      themeTokens: doc.themeTokens,
      rsiMemory,
      byokConfig,
      userNote: prompt.trim() || undefined,
      onStep: (step) => setSteps((prev) => [...prev, step]),
    });

    onUpdateRsiMemory(result.updatedMemory);
    if (result.ok && result.plugin) {
      setLastBuiltPlugin(result.plugin);
      onInstallGeneratedPlugin(result.plugin, true);
      eventLogger.info(
        'AIArchitect',
        `Improved "${result.plugin.name}" v${result.plugin.version} from runtime logs`,
      );
    } else {
      setGenError(result.error || 'Failed to patch plugin from logs.');
    }
    setGenerating(false);
  };

  const handleRunAutoOptimize = async () => {
    if (optimizingCro) return;
    setOptimizingCro(true);
    setCroError(null);
    setCroProposal(null);
    try {
      const proposal = await runRsiAutoOptimizeLoop({
        doc,
        catalog,
        rsiMemory,
        byokConfig,
      });
      setCroProposal(proposal);
      eventLogger.info(
        'AIArchitect',
        `RSI CRO Auto-Optimize projected +${proposal.atcDeltaPct}% ATC (+$${proposal.estimatedMonthlyLiftUsd}/mo)`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'CRO optimization failed.';
      setCroError(msg);
      eventLogger.error('AIArchitect', msg);
    } finally {
      setOptimizingCro(false);
    }
  };

  const handleDeleteRule = (ruleId: string) => {
    onUpdateRsiMemory({
      ...rsiMemory,
      rules: rsiMemory.rules.filter((r) => r.id !== ruleId),
    });
  };

  return (
    <div
      data-testid="ai-architect-panel"
      className="h-full bg-[#0E1014] flex flex-col lg:flex-row overflow-hidden text-xs"
    >
      {/* Column 1: Prompt + RSI Self-Healing Loop */}
      <div className="flex-1 min-w-0 p-3 border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col gap-2.5 overflow-y-auto">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
            <span className="font-semibold text-white">
              {tr(locale, 'dockTabAiArchitect')} · RSI Loop
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="architect-byok-btn"
              onClick={onOpenByokSettings}
              className="px-2 py-1 rounded bg-[#161920] border border-white/10 hover:border-emerald-500/40 text-[11px] text-zinc-200 flex items-center gap-1"
            >
              <KeyRound className="w-3 h-3 text-emerald-400" />
              <span className="font-mono">
                {byokConfig.provider}:{byokConfig.model.slice(0, 18)}
              </span>
              <span
                className={`px-1 rounded text-[9px] ${
                  byokConfig.apiKey
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {byokConfig.apiKey ? 'BYOK' : 'Server'}
              </span>
            </button>
            <button
              type="button"
              data-testid="architect-mcp-btn"
              onClick={onOpenMcpModal}
              className="px-2 py-1 rounded bg-[#161920] border border-white/10 hover:border-sky-500/40 text-[11px] text-sky-300 flex items-center gap-1"
            >
              <PlugZap className="w-3 h-3" />
              <span>MCP</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPrompt(preset)}
              className="px-2 py-1 rounded bg-[#161920] hover:bg-white/[0.06] border border-white/[0.07] text-[10px] text-zinc-300 truncate max-w-[260px]"
              title={preset}
            >
              {preset}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <textarea
            data-testid="ai-architect-prompt-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={2}
            placeholder={tr(locale, 'aiArchitectPromptPlaceholder')}
            className="flex-1 bg-[#14171D] border border-white/12 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
          />
          <div className="flex flex-col gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="ai-architect-generate-btn"
              disabled={generating || !prompt.trim()}
              onClick={handleGenerate}
              className="px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              {generating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>{tr(locale, 'generatePluginBtn')}</span>
            </button>
            <button
              type="button"
              data-testid="ai-architect-improve-logs-btn"
              disabled={generating || !targetPluginForLogs}
              onClick={handleImproveFromLogs}
              title={
                targetPluginForLogs
                  ? `Improve "${targetPluginForLogs.name}" from Output Log`
                  : 'Create or select a plugin first'
              }
              className="px-3 py-1.5 rounded-lg bg-[#181C24] hover:bg-white/10 border border-white/10 disabled:opacity-40 text-zinc-200 text-[11px] flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Wrench className="w-3 h-3 text-amber-400" />
              <span>{tr(locale, 'improveFromLogsBtn')}</span>
            </button>
          </div>
        </div>

        {/* Target plugin picker for Improve from Logs */}
        {userPlugins.length > 0 && (
          <div className="flex items-center gap-2 text-[11px] text-zinc-400">
            <span>{locale === 'ru' ? 'Плагин для патча:' : 'Target plugin for log patch:'}</span>
            <select
              value={targetPluginForLogs?.id ?? ''}
              onChange={(e) => setSelectedPluginId(e.target.value)}
              className="bg-[#14171D] border border-white/10 rounded px-2 py-0.5 text-[11px] text-zinc-200"
            >
              {userPlugins.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (v{p.version})
                </option>
              ))}
            </select>
            <span className="font-mono text-[10px] text-zinc-500">
              {runtimeLogs.length} logs buffered
            </span>
          </div>
        )}

        {/* RSI Iteration Timeline */}
        {(steps.length > 0 || genError || lastBuiltPlugin) && (
          <div
            data-testid="rsi-steps-log"
            className="p-2.5 rounded-lg bg-[#12151B] border border-white/[0.08] space-y-1.5"
          >
            {steps.map((s, idx) => (
              <div key={idx} className="flex items-start gap-2 text-[11px]">
                {s.phase === 'passed' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                ) : s.phase === 'failed' || s.errors?.length ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <Loader2
                    className={`w-3.5 h-3.5 text-violet-400 shrink-0 mt-0.5 ${
                      generating && idx === steps.length - 1 ? 'animate-spin' : ''
                    }`}
                  />
                )}
                <div className="min-w-0">
                  <span className="font-mono text-[10px] text-zinc-500 mr-1.5">
                    [Pass #{s.iteration} · {s.phase}]
                  </span>
                  <span className="text-zinc-200">{s.message}</span>
                  {s.errors && s.errors.length > 0 && (
                    <div className="text-[10px] font-mono text-rose-300 mt-0.5">
                      {s.errors.join(' | ')}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {genError && <div className="text-[11px] text-rose-300">{genError}</div>}
          </div>
        )}
      </div>

      {/* Column 2: RSI CRO Auto-Optimize Storefront */}
      <div className="w-full lg:w-[320px] shrink-0 p-3 border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col gap-2 overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>{tr(locale, 'rsiAutoOptimizeBtn')}</span>
          </div>
          <button
            type="button"
            data-testid="rsi-auto-optimize-btn"
            disabled={optimizingCro}
            onClick={handleRunAutoOptimize}
            className="px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-500/40 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 disabled:opacity-50"
          >
            {optimizingCro ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            <span>{locale === 'ru' ? 'Запустить' : 'Run Loop'}</span>
          </button>
        </div>

        <p className="text-[11px] text-zinc-400 leading-relaxed">
          {locale === 'ru'
            ? 'Анализирует Est. ATC% и резервные SKU, проверяет прирост метрик и предлагает 1-клик оптимизацию или A/B-снэпшот.'
            : 'Evaluates Est. ATC% & reserve SKUs, verifies projected lift, and offers 1-click Apply or A/B Snapshot.'}
        </p>

        {croError && (
          <div className="p-2 rounded bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200">
            {croError}
          </div>
        )}

        {croProposal && (
          <div
            data-testid="rsi-cro-proposal"
            className="p-2.5 rounded-lg bg-[#14171D] border border-emerald-500/30 space-y-2"
          >
            <div className="grid grid-cols-2 gap-1.5 font-mono">
              <div className="p-1.5 rounded bg-[#0D0F13]">
                <div className="text-[9px] text-zinc-500">Est. ATC%</div>
                <div className="text-xs font-bold text-emerald-300">
                  {croProposal.baselineAtc}% → {croProposal.projectedAtc}% (
                  {croProposal.atcDeltaPct >= 0 ? `+${croProposal.atcDeltaPct}%` : `${croProposal.atcDeltaPct}%`}
                  )
                </div>
              </div>
              <div className="p-1.5 rounded bg-[#0D0F13]">
                <div className="text-[9px] text-zinc-500">Monthly Lift</div>
                <div className="text-xs font-bold text-emerald-300">
                  {croProposal.estimatedMonthlyLiftUsd >= 0
                    ? `+$${croProposal.estimatedMonthlyLiftUsd.toLocaleString()}`
                    : `-$${Math.abs(croProposal.estimatedMonthlyLiftUsd).toLocaleString()}`}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-zinc-200 leading-relaxed">
              {croProposal.hypothesis}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="rsi-cro-apply-btn"
                onClick={() => onApplyCroOptimization(croProposal)}
                className="flex-1 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-[11px]"
              >
                {locale === 'ru' ? 'Применить' : 'Apply'}
              </button>
              <button
                type="button"
                data-testid="rsi-cro-snapshot-btn"
                onClick={() => onSnapshotCroOptimization(croProposal)}
                className="flex-1 py-1 rounded bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-blue-200 font-medium text-[11px] flex items-center justify-center gap-1"
              >
                <Columns2 className="w-3 h-3" />
                <span>A/B Snapshot</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Column 3: RSI Skill Memory */}
      <div className="w-full lg:w-[300px] shrink-0 p-3 flex flex-col gap-2 overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Brain className="w-3.5 h-3.5 text-sky-400" />
            <span>{tr(locale, 'rsiMemoryTitle')}</span>
          </div>
          <span className="font-mono text-[10px] text-zinc-400">
            ok:{rsiMemory.successCount} · healed:{rsiMemory.healedCount}
          </span>
        </div>

        <div className="space-y-1.5" data-testid="rsi-memory-rules-list">
          {rsiMemory.rules.map((rule) => (
            <div
              key={rule.id}
              className="p-2 rounded bg-[#14171D] border border-white/[0.07] flex items-start justify-between gap-2"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1 py-0.2 rounded text-[9px] font-mono uppercase ${
                      rule.kind === 'anti-pattern'
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {rule.kind}
                  </span>
                  <span className="text-[9px] font-mono text-zinc-500">hits:{rule.hits}</span>
                </div>
                <p className="text-[11px] text-zinc-300 leading-snug">{rule.content}</p>
              </div>
              <button
                type="button"
                aria-label="Remove RSI rule"
                onClick={() => handleDeleteRule(rule.id)}
                className="p-1 rounded text-zinc-500 hover:text-rose-300 shrink-0"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
