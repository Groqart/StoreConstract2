import React, { useRef, useSyncExternalStore } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Code2,
  GitBranch,
  Plus,
  Sparkles,
  Table2,
  Terminal,
} from 'lucide-react';
import {
  AiProviderConfig,
  BottomDockTab,
  EditorComplexity,
  Locale,
  ProductSku,
  RsiMemory,
  StoreAutomationRule,
  StoreDocument,
  StorePlugin,
} from '../engine/types';
import type { RsiAutoOptimizeProposal } from '../engine/rsiPluginLoop';
import { eventLogger } from '../engine/eventLogger';
import { PluginIdeDrawer } from './PluginIdeDrawer';
import { OutputLogPanel } from './OutputLogPanel';
import { DataTablePanel } from './DataTablePanel';
import { EventLogicPanel } from './EventLogicPanel';
import { AiArchitectPanel } from './AiArchitectPanel';
import { OrdersPanel } from './OrdersPanel';
import { tr } from '../i18n/translations';

interface BottomDockPanelProps {
  open: boolean;
  activeTab: BottomDockTab;
  height: number;
  locale: Locale;
  complexity?: EditorComplexity;
  projectId: string;
  ordersRefreshKey?: number;
  // IDE props
  activePlugin: StorePlugin | null;
  availablePlugins: StorePlugin[];
  ideFullscreen: boolean;
  isSignedIn: boolean;
  onToggleOpen: () => void;
  onSelectTab: (tab: BottomDockTab) => void;
  onHeightChange: (nextHeight: number) => void;
  onToggleIdeFullscreen: () => void;
  onOpenPluginIde: (pluginId: string) => void;
  onCreateNewPlugin: () => void;
  onCloseIdePlugin: () => void;
  onSignInAndContinue: () => Promise<boolean>;
  onSavePlugin: (updated: StorePlugin) => void;
  onForkPlugin: (source: StorePlugin) => void;
  onPublishToNetwork: (
    plugin: StorePlugin,
  ) => Promise<{ ok: boolean; error?: string; violations?: string[] }>;
  // Data Table props
  catalog: ProductSku[];
  onUpdateSku: (skuId: string, patch: Partial<ProductSku>) => void;
  onAddSku: () => void;
  onDuplicateSku: (skuId: string) => void;
  onDeleteSku: (skuId: string) => void;
  onOpenCsvImport: () => void;
  // Event Logic props
  automationRules: StoreAutomationRule[];
  triggeredRuleIds: string[];
  onAddRule: (preset?: Omit<StoreAutomationRule, 'id'>) => void;
  onUpdateRule: (ruleId: string, patch: Partial<StoreAutomationRule>) => void;
  onDeleteRule: (ruleId: string) => void;
  // AI Architect props
  doc: StoreDocument;
  byokConfig: AiProviderConfig;
  rsiMemory: RsiMemory;
  userPlugins: StorePlugin[];
  onUpdateRsiMemory: (next: RsiMemory) => void;
  onInstallGeneratedPlugin: (plugin: StorePlugin, openIde?: boolean) => void;
  onApplyCroOptimization: (proposal: RsiAutoOptimizeProposal) => void;
  onSnapshotCroOptimization: (proposal: RsiAutoOptimizeProposal) => void;
  onOpenByokSettings: () => void;
  onOpenMcpModal: () => void;
  onQuickAiCopy?: () => Promise<void> | void;
  onQuickAiPalette?: () => Promise<void> | void;
  onQuickAiStyleBlock?: () => Promise<void> | void;
}

export const BottomDockPanel: React.FC<BottomDockPanelProps> = ({
  open,
  activeTab,
  height,
  locale,
  complexity = 'pro',
  projectId,
  ordersRefreshKey = 0,
  activePlugin,
  availablePlugins,
  ideFullscreen,
  isSignedIn,
  onToggleOpen,
  onSelectTab,
  onHeightChange,
  onToggleIdeFullscreen,
  onOpenPluginIde,
  onCreateNewPlugin,
  onCloseIdePlugin,
  onSignInAndContinue,
  onSavePlugin,
  onForkPlugin,
  onPublishToNetwork,
  catalog,
  onUpdateSku,
  onAddSku,
  onDuplicateSku,
  onDeleteSku,
  onOpenCsvImport,
  automationRules,
  triggeredRuleIds,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
  doc,
  byokConfig,
  rsiMemory,
  userPlugins,
  onUpdateRsiMemory,
  onInstallGeneratedPlugin,
  onApplyCroOptimization,
  onSnapshotCroOptimization,
  onOpenByokSettings,
  onOpenMcpModal,
  onQuickAiCopy,
  onQuickAiPalette,
  onQuickAiStyleBlock,
}) => {
  const entries = useSyncExternalStore(
    eventLogger.subscribe,
    eventLogger.getEntries,
    eventLogger.getEntries,
  );
  const errorCount = entries.filter((e) => e.level === 'error').length;
  const dragRef = useRef<{ startY: number; startHeight: number } | null>(null);

  const beginResize = (e: React.PointerEvent) => {
    e.preventDefault();
    dragRef.current = { startY: e.clientY, startHeight: height };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const delta = dragRef.current.startY - ev.clientY;
      const maxH = Math.max(260, Math.floor(window.innerHeight * 0.72));
      const clamped = Math.max(180, Math.min(maxH, dragRef.current.startHeight + delta));
      onHeightChange(clamped);
    };

    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const isLite = complexity === 'lite';

  const allTabs: {
    id: BottomDockTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
    badgeTone?: 'error' | 'info' | 'active';
    liteAllowed?: boolean;
  }[] = [
    {
      id: 'orders',
      label: tr(locale, 'dockTabOrders'),
      icon: <ClipboardList className="w-3.5 h-3.5 text-emerald-400" />,
      liteAllowed: true,
    },
    {
      id: 'data-table',
      label: tr(locale, 'dockTabDataTable'),
      icon: <Table2 className="w-3.5 h-3.5 text-sky-400" />,
      badge: catalog.length,
      badgeTone: 'info',
      liteAllowed: true,
    },
    {
      id: 'ide',
      label: tr(locale, 'dockTabIde'),
      icon: <Code2 className="w-3.5 h-3.5 text-blue-400" />,
      badge: activePlugin ? activePlugin.name : undefined,
      badgeTone: 'info',
    },
    {
      id: 'ai-architect',
      label: tr(locale, 'dockTabAiArchitect'),
      icon: <Sparkles className="w-3.5 h-3.5 text-violet-400" />,
      badge: rsiMemory.rules.length,
      badgeTone: 'active',
    },
    {
      id: 'output-log',
      label: tr(locale, 'dockTabOutputLog'),
      icon: <Terminal className="w-3.5 h-3.5 text-emerald-400" />,
      badge: errorCount > 0 ? `${errorCount} err` : entries.length > 0 ? entries.length : undefined,
      badgeTone: errorCount > 0 ? 'error' : 'info',
    },
    {
      id: 'event-logic',
      label: tr(locale, 'dockTabEventLogic'),
      icon: <GitBranch className="w-3.5 h-3.5 text-violet-400" />,
      badge:
        triggeredRuleIds.length > 0
          ? `${triggeredRuleIds.length} active`
          : automationRules.length,
      badgeTone: triggeredRuleIds.length > 0 ? 'active' : 'info',
    },
  ];

  const tabs = isLite ? allTabs.filter((t) => t.liteAllowed) : allTabs;

  return (
    <>
      <section
        aria-label="Bottom Dock Drawer"
        data-testid="bottom-dock-panel"
        style={open ? { height: `${height}px` } : undefined}
        className="shrink-0 bg-[#14171D] border-t border-white/[0.1] flex flex-col select-none z-20"
      >
        {/* Top Resizer Handle (when open) */}
        {open && (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize bottom dock"
            data-testid="bottom-dock-resizer"
            onPointerDown={beginResize}
            className="h-1.5 w-full cursor-ns-resize bg-[#181C24] hover:bg-blue-500/50 transition-colors flex items-center justify-center shrink-0"
          >
            <span className="w-10 h-0.5 rounded-full bg-white/20" />
          </div>
        )}

        {/* Dock Tab Bar */}
        <div className="h-8 px-2 bg-[#12151B] border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0">
          <div role="tablist" aria-label="Bottom dock tabs" className="flex items-center gap-1 min-w-0 overflow-x-auto">
            {tabs.map((tab) => {
              const active = open && activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`dock-tab-${tab.id}`}
                  onClick={() => {
                    if (!open) {
                      onSelectTab(tab.id);
                      onToggleOpen();
                    } else if (activeTab === tab.id) {
                      onToggleOpen();
                    } else {
                      onSelectTab(tab.id);
                    }
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#1D222C] text-white border border-white/12'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] border border-transparent'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`font-mono tabular-nums text-[10px] px-1 rounded max-w-[110px] truncate ${
                        tab.badgeTone === 'error'
                          ? 'bg-rose-500/20 text-rose-300'
                          : tab.badgeTone === 'active'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/[0.06] text-zinc-400'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isLite && (
              <span className="hidden md:inline text-[10px] font-mono text-zinc-500">
                Ctrl+~
              </span>
            )}
            <button
              type="button"
              data-testid="bottom-dock-toggle-btn"
              aria-label={open ? 'Collapse bottom dock' : 'Expand bottom dock'}
              onClick={onToggleOpen}
              className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10"
            >
              {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Dock Body */}
        {open && (
          <div className="flex-1 min-h-0 overflow-hidden select-text">
            {activeTab === 'orders' && (
              <OrdersPanel
                projectId={projectId}
                locale={locale}
                refreshKey={ordersRefreshKey}
              />
            )}
            {activeTab === 'ide' && !isLite && (
              activePlugin && !ideFullscreen ? (
                <PluginIdeDrawer
                  plugin={activePlugin}
                  locale={locale}
                  mode="docked"
                  isSignedIn={isSignedIn}
                  onToggleFullscreen={onToggleIdeFullscreen}
                  onSignInAndContinue={onSignInAndContinue}
                  onSavePlugin={onSavePlugin}
                  onForkPlugin={onForkPlugin}
                  onPublishToNetwork={onPublishToNetwork}
                  onClose={onCloseIdePlugin}
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-4 text-center space-y-3 bg-[#0E1014]">
                  <Code2 className="w-6 h-6 text-blue-400" />
                  <p className="text-xs text-zinc-400 max-w-md">
                    {tr(locale, 'noPluginOpenHint')}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={onCreateNewPlugin}
                      className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{tr(locale, 'newPluginBtn')}</span>
                    </button>
                    {availablePlugins.slice(0, 4).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onOpenPluginIde(p.id)}
                        className="px-2.5 py-1.5 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-zinc-200"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}

            {activeTab === 'output-log' && <OutputLogPanel locale={locale} />}

            {activeTab === 'data-table' && (
              <DataTablePanel
                catalog={catalog}
                locale={locale}
                onUpdateSku={onUpdateSku}
                onAddSku={onAddSku}
                onDuplicateSku={onDuplicateSku}
                onDeleteSku={onDeleteSku}
                onOpenCsvImport={onOpenCsvImport}
              />
            )}

            {activeTab === 'event-logic' && (
              <EventLogicPanel
                rules={automationRules}
                triggeredRuleIds={triggeredRuleIds}
                locale={locale}
                onAddRule={onAddRule}
                onUpdateRule={onUpdateRule}
                onDeleteRule={onDeleteRule}
              />
            )}

            {activeTab === 'ai-architect' && (
              <AiArchitectPanel
                doc={doc}
                catalog={catalog}
                locale={locale}
                byokConfig={byokConfig}
                rsiMemory={rsiMemory}
                userPlugins={userPlugins}
                activePlugin={activePlugin}
                runtimeLogs={entries}
                onUpdateRsiMemory={onUpdateRsiMemory}
                onInstallGeneratedPlugin={onInstallGeneratedPlugin}
                onApplyCroOptimization={onApplyCroOptimization}
                onSnapshotCroOptimization={onSnapshotCroOptimization}
                onOpenByokSettings={onOpenByokSettings}
                onOpenMcpModal={onOpenMcpModal}
                onQuickAiCopy={onQuickAiCopy}
                onQuickAiPalette={onQuickAiPalette}
                onQuickAiStyleBlock={onQuickAiStyleBlock}
              />
            )}
          </div>
        )}
      </section>

      {/* Fullscreen IDE Overlay when toggled */}
      {ideFullscreen && activePlugin && (
        <PluginIdeDrawer
          plugin={activePlugin}
          locale={locale}
          mode="fullscreen"
          isSignedIn={isSignedIn}
          onToggleFullscreen={onToggleIdeFullscreen}
          onSignInAndContinue={onSignInAndContinue}
          onSavePlugin={onSavePlugin}
          onForkPlugin={onForkPlugin}
          onPublishToNetwork={onPublishToNetwork}
          onClose={onToggleIdeFullscreen}
        />
      )}
    </>
  );
};
