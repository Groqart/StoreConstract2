import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AiAuditRecommendation,
  AiMerchandisingAuditResult,
  AiProviderConfig,
  BottomDockTab,
  Breakpoint,
  CampaignSnapshot,
  CanvasMode,
  CartItem,
  ColorSwatch,
  CopiedCardStyle,
  CustomMediaAsset,
  EditorComplexity,
  InteractionState,
  Locale,
  NichePresetId,
  PageTemplateId,
  ProductSku,
  RsiMemory,
  SmartCardPreset,
  SplitViewMode,
  StoreAutomationRule,
  StoreDocument,
  StorePlugin,
  ThemePresetId,
  ThemeTokens,
  TokenHighlightType,
  WebhookConfig,
  WorkspaceLayoutPreset,
  WorkspaceState,
} from './engine/types';
import {
  createDefaultCampaignSnapshots,
  createInitialStoreDocument,
  PRODUCT_CATALOG,
} from './engine/initialData';
import {
  COMMUNITY_SEED_PLUGINS,
  SYSTEM_FAQ_ACCORDION_PLUGIN,
  SYSTEM_FLASH_BANNER_PLUGIN,
  SYSTEM_INTERACTIVE_MAP_PLUGIN,
  SYSTEM_LEAD_FORM_PLUGIN,
  SYSTEM_LOOKBOOK_BANNER_PLUGIN,
  SYSTEM_PLUGINS,
  SYSTEM_PRICING_TABLE_PLUGIN,
  SYSTEM_STEPS_TIMELINE_PLUGIN,
  SYSTEM_TESTIMONIALS_GRID_PLUGIN,
  SYSTEM_TEXT_MEDIA_SPLIT_PLUGIN,
  createBlankPluginTemplate,
} from './engine/systemPlugins';
import {
  applyAiCopyUpgradeFallback,
  applyAiPaletteHarmonizeFallback,
  applyThemePresetToDocument,
  createNicheStarterWorkspace,
  generateStyleMatchedFallbackPlugin,
  getThemePresetById,
} from './engine/presets';
import {
  bindPluginToCardNode,
  extractDefaultPropsFromSchema,
  forkPlugin,
  insertCustomPluginSection,
} from './engine/pluginEngine';
import {
  createDefaultFreeformSection,
  createFreeformElement,
} from './engine/freeformEngine';
import {
  addCardFromSku,
  applyAiRecommendationsToDoc,
  applyCardStyleSnapshot,
  applySmartCardPreset,
  AutomationTriggeredLog,
  buildOrderWebhookPayload,
  calculateCartSummary,
  createCustomPage,
  createHistory,
  deleteCardNode,
  deleteCustomPage,
  duplicateCardNode,
  evaluateAutomationRules,
  extractCardStyleSnapshot,
  getPageOrderForPage,
  insertSectionAt,
  migrateStoreDocument,
  moveCardNode,
  movePageSection,
  pushHistory,
  redoHistory,
  reorderCardToIndex,
  reorderPageSection,
  setPageOrderForPage,
  toggleNodeLock,
  toggleNodeVisibility,
  undoHistory,
} from './engine/storeEngine';
import { eventLogger } from './engine/eventLogger';
import {
  callUnifiedAi,
  extractJsonFromText,
  loadByokConfig,
} from './engine/aiProviderClient';
import {
  createDefaultRsiMemory,
  normalizeRsiMemory,
  RsiAutoHealCircuitBreaker,
  RsiAutoOptimizeProposal,
  runClosedLoopAutoHeal,
} from './engine/rsiPluginLoop';
import { useAuth } from './contexts/AuthContext';
import { TopBar } from './components/TopBar';
import { HierarchyPanel } from './components/HierarchyPanel';
import { AssetsPanel } from './components/AssetsPanel';
import { StorefrontViewport } from './components/StorefrontViewport';
import { InspectorPanel } from './components/InspectorPanel';
import { PublishModal } from './components/PublishModal';
import { AiAuditModal } from './components/AiAuditModal';
import { CsvImportModal } from './components/CsvImportModal';
import { BottomDockPanel } from './components/BottomDockPanel';
import { ContentDrawerModal } from './components/ContentDrawerModal';
import { AiProviderSettingsModal } from './components/AiProviderSettingsModal';
import { McpConnectModal } from './components/McpConnectModal';
import { NewStoreWizardModal } from './components/NewStoreWizardModal';
import { OnboardingTour } from './components/OnboardingTour';
import { TransferProjectModal } from './components/TransferProjectModal';
import { X } from 'lucide-react';
import { tr } from './i18n/translations';

const WORKSPACE_STORAGE_KEY = 'store-engine-workspace-v4';
const LEGACY_STORAGE_KEY = 'store-engine-doc-v3';

function hasSavedWorkspaceInStorage(): boolean {
  try {
    return Boolean(
      localStorage.getItem(WORKSPACE_STORAGE_KEY) ||
        localStorage.getItem(LEGACY_STORAGE_KEY),
    );
  } catch {
    return false;
  }
}

function hasAutostartParam(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  } catch {
    return false;
  }
}

function loadInitialWorkspace(): WorkspaceState {
  const defaultSnapshots = createDefaultCampaignSnapshots().map((s) => ({
    ...s,
    doc: migrateStoreDocument(s.doc),
  }));

  try {
    const rawV4 = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (rawV4) {
      const parsed = JSON.parse(rawV4) as Partial<WorkspaceState>;
      if (parsed && parsed.doc) {
        const migratedDoc = migrateStoreDocument(parsed.doc);
        const migratedSnaps =
          Array.isArray(parsed.snapshots) && parsed.snapshots.length > 0
            ? parsed.snapshots.map((s) => ({
                ...s,
                doc: migrateStoreDocument(s.doc),
              }))
            : defaultSnapshots;
        return {
          version: 4,
          doc: migratedDoc,
          catalog:
            Array.isArray(parsed.catalog) && parsed.catalog.length > 0
              ? parsed.catalog
              : PRODUCT_CATALOG,
          customMedia: Array.isArray(parsed.customMedia) ? parsed.customMedia : [],
          snapshots: migratedSnaps,
          activeSnapshotId: parsed.activeSnapshotId || migratedSnaps[0]?.id || 'snap-default',
          activePage: parsed.activePage || 'home',
          locale: parsed.locale === 'ru' ? 'ru' : 'en',
          userPlugins: Array.isArray(parsed.userPlugins) ? parsed.userPlugins : [],
          workspaceLayout:
            parsed.workspaceLayout === 'plugin-dev' || parsed.workspaceLayout === 'clean-canvas'
              ? parsed.workspaceLayout
              : 'default',
          leftSidebarCollapsed: Boolean(parsed.leftSidebarCollapsed),
          rightSidebarCollapsed: Boolean(parsed.rightSidebarCollapsed),
          bottomDockOpen: Boolean(parsed.bottomDockOpen),
          bottomDockTab:
            parsed.bottomDockTab === 'ide' ||
            parsed.bottomDockTab === 'ai-architect' ||
            parsed.bottomDockTab === 'output-log' ||
            parsed.bottomDockTab === 'data-table' ||
            parsed.bottomDockTab === 'event-logic' ||
            parsed.bottomDockTab === 'orders'
              ? parsed.bottomDockTab
              : 'output-log',
          bottomDockHeight:
            typeof parsed.bottomDockHeight === 'number' &&
            parsed.bottomDockHeight >= 180 &&
            parsed.bottomDockHeight <= 680
              ? parsed.bottomDockHeight
              : 300,
          rsiMemory:
            parsed.rsiMemory && Array.isArray(parsed.rsiMemory.rules)
              ? normalizeRsiMemory(parsed.rsiMemory)
              : createDefaultRsiMemory(),
          projectId:
            typeof parsed.projectId === 'string' && parsed.projectId.trim()
              ? parsed.projectId.trim()
              : 'default-studio',
          complexity:
            parsed.complexity === 'lite' || parsed.complexity === 'pro'
              ? parsed.complexity
              : undefined,
          onboardingCompleted:
            typeof parsed.onboardingCompleted === 'boolean'
              ? parsed.onboardingCompleted
              : true,
        };
      }
    }

    const rawV3 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV3) {
      const parsedV3 = JSON.parse(rawV3) as Partial<StoreDocument>;
      if (parsedV3 && parsedV3.nodes && parsedV3.cards) {
        return {
          version: 4,
          doc: migrateStoreDocument(parsedV3),
          catalog: PRODUCT_CATALOG,
          customMedia: [],
          snapshots: defaultSnapshots,
          activeSnapshotId: 'snap-default',
          activePage: 'home',
          locale: 'en',
          userPlugins: [],
          rsiMemory: createDefaultRsiMemory(),
          projectId: 'default-studio',
        };
      }
    }
  } catch {
    // fallback to clean default workspace
  }

  return {
    version: 4,
    doc: createInitialStoreDocument(),
    catalog: PRODUCT_CATALOG,
    customMedia: [],
    snapshots: defaultSnapshots,
    activeSnapshotId: 'snap-default',
    activePage: 'home',
    locale: 'en',
    userPlugins: [],
    rsiMemory: createDefaultRsiMemory(),
    projectId: 'default-studio',
  };
}

export default function App() {
  const { user, getIdToken, signInWithGoogle } = useAuth();
  const [isFreshLaunch] = useState<boolean>(() => !hasSavedWorkspaceInStorage());
  const [autostartSkipped] = useState<boolean>(() => hasAutostartParam());
  const [initialWorkspace] = useState<WorkspaceState>(() => loadInitialWorkspace());

  const [history, setHistory] = useState(() => createHistory(initialWorkspace.doc));
  const [catalog, setCatalog] = useState<ProductSku[]>(initialWorkspace.catalog);
  const [customMedia, setCustomMedia] = useState<CustomMediaAsset[]>(
    initialWorkspace.customMedia,
  );
  const [snapshots, setSnapshots] = useState<CampaignSnapshot[]>(
    initialWorkspace.snapshots,
  );
  const [activeSnapshotId, setActiveSnapshotId] = useState<string>(
    initialWorkspace.activeSnapshotId,
  );
  const [activePage, setActivePage] = useState<PageTemplateId>(
    initialWorkspace.activePage,
  );
  const [locale, setLocale] = useState<Locale>(initialWorkspace.locale);

  const [selectedId, setSelectedId] = useState<string>('card-3');
  const [selectedFreeformElementId, setSelectedFreeformElementId] = useState<string | null>(null);
  const [breakpoint, setBreakpoint] = useState<Breakpoint>('desktop');
  const [splitView, setSplitView] = useState<boolean>(false);
  const [splitMode, setSplitMode] = useState<SplitViewMode>('responsive');
  const [abSnapshotAId, setAbSnapshotAId] = useState<string>(
    initialWorkspace.snapshots[0]?.id ?? 'snap-default',
  );
  const [abSnapshotBId, setAbSnapshotBId] = useState<string>(
    initialWorkspace.snapshots[1]?.id ?? initialWorkspace.snapshots[0]?.id ?? 'snap-bf',
  );
  const [pdpSkuId, setPdpSkuId] = useState<string>('sku-03');
  const [hoveredTokenType, setHoveredTokenType] = useState<TokenHighlightType>(null);

  const [canvasMode, setCanvasMode] = useState<CanvasMode>('design');
  const [complexity, setComplexity] = useState<EditorComplexity>(
    () => initialWorkspace.complexity ?? (isFreshLaunch ? 'lite' : 'pro'),
  );
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(
    () => Boolean(initialWorkspace.onboardingCompleted || !isFreshLaunch || autostartSkipped),
  );
  const [wizardOpen, setWizardOpen] = useState<boolean>(
    () => Boolean(isFreshLaunch && !autostartSkipped && !initialWorkspace.onboardingCompleted),
  );
  const [onboardingTourActive, setOnboardingTourActive] = useState<boolean>(false);
  const [copiedCardStyle, setCopiedCardStyle] = useState<CopiedCardStyle | null>(null);
  const [activeInspectorState, setActiveInspectorState] =
    useState<InteractionState>('normal');
  const [zoom, setZoom] = useState<number>(1);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<'saved' | 'saving'>('saved');
  const [cart, setCart] = useState<CartItem[]>([
    { skuId: 'sku-03', variantId: 'v-dk-blue', size: '42', quantity: 1 },
  ]);
  const [wishlist, setWishlist] = useState<string[]>(['sku-03']);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [publishOpen, setPublishOpen] = useState<boolean>(false);
  const [aiAuditOpen, setAiAuditOpen] = useState<boolean>(false);
  const [csvImportOpen, setCsvImportOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const [userPlugins, setUserPlugins] = useState<StorePlugin[]>(
    initialWorkspace.userPlugins ?? [],
  );
  const [marketplacePlugins, setMarketplacePlugins] = useState<StorePlugin[]>(
    COMMUNITY_SEED_PLUGINS,
  );
  const [marketplaceLoading, setMarketplaceLoading] = useState<boolean>(false);
  const [ideState, setIdeState] = useState<{ pluginId: string; targetNodeId?: string } | null>(
    null,
  );
  const [ideFullscreen, setIdeFullscreen] = useState<boolean>(false);
  const [contentDrawerOpen, setContentDrawerOpen] = useState<boolean>(false);
  const [appliedPromo, setAppliedPromo] = useState<string | undefined>(undefined);

  const [workspaceLayout, setWorkspaceLayout] = useState<WorkspaceLayoutPreset>(
    initialWorkspace.workspaceLayout ?? 'default',
  );
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useState<boolean>(
    initialWorkspace.leftSidebarCollapsed ?? false,
  );
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useState<boolean>(
    initialWorkspace.rightSidebarCollapsed ?? false,
  );
  const [bottomDockOpen, setBottomDockOpen] = useState<boolean>(() =>
    isFreshLaunch ? false : Boolean(initialWorkspace.bottomDockOpen),
  );
  const [bottomDockTab, setBottomDockTab] = useState<BottomDockTab>(
    initialWorkspace.bottomDockTab ?? 'output-log',
  );
  const [bottomDockHeight, setBottomDockHeight] = useState<number>(
    initialWorkspace.bottomDockHeight ?? 300,
  );
  const [rsiMemory, setRsiMemory] = useState<RsiMemory>(
    initialWorkspace.rsiMemory ?? createDefaultRsiMemory(),
  );
  const [projectId, setProjectId] = useState<string>(initialWorkspace.projectId ?? 'default-studio');
  const [ordersRefreshKey, setOrdersRefreshKey] = useState<number>(0);
  const [initialTransferToken] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get('transferToken') || '';
    } catch {
      return '';
    }
  });
  const [transferModalOpen, setTransferModalOpen] = useState<boolean>(() =>
    Boolean(initialTransferToken),
  );
  const [byokConfig, setByokConfig] = useState<AiProviderConfig>(() => loadByokConfig());
  const [aiSettingsOpen, setAiSettingsOpen] = useState<boolean>(false);
  const [mcpModalOpen, setMcpModalOpen] = useState<boolean>(false);
  const [sseConnected, setSseConnected] = useState<boolean>(false);

  const syncTimerRef = useRef<number | null>(null);
  const bridgeSyncTimerRef = useRef<number | null>(null);
  const skipNextBridgeSyncRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const prevTriggeredRulesRef = useRef<string[]>([]);
  const circuitBreakerRef = useRef<RsiAutoHealCircuitBreaker>(new RsiAutoHealCircuitBreaker(1));

  const doc = history.present;

  const closedLoopStateRef = useRef({
    canvasMode,
    userPlugins,
    catalog,
    themeTokens: doc.themeTokens,
    rsiMemory,
    byokConfig,
    locale,
  });
  closedLoopStateRef.current = {
    canvasMode,
    userPlugins,
    catalog,
    themeTokens: doc.themeTokens,
    rsiMemory,
    byokConfig,
    locale,
  };

  const marketplaceMap = React.useMemo(() => {
    const map: Record<string, StorePlugin> = {};
    for (const p of marketplacePlugins) {
      map[p.id] = p;
    }
    return map;
  }, [marketplacePlugins]);

  const pluginRegistry = React.useMemo(() => {
    const map: Record<string, StorePlugin> = {};
    for (const p of SYSTEM_PLUGINS) map[p.id] = p;
    for (const p of marketplacePlugins) map[p.id] = p;
    for (const p of userPlugins) map[p.id] = p;
    return map;
  }, [marketplacePlugins, userPlugins]);

  const cartSummary = React.useMemo(
    () =>
      calculateCartSummary(
        cart,
        doc.cartDrawer.freeShippingThreshold,
        catalog,
        appliedPromo,
      ),
    [appliedPromo, cart, catalog, doc.cartDrawer.freeShippingThreshold],
  );

  const previewEvalResult = React.useMemo(() => {
    if (canvasMode !== 'preview') {
      return {
        effectiveDoc: doc,
        triggeredRuleIds: [] as string[],
        highlightedSectionIds: [] as string[],
        triggeredLogs: [] as AutomationTriggeredLog[],
      };
    }
    return evaluateAutomationRules(doc, {
      cartTotal: cartSummary.finalTotal,
      cartItemCount: cartSummary.itemCount,
      appliedPromo,
      catalog,
    });
  }, [appliedPromo, canvasMode, cartSummary.finalTotal, cartSummary.itemCount, catalog, doc]);

  useEffect(() => {
    if (canvasMode !== 'preview') {
      prevTriggeredRulesRef.current = [];
      return;
    }
    const prevSet = new Set(prevTriggeredRulesRef.current);
    previewEvalResult.triggeredRuleIds.forEach((ruleId, idx) => {
      if (!prevSet.has(ruleId)) {
        const logEntry = previewEvalResult.triggeredLogs[idx];
        const message = logEntry ? `${logEntry.ruleName}: ${logEntry.detail}` : `Rule ${ruleId} triggered`;
        eventLogger.info('EventLogic', message, {
          ruleId,
          cartTotal: cartSummary.finalTotal,
          appliedPromo,
        });
      }
    });
    prevTriggeredRulesRef.current = previewEvalResult.triggeredRuleIds;
  }, [
    appliedPromo,
    canvasMode,
    cartSummary.finalTotal,
    previewEvalResult.triggeredLogs,
    previewEvalResult.triggeredRuleIds,
  ]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const commitDoc = useCallback((updater: (prev: StoreDocument) => StoreDocument) => {
    setHistory((prev) => pushHistory(prev, updater(prev.present)));
    setSyncStatus('saving');
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => setSyncStatus('saved'), 450);
  }, []);

  // Fetch community marketplace plugins on mount
  const refreshMarketplacePlugins = useCallback(async () => {
    setMarketplaceLoading(true);
    try {
      const res = await fetch('/api/plugins');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.plugins) && data.plugins.length > 0) {
          setMarketplacePlugins(data.plugins);
        }
      }
    } catch {
      // keep fallback seed plugins if offline
    } finally {
      setMarketplaceLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMarketplacePlugins();
  }, [refreshMarketplacePlugins]);

  // Sync Firebase authenticated user profile to backend database
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const token = await getIdToken();
        if (!token || !active) return;
        await fetch('/api/auth/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: user.displayName || user.email || 'Creator',
            avatarUrl: user.photoURL || undefined,
          }),
        });
      } catch {
        // non-fatal sync
      }
    })();
    return () => {
      active = false;
    };
  }, [user, getIdToken]);

  // Unified v4 workspace persistence
  useEffect(() => {
    try {
      const workspace: WorkspaceState = {
        version: 4,
        doc,
        catalog,
        customMedia,
        snapshots,
        activeSnapshotId,
        activePage,
        locale,
        userPlugins,
        workspaceLayout,
        leftSidebarCollapsed,
        rightSidebarCollapsed,
        bottomDockOpen,
        bottomDockTab,
        bottomDockHeight,
        rsiMemory,
        projectId,
        complexity,
        onboardingCompleted,
      };
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore storage quota errors
    }
  }, [
    doc,
    catalog,
    customMedia,
    snapshots,
    activeSnapshotId,
    activePage,
    locale,
    userPlugins,
    workspaceLayout,
    leftSidebarCollapsed,
    rightSidebarCollapsed,
    bottomDockOpen,
    bottomDockTab,
    bottomDockHeight,
    rsiMemory,
    projectId,
    complexity,
    onboardingCompleted,
  ]);

  // Bidirectional Workspace <-> Server MCP Bridge Sync (POST /api/workspace/sync)
  useEffect(() => {
    if (skipNextBridgeSyncRef.current) {
      skipNextBridgeSyncRef.current = false;
      return;
    }
    if (bridgeSyncTimerRef.current) {
      window.clearTimeout(bridgeSyncTimerRef.current);
    }
    bridgeSyncTimerRef.current = window.setTimeout(() => {
      const logsSnapshot = eventLogger.getEntries().slice(-40);
      void fetch('/api/workspace/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          doc,
          catalog,
          userPlugins,
          runtimeLogs: logsSnapshot,
        }),
      }).catch(() => {});
    }, 350);

    return () => {
      if (bridgeSyncTimerRef.current) {
        window.clearTimeout(bridgeSyncTimerRef.current);
      }
    };
  }, [projectId, doc, catalog, userPlugins]);

  // Bidirectional Live SSE Subscription (/api/workspace/stream)
  useEffect(() => {
    if (typeof EventSource === 'undefined') return;
    const url = `/api/workspace/stream?projectId=${encodeURIComponent(projectId)}`;
    const es = new EventSource(url);

    es.onopen = () => {
      setSseConnected(true);
    };

    es.onerror = () => {
      setSseConnected(false);
    };

    es.onmessage = (msg) => {
      try {
        const evt = JSON.parse(msg.data) as {
          type?: string;
          toolName?: string;
          summary?: string;
          doc?: StoreDocument;
          catalog?: ProductSku[];
          userPlugins?: StorePlugin[];
          slug?: string;
          url?: string;
          argsPreview?: Record<string, unknown>;
        };
        if (evt.type === 'connected') {
          setSseConnected(true);
          return;
        }
        if (evt.type === 'workspace:patch') {
          if (bridgeSyncTimerRef.current) {
            window.clearTimeout(bridgeSyncTimerRef.current);
            bridgeSyncTimerRef.current = null;
          }
          skipNextBridgeSyncRef.current = true;
          if (evt.doc) {
            const migrated = migrateStoreDocument(evt.doc);
            setHistory((prev) => pushHistory(prev, migrated));
          }
          if (Array.isArray(evt.catalog)) {
            setCatalog(evt.catalog);
          }
          if (Array.isArray(evt.userPlugins)) {
            setUserPlugins(evt.userPlugins);
          }
          showToast(
            locale === 'ru'
              ? `MCP обновил холст: ${evt.summary || evt.toolName || 'patch'}`
              : `MCP updated canvas: ${evt.summary || evt.toolName || 'patch'}`,
          );
          return;
        }
        if (evt.type === 'mcp:tool_executed') {
          eventLogger.info(
            'MCP',
            `[MCP] Tool executed: ${evt.toolName ?? 'tool'} — ${evt.summary ?? ''}`,
            evt.argsPreview,
          );
          return;
        }
        if (evt.type === 'store:published') {
          eventLogger.info(
            'MCP',
            `[MCP] Published storefront -> ${evt.url || `/store/${evt.slug}`}`,
            evt,
          );
          showToast(
            locale === 'ru'
              ? `MCP опубликовал витрину: ${evt.url}`
              : `MCP published storefront: ${evt.url}`,
          );
        }
      } catch {
        // ignore malformed SSE event
      }
    };

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [locale, projectId, showToast]);

  // Milestone 3: Closed-Loop Telemetry Auto-Heal Observer (Preview mode + Circuit Breaker)
  useEffect(() => {
    const unsubscribe = eventLogger.onEntry((entry) => {
      if (entry.level !== 'error') return;
      if (entry.source !== 'PluginRuntime' && entry.source !== 'PluginSandbox') return;

      const snap = closedLoopStateRef.current;
      if (snap.canvasMode !== 'preview') return;

      const payload = (entry.payload ?? {}) as {
        pluginId?: string;
        pluginName?: string;
        errorMessage?: string;
      };
      const targetPlugin =
        snap.userPlugins.find((p) => p.id === payload.pluginId) ??
        snap.userPlugins.find((p) => p.name === payload.pluginName);

      if (!targetPlugin || targetPlugin.isSystem) return;

      const errorMessage = payload.errorMessage || entry.message;
      void runClosedLoopAutoHeal({
        plugin: targetPlugin,
        errorMessage,
        source: entry.source,
        runtimeLogs: eventLogger.getEntries().slice(-20),
        catalog: snap.catalog,
        themeTokens: snap.themeTokens,
        rsiMemory: snap.rsiMemory,
        byokConfig: snap.byokConfig,
        circuitBreaker: circuitBreakerRef.current,
      }).then((res) => {
        if (res.action === 'healed' && res.updatedPlugin) {
          setUserPlugins((prev) =>
            prev.map((p) => (p.id === res.updatedPlugin!.id ? res.updatedPlugin! : p)),
          );
          setRsiMemory(res.updatedMemory);
          eventLogger.info('AutoHeal', res.message, {
            pluginId: res.pluginId,
            errorHash: res.errorHash,
          });
          showToast(
            snap.locale === 'ru'
              ? `Auto-Heal: плагин "${res.updatedPlugin.name}" исправлен`
              : `Auto-Heal patched "${res.updatedPlugin.name}"`,
          );
        } else if (res.action === 'circuit_open' || res.action === 'failed') {
          if (res.updatedPlugin) {
            setUserPlugins((prev) =>
              prev.map((p) => (p.id === res.updatedPlugin!.id ? res.updatedPlugin! : p)),
            );
          }
          setRsiMemory(res.updatedMemory);
          eventLogger.warn('CircuitBreaker', res.message, {
            pluginId: res.pluginId,
            errorHash: res.errorHash,
            status: 'needs_manual_review',
          });
          showToast(
            snap.locale === 'ru'
              ? `Circuit Breaker: "${targetPlugin.name}" требует ручной проверки`
              : `Circuit Breaker: "${targetPlugin.name}" marked needs_manual_review`,
          );
        } else if (res.action === 'skipped' && res.message.includes('paused')) {
          eventLogger.warn('AutoHeal', res.message, {
            pluginId: res.pluginId,
            errorHash: res.errorHash,
          });
        }
      });
    });

    return () => {
      unsubscribe();
    };
  }, [showToast]);

  const handleUndo = useCallback(() => {
    setHistory((prev) => undoHistory(prev));
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => redoHistory(prev));
  }, []);

  const handleDuplicateCard = useCallback(
    (cardId: string) => {
      const res = duplicateCardNode(doc, cardId);
      commitDoc(() => res.doc);
      setSelectedId(res.newCardId);
      showToast(locale === 'ru' ? 'Карточка товара дублирована' : 'Duplicated product card');
    },
    [commitDoc, doc, locale, showToast],
  );

  const handleDeleteCard = useCallback(
    (cardId: string) => {
      const gridChildren = doc.nodes['page-grid']?.childrenIds ?? [];
      if (gridChildren.length <= 1) {
        showToast(
          locale === 'ru'
            ? 'В сетке должна оставаться минимум 1 карточка'
            : 'Item Grid requires at least 1 card',
        );
        return;
      }
      const res = deleteCardNode(doc, cardId);
      commitDoc(() => res.doc);
      setSelectedId(res.nextSelectedId);
      showToast(locale === 'ru' ? 'Карточка удалена из сетки' : 'Removed card from grid');
    },
    [commitDoc, doc, locale, showToast],
  );

  const handleMoveCard = useCallback(
    (cardId: string, dir: 'prev' | 'next' | 'top') => {
      commitDoc((prev) => moveCardNode(prev, cardId, dir));
    },
    [commitDoc],
  );

  const handleWorkspaceLayoutChange = useCallback(
    (preset: WorkspaceLayoutPreset) => {
      setWorkspaceLayout(preset);
      if (preset === 'default') {
        setLeftSidebarCollapsed(false);
        setRightSidebarCollapsed(false);
        setBottomDockOpen(false);
        setIdeFullscreen(false);
      } else if (preset === 'plugin-dev') {
        setLeftSidebarCollapsed(false);
        setRightSidebarCollapsed(false);
        setBottomDockOpen(true);
        setBottomDockTab('ide');
        setBottomDockHeight((h) => Math.max(h, 340));
        setIdeFullscreen(false);
        setIdeState((prev) => {
          if (prev) return prev;
          const fallbackPlugin = userPlugins[0] ?? SYSTEM_PLUGINS[0];
          return fallbackPlugin ? { pluginId: fallbackPlugin.id } : null;
        });
      } else if (preset === 'clean-canvas') {
        setLeftSidebarCollapsed(true);
        setRightSidebarCollapsed(true);
        setBottomDockOpen(false);
        setIdeFullscreen(false);
      }
      showToast(
        locale === 'ru'
          ? `Режим рабочего пространства: ${preset}`
          : `Switched layout: ${preset}`,
      );
    },
    [locale, showToast, userPlugins],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          Boolean(target.closest('.monaco-editor')));

      if (e.key === 'Escape') {
        setWizardOpen(false);
        setOnboardingTourActive(false);
        setTransferModalOpen(false);
        setPublishOpen(false);
        setAiAuditOpen(false);
        setAiSettingsOpen(false);
        setMcpModalOpen(false);
        setCsvImportOpen(false);
        setShortcutsOpen(false);
        setContentDrawerOpen(false);
        setIdeFullscreen(false);
        setCartOpen(false);
        if (canvasMode === 'preview') setCanvasMode('design');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
        e.preventDefault();
        setContentDrawerOpen((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === 'Backquote') {
        e.preventDefault();
        setBottomDockOpen((wasOpen) => {
          if (!wasOpen) {
            setBottomDockTab('output-log');
            return true;
          }
          if (bottomDockTab !== 'output-log') {
            setBottomDockTab('output-log');
            return true;
          }
          return false;
        });
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'b' && !isInput) {
        e.preventDefault();
        setLeftSidebarCollapsed((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'i' && !isInput) {
        e.preventDefault();
        setRightSidebarCollapsed((v) => !v);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleWorkspaceLayoutChange(workspaceLayout === 'clean-canvas' ? 'default' : 'clean-canvas');
        return;
      }

      if (isInput || ideFullscreen || contentDrawerOpen) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        if (doc.cards[selectedId]) {
          e.preventDefault();
          handleDuplicateCard(selectedId);
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (doc.cards[selectedId]) {
          e.preventDefault();
          handleDeleteCard(selectedId);
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (doc.cards[selectedId]) {
          e.preventDefault();
          handleMoveCard(selectedId, e.key === 'ArrowLeft' ? 'prev' : 'next');
        }
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    bottomDockTab,
    canvasMode,
    contentDrawerOpen,
    doc.cards,
    handleDeleteCard,
    handleDuplicateCard,
    handleMoveCard,
    handleRedo,
    handleUndo,
    handleWorkspaceLayoutChange,
    ideFullscreen,
    selectedId,
    workspaceLayout,
  ]);

  const handleComplexityChange = useCallback(
    (nextMode: EditorComplexity) => {
      setComplexity(nextMode);
      if (
        nextMode === 'lite' &&
        bottomDockTab !== 'orders' &&
        bottomDockTab !== 'data-table'
      ) {
        setBottomDockTab('orders');
      }
    },
    [bottomDockTab],
  );

  const handlePageChange = (nextPage: PageTemplateId) => {
    setActivePage(nextPage);
    setSelectedFreeformElementId(null);
    if (nextPage === 'pdp') {
      setSelectedId('pdp-template');
    } else if (nextPage === 'checkout') {
      setSelectedId('checkout-template');
    } else if (nextPage === 'home') {
      if (selectedId === 'pdp-template' || selectedId === 'checkout-template') {
        const firstCard = doc.nodes['page-grid']?.childrenIds[0];
        setSelectedId(firstCard || 'page-grid');
      }
    } else {
      const customOrder = getPageOrderForPage(doc, nextPage);
      setSelectedId(customOrder[0] || 'global-header');
    }
  };

  const handleCreatePage = (title: string) => {
    const res = createCustomPage(doc, title);
    commitDoc(() => res.doc);
    setActivePage(res.pageId);
    const firstNode = getPageOrderForPage(res.doc, res.pageId)[0];
    if (firstNode) setSelectedId(firstNode);
    setSelectedFreeformElementId(null);
    showToast(
      locale === 'ru'
        ? `Страница «${title.trim() || 'Новая страница'}» создана`
        : `Created page "${title.trim() || 'New Page'}"`,
    );
  };

  const handleDeletePage = (pageId: string) => {
    const res = deleteCustomPage(doc, pageId);
    commitDoc(() => res.doc);
    if (activePage === pageId) {
      setActivePage(res.fallbackPageId);
      const firstCard = res.doc.nodes['page-grid']?.childrenIds[0];
      setSelectedId(firstCard || 'page-grid');
    }
    setSelectedFreeformElementId(null);
    showToast(locale === 'ru' ? 'Страница удалена' : 'Page deleted');
  };

  const handleSelectNode = (nodeId: string) => {
    setSelectedId(nodeId);
    if (doc.nodes[nodeId]?.kind !== 'freeform-section') {
      setSelectedFreeformElementId(null);
    }
    if (nodeId === 'pdp-template') {
      setActivePage('pdp');
    } else if (nodeId === 'checkout-template') {
      setActivePage('checkout');
    } else {
      const ownerCustomPage = Object.values(doc.pages ?? {}).find(
        (p) => !p.isSystemTemplate && p.pageOrder.includes(nodeId),
      );
      if (ownerCustomPage) {
        setActivePage(ownerCustomPage.id);
      } else if (nodeId.startsWith('page-') || nodeId.startsWith('card-') || doc.pageOrder.includes(nodeId)) {
        setActivePage('home');
      }
    }
    if (canvasMode === 'preview') setCanvasMode('design');
  };

  const handleReorderCards = (sourceCardId: string, targetCardId: string) => {
    commitDoc((prev) => reorderCardToIndex(prev, sourceCardId, targetCardId));
    showToast(locale === 'ru' ? 'Порядок карточки обновлён' : 'Reordered grid card');
  };

  const handleReorderSection = (sourceSectionId: string, targetSectionId: string) => {
    if (activePage === 'home') {
      commitDoc((prev) => reorderPageSection(prev, sourceSectionId, targetSectionId));
    } else {
      commitDoc((prev) => {
        const currentOrder = [...getPageOrderForPage(prev, activePage)];
        const fromIdx = currentOrder.indexOf(sourceSectionId);
        const toIdx = currentOrder.indexOf(targetSectionId);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
        const [moved] = currentOrder.splice(fromIdx, 1);
        currentOrder.splice(toIdx, 0, moved);
        return setPageOrderForPage(prev, activePage, currentOrder);
      });
    }
    showToast(locale === 'ru' ? 'Порядок секций обновлён' : 'Reordered page section');
  };

  const handleMoveSection = (sectionId: string, direction: 'up' | 'down') => {
    if (activePage === 'home') {
      commitDoc((prev) => movePageSection(prev, sectionId, direction));
    } else {
      commitDoc((prev) => {
        const currentOrder = [...getPageOrderForPage(prev, activePage)];
        const idx = currentOrder.indexOf(sectionId);
        if (idx === -1) return prev;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= currentOrder.length) return prev;
        const [moved] = currentOrder.splice(idx, 1);
        currentOrder.splice(targetIdx, 0, moved);
        return setPageOrderForPage(prev, activePage, currentOrder);
      });
    }
    showToast(locale === 'ru' ? 'Секция перемещена' : 'Moved page section');
  };

  const mountNodeOnTargetPage = (
    prevDoc: StoreDocument,
    nodeId: string,
    targetPage: PageTemplateId,
    insertIndex?: number,
  ): StoreDocument => {
    const resolvedPage: PageTemplateId =
      targetPage === 'pdp' || targetPage === 'checkout' ? 'home' : targetPage;
    const order = getPageOrderForPage(prevDoc, resolvedPage).filter((id) => id !== nodeId);
    const bounded =
      typeof insertIndex === 'number'
        ? Math.max(0, Math.min(order.length, insertIndex))
        : order.length;
    order.splice(bounded, 0, nodeId);
    return setPageOrderForPage(prevDoc, resolvedPage, order);
  };

  const insertPluginOnActivePage = (
    plugin: StorePlugin,
    insertIndex?: number,
  ): { nextDoc: StoreDocument; nodeId: string; targetPage: PageTemplateId } => {
    const targetPage: PageTemplateId =
      activePage === 'pdp' || activePage === 'checkout' ? 'home' : activePage;
    const res = insertCustomPluginSection(
      doc,
      plugin,
      targetPage === 'home' ? insertIndex : undefined,
    );
    if (targetPage === 'home') {
      return { nextDoc: res.doc, nodeId: res.nodeId, targetPage };
    }
    const cleanHomeOrder = doc.pageOrder;
    const restoredDoc: StoreDocument = {
      ...res.doc,
      pageOrder: cleanHomeOrder,
      pages: res.doc.pages
        ? {
            ...res.doc.pages,
            home: res.doc.pages.home
              ? { ...res.doc.pages.home, pageOrder: cleanHomeOrder }
              : res.doc.pages.home,
          }
        : res.doc.pages,
    };
    return {
      nextDoc: mountNodeOnTargetPage(restoredDoc, res.nodeId, targetPage, insertIndex),
      nodeId: res.nodeId,
      targetPage,
    };
  };

  const handleInsertFreeformSection = (insertIndex?: number) => {
    const targetPage: PageTemplateId =
      activePage === 'pdp' || activePage === 'checkout' ? 'home' : activePage;
    const sectionId = `freeform-${Date.now().toString(36)}`;
    const sectionConfig = createDefaultFreeformSection(
      sectionId,
      locale === 'ru' ? 'Zero Block (Свободный холст)' : 'Zero Block Canvas',
    );
    commitDoc((prev) => {
      const withNode: StoreDocument = {
        ...prev,
        nodes: {
          ...prev.nodes,
          [sectionId]: {
            id: sectionId,
            name: sectionConfig.title,
            kind: 'freeform-section',
            scope: 'page',
            visible: true,
            locked: false,
            parentId: 'root-store',
            childrenIds: [],
          },
        },
        freeformSections: {
          ...(prev.freeformSections ?? {}),
          [sectionId]: sectionConfig,
        },
      };
      return mountNodeOnTargetPage(withNode, sectionId, targetPage, insertIndex);
    });
    setActivePage(targetPage);
    setSelectedId(sectionId);
    setSelectedFreeformElementId(sectionConfig.elements[0]?.id ?? null);
    showToast(
      locale === 'ru'
        ? 'Секция Zero Block добавлена на страницу'
        : 'Added Zero Block freeform canvas',
    );
  };

  const handleInsertIconToFreeform = (
    iconName: string,
    color: string,
    strokeWidth: number,
  ) => {
    const targetPage: PageTemplateId =
      activePage === 'pdp' || activePage === 'checkout' ? 'home' : activePage;
    const pageOrder = getPageOrderForPage(doc, targetPage);
    const existingFreeformId =
      doc.nodes[selectedId]?.kind === 'freeform-section' && doc.freeformSections?.[selectedId]
        ? selectedId
        : pageOrder.find(
            (id) => doc.nodes[id]?.kind === 'freeform-section' && doc.freeformSections?.[id],
          );

    if (existingFreeformId && doc.freeformSections?.[existingFreeformId]) {
      const currentSection = doc.freeformSections[existingFreeformId];
      const maxZ = currentSection.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
      const iconEl = createFreeformElement('icon', maxZ + 1, {
        iconName,
        color,
        strokeWidth,
      });
      commitDoc((prev) => {
        const sec = prev.freeformSections?.[existingFreeformId];
        if (!sec) return prev;
        return {
          ...prev,
          freeformSections: {
            ...(prev.freeformSections ?? {}),
            [existingFreeformId]: {
              ...sec,
              elements: [...sec.elements, iconEl],
            },
          },
        };
      });
      setActivePage(targetPage);
      setSelectedId(existingFreeformId);
      setSelectedFreeformElementId(iconEl.id);
      showToast(
        locale === 'ru'
          ? `Иконка ${iconName} добавлена в Zero Block`
          : `Added ${iconName} icon to Zero Block`,
      );
      return;
    }

    const sectionId = `freeform-${Date.now().toString(36)}`;
    const baseSection = createDefaultFreeformSection(
      sectionId,
      locale === 'ru' ? 'Zero Block (Свободный холст)' : 'Zero Block Canvas',
    );
    const maxZ = baseSection.elements.reduce((m, el) => Math.max(m, el.zIndex), 0);
    const iconEl = createFreeformElement('icon', maxZ + 1, {
      iconName,
      color,
      strokeWidth,
    });
    const sectionConfig = {
      ...baseSection,
      elements: [...baseSection.elements, iconEl],
    };
    commitDoc((prev) => {
      const withNode: StoreDocument = {
        ...prev,
        nodes: {
          ...prev.nodes,
          [sectionId]: {
            id: sectionId,
            name: sectionConfig.title,
            kind: 'freeform-section',
            scope: 'page',
            visible: true,
            locked: false,
            parentId: 'root-store',
            childrenIds: [],
          },
        },
        freeformSections: {
          ...(prev.freeformSections ?? {}),
          [sectionId]: sectionConfig,
        },
      };
      return mountNodeOnTargetPage(withNode, sectionId, targetPage);
    });
    setActivePage(targetPage);
    setSelectedId(sectionId);
    setSelectedFreeformElementId(iconEl.id);
    showToast(
      locale === 'ru'
        ? `Создан Zero Block с иконкой ${iconName}`
        : `Created Zero Block with ${iconName} icon`,
    );
  };

  const handleInsertSkuCard = (
    sku: ProductSku,
    preset: SmartCardPreset = 'marketplace',
    insertIndex?: number,
  ) => {
    const res = addCardFromSku(doc, sku, preset, insertIndex);
    commitDoc(() => res.doc);
    setSelectedId(res.newCardId);
    setSelectedFreeformElementId(null);
    setActivePage('home');
    showToast(
      locale === 'ru'
        ? `${sku.title} добавлен в сетку`
        : `Added ${sku.title} to grid`,
    );
  };

  const handleDropSkuAtCard = (skuId: string, targetCardId?: string) => {
    const sku = catalog.find((item) => item.id === skuId);
    if (!sku) return;
    const gridChildren = doc.nodes['page-grid']?.childrenIds ?? [];
    const insertIdx = targetCardId
      ? Math.max(0, gridChildren.indexOf(targetCardId))
      : undefined;
    handleInsertSkuCard(sku, 'marketplace', insertIdx);
  };

  const handleBindSkuToSelected = (sku: ProductSku) => {
    const card = doc.cards[selectedId];
    if (!card) {
      handleInsertSkuCard(sku);
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      cards: {
        ...prev.cards,
        [selectedId]: { ...prev.cards[selectedId], skuId: sku.id },
      },
      nodes: {
        ...prev.nodes,
        [selectedId]: { ...prev.nodes[selectedId], name: sku.title },
      },
    }));
    showToast(
      locale === 'ru'
        ? `SKU ${sku.sku} привязан к карточке`
        : `Bound ${sku.sku} to selected card`,
    );
  };

  const handleSwapCardSku = (cardId: string, nextSkuId: string) => {
    const sku = catalog.find((item) => item.id === nextSkuId);
    if (!sku || !doc.cards[cardId]) return;
    commitDoc((prev) => ({
      ...prev,
      cards: {
        ...prev.cards,
        [cardId]: { ...prev.cards[cardId], skuId: sku.id },
      },
      nodes: {
        ...prev.nodes,
        [cardId]: { ...prev.nodes[cardId], name: sku.title },
      },
    }));
    showToast(
      locale === 'ru'
        ? `Товар заменён на ${sku.title}`
        : `Swapped card SKU to ${sku.title}`,
    );
  };

  const handleToggleWishlist = (skuId: string) => {
    const sku = catalog.find((item) => item.id === skuId);
    const exists = wishlist.includes(skuId);
    setWishlist((prev) =>
      exists ? prev.filter((id) => id !== skuId) : [...prev, skuId],
    );
    if (sku) {
      showToast(
        exists
          ? locale === 'ru'
            ? `Удалено из избранного: ${sku.title}`
            : `Removed ${sku.title} from wishlist`
          : locale === 'ru'
            ? `Добавлено в избранное: ${sku.title}`
            : `Saved ${sku.title} to wishlist`,
      );
    }
  };

  const handleApplyBlockTemplate = (templateId: string) => {
    if (templateId === 'blk-freeform') {
      handleInsertFreeformSection();
      return;
    }
    if (templateId === 'blk-card') {
      handleInsertSkuCard(catalog[0], 'marketplace');
      return;
    }
    if (templateId === 'blk-quick-order') {
      handleInsertSkuCard(catalog[2] ?? catalog[0], 'quick-order');
      return;
    }
    if (templateId === 'blk-editorial-card') {
      handleInsertSkuCard(catalog[1] ?? catalog[0], 'editorial');
      return;
    }
    if (templateId === 'blk-promo-ticker') {
      commitDoc((prev) => ({
        ...prev,
        nodes: {
          ...prev.nodes,
          'global-promo-ticker': {
            ...prev.nodes['global-promo-ticker'],
            visible: true,
          },
        },
      }));
      setSelectedId('global-promo-ticker');
      showToast(locale === 'ru' ? 'Промо-строка включена' : 'Promo Ticker enabled');
      return;
    }
    if (templateId === 'blk-trust-badges') {
      commitDoc((prev) => ({
        ...prev,
        nodes: {
          ...prev.nodes,
          'page-trust-badges': {
            ...prev.nodes['page-trust-badges'],
            visible: true,
          },
        },
      }));
      setActivePage('home');
      setSelectedId('page-trust-badges');
      showToast(
        locale === 'ru' ? 'Секция преимуществ включена' : 'Trust Badges section enabled',
      );
      return;
    }
    if (templateId === 'blk-featured-collection') {
      commitDoc((prev) => ({
        ...prev,
        nodes: {
          ...prev.nodes,
          'page-featured-collection': {
            ...prev.nodes['page-featured-collection'],
            visible: true,
          },
        },
      }));
      setActivePage('home');
      setSelectedId('page-featured-collection');
      showToast(
        locale === 'ru' ? 'Избранная коллекция включена' : 'Featured Collection enabled',
      );
      return;
    }

    const sectionPluginMap: Record<string, StorePlugin> = {
      'blk-testimonials': SYSTEM_TESTIMONIALS_GRID_PLUGIN,
      'blk-faq': SYSTEM_FAQ_ACCORDION_PLUGIN,
      'blk-flash-banner': SYSTEM_FLASH_BANNER_PLUGIN,
      'blk-lookbook': SYSTEM_LOOKBOOK_BANNER_PLUGIN,
      'blk-pricing-table': SYSTEM_PRICING_TABLE_PLUGIN,
      'blk-steps-timeline': SYSTEM_STEPS_TIMELINE_PLUGIN,
      'blk-lead-form': SYSTEM_LEAD_FORM_PLUGIN,
      'blk-interactive-map': SYSTEM_INTERACTIVE_MAP_PLUGIN,
      'blk-text-media-split': SYSTEM_TEXT_MEDIA_SPLIT_PLUGIN,
    };
    const matchedSysPlugin = sectionPluginMap[templateId];
    if (matchedSysPlugin) {
      const inserted = insertPluginOnActivePage(matchedSysPlugin);
      commitDoc(() => inserted.nextDoc);
      setActivePage(inserted.targetPage);
      setSelectedId(inserted.nodeId);
      setSelectedFreeformElementId(null);
      showToast(
        locale === 'ru'
          ? `Блок «${matchedSysPlugin.name}» добавлен на страницу`
          : `Added ${matchedSysPlugin.name} section`,
      );
    }
  };

  const handleDropBlockAtSectionIndex = (blockId: string, insertIndex: number) => {
    if (blockId === 'blk-freeform') {
      handleInsertFreeformSection(insertIndex);
      return;
    }
    if (blockId === 'blk-card') {
      handleInsertSkuCard(catalog[0], 'marketplace');
      return;
    }
    if (blockId === 'blk-quick-order') {
      handleInsertSkuCard(catalog[2] ?? catalog[0], 'quick-order');
      return;
    }
    if (blockId === 'blk-editorial-card') {
      handleInsertSkuCard(catalog[1] ?? catalog[0], 'editorial');
      return;
    }
    if (blockId === 'blk-promo-ticker') {
      commitDoc((prev) => insertSectionAt(prev, 'global-promo-ticker', insertIndex));
      setSelectedId('global-promo-ticker');
      showToast(locale === 'ru' ? 'Промо-строка включена' : 'Promo Ticker enabled');
      return;
    }
    if (blockId === 'blk-trust-badges') {
      commitDoc((prev) => insertSectionAt(prev, 'page-trust-badges', insertIndex));
      setActivePage('home');
      setSelectedId('page-trust-badges');
      showToast(
        locale === 'ru' ? 'Секция преимуществ добавлена' : 'Trust Badges inserted',
      );
      return;
    }
    if (blockId === 'blk-featured-collection') {
      commitDoc((prev) => insertSectionAt(prev, 'page-featured-collection', insertIndex));
      setActivePage('home');
      setSelectedId('page-featured-collection');
      showToast(
        locale === 'ru'
          ? 'Избранная коллекция добавлена'
          : 'Featured Collection inserted',
      );
      return;
    }

    const sectionPluginMap: Record<string, StorePlugin> = {
      'blk-testimonials': SYSTEM_TESTIMONIALS_GRID_PLUGIN,
      'blk-faq': SYSTEM_FAQ_ACCORDION_PLUGIN,
      'blk-flash-banner': SYSTEM_FLASH_BANNER_PLUGIN,
      'blk-lookbook': SYSTEM_LOOKBOOK_BANNER_PLUGIN,
      'blk-pricing-table': SYSTEM_PRICING_TABLE_PLUGIN,
      'blk-steps-timeline': SYSTEM_STEPS_TIMELINE_PLUGIN,
      'blk-lead-form': SYSTEM_LEAD_FORM_PLUGIN,
      'blk-interactive-map': SYSTEM_INTERACTIVE_MAP_PLUGIN,
      'blk-text-media-split': SYSTEM_TEXT_MEDIA_SPLIT_PLUGIN,
    };
    const matchedSysPlugin = sectionPluginMap[blockId];
    if (matchedSysPlugin) {
      const inserted = insertPluginOnActivePage(matchedSysPlugin, insertIndex);
      commitDoc(() => inserted.nextDoc);
      setActivePage(inserted.targetPage);
      setSelectedId(inserted.nodeId);
      setSelectedFreeformElementId(null);
      showToast(
        locale === 'ru'
          ? `Блок «${matchedSysPlugin.name}» добавлен на страницу`
          : `Inserted ${matchedSysPlugin.name}`,
      );
    }
  };

  const handleApplyGlobalTokenColor = (swatch: ColorSwatch) => {
    const isLight = swatch.hex === '#F4F4F5' || swatch.hex === '#C6B9A6';
    commitDoc((prev) => ({
      ...prev,
      themeTokens: {
        ...prev.themeTokens,
        primaryAction: swatch.hex,
        primaryActionText: isLight ? '#18181B' : '#FFFFFF',
      },
    }));
    showToast(
      locale === 'ru'
        ? `Токен ${swatch.name} применён`
        : `Updated primary design token to ${swatch.name}`,
    );
  };

  const handleUpdateThemeTokens = (patch: Partial<ThemeTokens>) => {
    commitDoc((prev) => ({
      ...prev,
      themeTokens: { ...prev.themeTokens, ...patch },
    }));
  };

  const handleApplyThemePreset = (presetId: ThemePresetId) => {
    const preset = getThemePresetById(presetId);
    commitDoc((prev) => applyThemePresetToDocument(prev, presetId));
    showToast(
      locale === 'ru'
        ? `Дизайн-система «${preset.nameRu}» применена`
        : `Applied "${preset.name}" design system`,
    );
  };

  const handleApplyHeroImage = (imageUrl: string) => {
    commitDoc((prev) => ({
      ...prev,
      hero: {
        ...prev.hero,
        heroImageUrl: imageUrl,
      },
    }));
    setActivePage('home');
    setSelectedId('page-hero');
    showToast(locale === 'ru' ? 'Фото добавлено в Hero' : 'Updated Hero banner image');
  };

  const handleApplyLookbookImage = (imageUrl: string) => {
    const existingLookbook = Object.values(doc.nodes).find(
      (n) => n.pluginId === 'sys-lookbook-banner',
    );
    if (existingLookbook) {
      commitDoc((prev) => ({
        ...prev,
        nodes: {
          ...prev.nodes,
          [existingLookbook.id]: {
            ...prev.nodes[existingLookbook.id],
            visible: true,
            pluginProps: {
              ...(prev.nodes[existingLookbook.id].pluginProps ?? {}),
              imageUrl,
            },
          },
        },
      }));
      setActivePage('home');
      setSelectedId(existingLookbook.id);
    } else {
      const inserted = insertCustomPluginSection(doc, SYSTEM_LOOKBOOK_BANNER_PLUGIN);
      const patchedNode = {
        ...inserted.doc.nodes[inserted.nodeId],
        pluginProps: {
          ...(inserted.doc.nodes[inserted.nodeId].pluginProps ?? {}),
          imageUrl,
        },
      };
      commitDoc(() => ({
        ...inserted.doc,
        nodes: {
          ...inserted.doc.nodes,
          [inserted.nodeId]: patchedNode,
        },
      }));
      setActivePage('home');
      setSelectedId(inserted.nodeId);
    }
    showToast(locale === 'ru' ? 'Фото добавлено в Лукбук' : 'Applied image to Lookbook banner');
  };

  const handleCopyCardStyle = (cardId: string) => {
    const card = doc.cards[cardId];
    if (!card) return;
    setCopiedCardStyle(extractCardStyleSnapshot(card));
    showToast(locale === 'ru' ? 'Стиль карточки скопирован' : 'Copied card style');
  };

  const handlePasteCardStyle = (cardId: string) => {
    const card = doc.cards[cardId];
    if (!card || !copiedCardStyle) return;
    commitDoc((prev) => ({
      ...prev,
      cards: {
        ...prev.cards,
        [cardId]: applyCardStyleSnapshot(prev.cards[cardId], copiedCardStyle),
      },
    }));
    showToast(locale === 'ru' ? 'Стиль карточки применён' : 'Pasted card style');
  };

  const handleUpdateOgMeta = (patch: { ogTitle?: string; ogDescription?: string }) => {
    commitDoc((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectNiche = (nicheId: NichePresetId) => {
    const built = createNicheStarterWorkspace(nicheId, locale);
    const shouldShowTour = !onboardingCompleted && !autostartSkipped;
    setCatalog(built.catalog);
    setHistory(createHistory(built.doc));
    const firstCard = built.doc.nodes['page-grid']?.childrenIds[0] ?? 'card-1';
    setSelectedId(firstCard);
    setSelectedFreeformElementId(null);
    setActivePage('home');
    setCart(
      built.catalog[0]
        ? [{ skuId: built.catalog[0].id, size: built.catalog[0].sizes[0] ?? 'One Size', quantity: 1 }]
        : [],
    );
    setWishlist(built.catalog[0] ? [built.catalog[0].id] : []);
    setOnboardingCompleted(true);
    setWizardOpen(false);
    if (shouldShowTour) setOnboardingTourActive(true);
    showToast(
      locale === 'ru'
        ? `Запущена витрина «${built.doc.header.brandName}»`
        : `Launched "${built.doc.header.brandName}" starter store`,
    );
  };

  const handleApplyGeneratedStore = (
    nextDoc: StoreDocument,
    nextCatalog: ProductSku[],
    label: string,
  ) => {
    const shouldShowTour = !onboardingCompleted && !autostartSkipped;
    setCatalog(nextCatalog);
    setHistory(createHistory(nextDoc));
    const firstCard = nextDoc.nodes['page-grid']?.childrenIds[0] ?? 'card-1';
    setSelectedId(firstCard);
    setSelectedFreeformElementId(null);
    setActivePage('home');
    setCart(
      nextCatalog[0]
        ? [{ skuId: nextCatalog[0].id, size: nextCatalog[0].sizes[0] ?? 'One Size', quantity: 1 }]
        : [],
    );
    setWishlist(nextCatalog[0] ? [nextCatalog[0].id] : []);
    setOnboardingCompleted(true);
    setWizardOpen(false);
    if (shouldShowTour) setOnboardingTourActive(true);
    showToast(
      locale === 'ru'
        ? `Витрина «${label}» готова к работе`
        : `Storefront "${label}" generated`,
    );
  };

  const handleQuickAiCopy = async () => {
    showToast(locale === 'ru' ? 'Улучшаем тексты и офферы...' : 'Upgrading copy & offers...');
    try {
      const response = await callUnifiedAi(
        {
          systemPrompt:
            'You are a conversion copywriter. Return strictly JSON with keys: headline, subtitle, ctaLabel, buttonLabel.',
          maxTokens: 600,
          messages: [
            {
              role: 'user',
              content: `Language: ${locale === 'ru' ? 'Russian' : 'English'}. Brand: ${doc.header.brandName}. Current headline: "${doc.hero.headline}". Subtitle: "${doc.hero.subtitle}". Improve conversion clarity and urgency.`,
            },
          ],
        },
        byokConfig,
        { allowServerFallback: true },
      );
      const parsed = (response.json ?? extractJsonFromText(response.text)) as
        | { headline?: string; subtitle?: string; ctaLabel?: string; buttonLabel?: string }
        | undefined;
      if (parsed?.headline) {
        commitDoc((prev) => {
          const next = structuredClone(prev);
          next.hero.headline = parsed.headline || next.hero.headline;
          next.hero.subtitle = parsed.subtitle || next.hero.subtitle;
          next.hero.ctaLabel = parsed.ctaLabel || next.hero.ctaLabel;
          if (parsed.buttonLabel) {
            for (const cid of Object.keys(next.cards)) {
              next.cards[cid].buttonLabel = parsed.buttonLabel;
            }
          }
          return next;
        });
        showToast(locale === 'ru' ? 'AI обновил тексты и CTA' : 'AI upgraded Hero & CTA copy');
        return;
      }
      throw new Error('Invalid AI response');
    } catch {
      commitDoc((prev) => applyAiCopyUpgradeFallback(prev, locale));
      showToast(
        locale === 'ru'
          ? 'Тексты и офферы улучшены (умный локальный режим)'
          : 'Upgraded copy & offers (Smart Local Engine)',
      );
    }
  };

  const handleQuickAiPalette = async () => {
    showToast(locale === 'ru' ? 'Подбираем гармоничную палитру...' : 'Harmonizing palette...');
    try {
      const response = await callUnifiedAi(
        {
          systemPrompt:
            'Pick the best fitting design system preset ID from: "swiss-minimal", "dark-tech", "soft-luxury", "high-contrast-brutalism". Return strictly JSON: {"themePresetId": "..."}.',
          maxTokens: 200,
          messages: [
            {
              role: 'user',
              content: `Brand: ${doc.header.brandName}. Current preset: ${doc.themeTokens.themePresetId ?? 'swiss-minimal'}. Headline: ${doc.hero.headline}. Pick a complementary next preset.`,
            },
          ],
        },
        byokConfig,
        { allowServerFallback: true },
      );
      const parsed = (response.json ?? extractJsonFromText(response.text)) as
        | { themePresetId?: ThemePresetId }
        | undefined;
      if (parsed?.themePresetId) {
        handleApplyThemePreset(parsed.themePresetId);
        return;
      }
      throw new Error('Invalid palette response');
    } catch {
      commitDoc((prev) => applyAiPaletteHarmonizeFallback(prev));
      showToast(
        locale === 'ru'
          ? 'Гармоничная палитра применена'
          : 'Applied harmonized color palette',
      );
    }
  };

  const handleQuickAiStyleBlock = async () => {
    showToast(
      locale === 'ru'
        ? 'Собираем блок под ваш стиль...'
        : 'Assembling block to match your style...',
    );
    try {
      const response = await callUnifiedAi(
        {
          systemPrompt:
            'Return strictly JSON for a clean Store Engine React plugin: {"name": string, "description": string, "sourceCode": string}. sourceCode must export default function Block({ props }) using useThemeTokens() and Tailwind classes, zero external imports.',
          maxTokens: 1600,
          messages: [
            {
              role: 'user',
              content: `Language: ${locale === 'ru' ? 'Russian' : 'English'}. Brand: ${doc.header.brandName}. Palette primary: ${doc.themeTokens.primaryAction}, surface: ${doc.themeTokens.surface}. Generate a stylish studio guarantee / value prop banner.`,
            },
          ],
        },
        byokConfig,
        { allowServerFallback: true },
      );
      const parsed = (response.json ?? extractJsonFromText(response.text)) as
        | { name?: string; description?: string; sourceCode?: string }
        | undefined;
      if (parsed?.sourceCode && parsed.sourceCode.includes('export default')) {
        const plugin: StorePlugin = {
          id: `ai-style-block-${Date.now().toString(36)}`,
          name: parsed.name || (locale === 'ru' ? 'AI Стиль-блок' : 'AI Style Block'),
          version: '1.0.0',
          author: 'AI Designer',
          description: parsed.description || 'Generated style-matched section.',
          category: 'Marketing',
          targetKind: 'section',
          basePluginId: null,
          isSystem: false,
          isPublic: false,
          propsSchema: [],
          sourceCode: parsed.sourceCode,
        };
        handleInstallGeneratedPlugin(plugin, false);
        return;
      }
      throw new Error('Invalid plugin payload');
    } catch {
      const fallbackPlugin = generateStyleMatchedFallbackPlugin(doc, locale);
      handleInstallGeneratedPlugin(fallbackPlugin, false);
    }
  };

  const handleAddCustomMedia = (asset: CustomMediaAsset) => {
    setCustomMedia((prev) => [asset, ...prev]);
    showToast(
      locale === 'ru'
        ? `${asset.name} добавлен в медиатеку`
        : `Added ${asset.name} to Media library`,
    );
  };

  const handleApplyMediaToSelectedSku = (imageUrl: string) => {
    const targetSkuId = doc.cards[selectedId]?.skuId ?? catalog[0]?.id;
    if (!targetSkuId) return;
    setCatalog((prev) =>
      prev.map((sku) =>
        sku.id === targetSkuId ? { ...sku, customImageUrl: imageUrl } : sku,
      ),
    );
    showToast(
      locale === 'ru'
        ? 'Изображение привязано к выбранному SKU'
        : 'Applied custom image to bound SKU',
    );
  };

  const handleQuickOptimizeCard = (
    cardId: string,
    action: 'pin-top' | 'quick-buy' | 'enable-badge',
  ) => {
    if (action === 'pin-top') {
      commitDoc((prev) => {
        const moved = moveCardNode(prev, cardId, 'top');
        if (moved.grid.sourceMode === 'dynamic') {
          const rest = moved.grid.dynamicRules.pinnedCardIds.filter((id) => id !== cardId);
          return {
            ...moved,
            grid: {
              ...moved.grid,
              dynamicRules: {
                ...moved.grid.dynamicRules,
                pinnedCardIds: [cardId, ...rest],
              },
            },
          };
        }
        return moved;
      });
      showToast(locale === 'ru' ? 'Карточка закреплена вверху сетки' : 'Pinned card to top of grid');
      return;
    }
    if (action === 'quick-buy') {
      commitDoc((prev) => ({
        ...prev,
        cards: {
          ...prev.cards,
          [cardId]: applySmartCardPreset(prev.cards[cardId], 'quick-order'),
        },
      }));
      showToast(locale === 'ru' ? 'Включён пресет Quick-Buy' : 'Switched card to Quick Buy preset');
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      cards: {
        ...prev.cards,
        [cardId]: { ...prev.cards[cardId], showSaleBadge: true },
      },
    }));
    showToast(locale === 'ru' ? 'Бейдж скидки включён' : 'Enabled sale badge on card');
  };

  const handleAddToCart = (sku: ProductSku, size?: string, variantId?: string) => {
    const resolvedSize = size ?? sku.sizes[0];
    setCart((prev) => {
      const existing = prev.find(
        (i) =>
          i.skuId === sku.id &&
          i.size === resolvedSize &&
          (i.variantId ?? '') === (variantId ?? ''),
      );
      if (existing) {
        return prev.map((i) =>
          i.skuId === sku.id &&
          i.size === resolvedSize &&
          (i.variantId ?? '') === (variantId ?? '')
            ? { ...i, quantity: i.quantity + 1 }
            : i,
        );
      }
      return [...prev, { skuId: sku.id, variantId, size: resolvedSize, quantity: 1 }];
    });
    eventLogger.info('PreviewCart', `Added ${sku.title} (${resolvedSize}) to bag`, {
      skuId: sku.id,
      skuCode: sku.sku,
      size: resolvedSize,
      variantId: variantId ?? null,
      price: sku.price,
    });
    showToast(
      locale === 'ru'
        ? `Добавлено в корзину: ${sku.title} (${resolvedSize})`
        : `Added ${sku.title} (${resolvedSize}) to bag`,
    );
  };

  const handleCompleteOrder = async (details: {
    orderId: string;
    customer: { fullName: string; email: string; phone?: string; address?: string };
    appliedPromo?: string;
    paymentGateway?: string;
    deliveryMethod?: string;
    deliveryPointId?: string;
    shippingCost?: number;
    finalTotal?: number;
  }) => {
    const summary = calculateCartSummary(
      cart,
      doc.cartDrawer.freeShippingThreshold,
      catalog,
      details.appliedPromo ?? appliedPromo,
    );
    const computedTotal =
      typeof details.finalTotal === 'number' ? details.finalTotal : summary.finalTotal;
    const payload = buildOrderWebhookPayload(
      doc,
      cart,
      catalog,
      computedTotal,
      details.orderId,
      details.customer,
      details.appliedPromo ?? appliedPromo,
    );
    eventLogger.webhook(
      `Webhook:${doc.webhooks.target}`,
      `Dispatched order ${details.orderId} ($${computedTotal.toFixed(2)}) -> ${doc.webhooks.target.toUpperCase()}`,
      payload,
    );
    try {
      await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectSlug: doc.storeName || projectId,
          customerName: details.customer.fullName,
          phone: details.customer.phone || '',
          email: details.customer.email,
          address: details.customer.address || '',
          itemsJson: cart.map((item) => {
            const sku = catalog.find((s) => s.id === item.skuId);
            return {
              skuId: item.skuId,
              skuCode: sku?.sku ?? item.skuId,
              title: sku?.title ?? item.skuId,
              size: item.size,
              quantity: item.quantity,
              unitPrice: sku?.price ?? 0,
            };
          }),
          totalAmount: computedTotal,
          promoCode: details.appliedPromo ?? appliedPromo ?? null,
          status: doc.checkout.paymentTestMode ? 'paid' : 'new',
          paymentGateway: details.paymentGateway ?? doc.checkout.paymentGateway,
          deliveryMethod: details.deliveryMethod ?? doc.checkout.deliveryMethod,
          pickupPoint: details.deliveryPointId ?? doc.checkout.selectedPickupPoint,
          sourceType: 'order',
        }),
      });
      setOrdersRefreshKey((k) => k + 1);
    } catch {
      // non-fatal CRM save fallback
    }
    setAppliedPromo(undefined);
    showToast(
      locale === 'ru'
        ? `Заказ ${details.orderId} сохранён в CRM и отправлен в ${doc.webhooks.target.toUpperCase()}`
        : `Order ${details.orderId} saved to CRM & dispatched to ${doc.webhooks.target.toUpperCase()}`,
    );
  };

  const handleUpdateCartQty = (
    skuId: string,
    size: string,
    delta: number,
    variantId?: string,
  ) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.skuId === skuId &&
          i.size === size &&
          (i.variantId ?? '') === (variantId ?? '')
            ? { ...i, quantity: i.quantity + delta }
            : i,
        )
        .filter((i) => i.quantity > 0),
    );
  };

  const handleRemoveCartItem = (skuId: string, size: string, variantId?: string) => {
    setCart((prev) =>
      prev.filter(
        (i) =>
          !(
            i.skuId === skuId &&
            i.size === size &&
            (i.variantId ?? '') === (variantId ?? '')
          ),
      ),
    );
  };

  const handleLoadSnapshot = (id: string) => {
    const snap = snapshots.find((s) => s.id === id);
    if (!snap) return;
    const migrated = migrateStoreDocument(structuredClone(snap.doc));
    commitDoc(() => migrated);
    setActiveSnapshotId(id);
    const firstCard = migrated.nodes['page-grid']?.childrenIds[0];
    if (firstCard && activePage === 'home') setSelectedId(firstCard);
    showToast(`Loaded campaign: ${snap.name}`);
  };

  const handleSaveNewSnapshot = (name: string) => {
    const newSnap: CampaignSnapshot = {
      id: `snap-${Date.now().toString(36)}`,
      name,
      updatedAt: new Date().toISOString().slice(0, 10),
      doc: structuredClone(doc),
    };
    setSnapshots((prev) => [newSnap, ...prev]);
    setActiveSnapshotId(newSnap.id);
    showToast(`Saved snapshot "${name}"`);
  };

  const handleImportCsvSkus = (imported: ProductSku[]) => {
    setCatalog((prev) => {
      const existingCodes = new Set(prev.map((s) => s.sku.toLowerCase()));
      const fresh = imported.filter((s) => !existingCodes.has(s.sku.toLowerCase()));
      return [...fresh, ...prev];
    });
    showToast(`Imported ${imported.length} SKUs to catalog`);
  };

  const handleApplyHeroSuggestion = (
    heroSuggestion: AiMerchandisingAuditResult['heroSuggestion'],
  ) => {
    commitDoc((prev) => ({
      ...prev,
      hero: {
        ...prev.hero,
        headline: heroSuggestion.headline,
        subtitle: heroSuggestion.subtitle,
        ctaLabel: heroSuggestion.ctaLabel,
      },
    }));
    showToast('Applied AI Hero copy upgrade');
  };

  const handleApplyCardRecommendation = (rec: AiAuditRecommendation) => {
    commitDoc((prev) => {
      let next = prev;
      const existingCard = next.cards[rec.cardId];
      if (existingCard) {
        let updatedCard = applySmartCardPreset(existingCard, rec.recommendedPreset);
        if (rec.enableBadge) {
          updatedCard = { ...updatedCard, showSaleBadge: true };
        }
        if (rec.replacementSkuId) {
          const replacement = catalog.find((s) => s.id === rec.replacementSkuId);
          if (replacement) {
            updatedCard = { ...updatedCard, skuId: replacement.id };
            if (next.nodes[rec.cardId]) {
              next = {
                ...next,
                nodes: {
                  ...next.nodes,
                  [rec.cardId]: {
                    ...next.nodes[rec.cardId],
                    name: replacement.title,
                  },
                },
              };
            }
          }
        }
        next = {
          ...next,
          cards: {
            ...next.cards,
            [rec.cardId]: updatedCard,
          },
        };
        if (rec.moveToTop) {
          next = moveCardNode(next, rec.cardId, 'top');
        }
      }
      return next;
    });
    showToast(`Applied optimization to ${rec.skuTitle}`);
  };

  const handleApplyAllAudit = (auditResult: AiMerchandisingAuditResult) => {
    commitDoc((prev) => applyAiRecommendationsToDoc(prev, auditResult, catalog));
    showToast('Applied all AI merchandising optimizations');
  };

  const handleCreateSnapshotFromAi = (auditResult: AiMerchandisingAuditResult) => {
    const optimizedDoc = applyAiRecommendationsToDoc(doc, auditResult, catalog);
    const timeLabel = new Date().toTimeString().slice(0, 5);
    const baselineId = activeSnapshotId;
    const aiSnap: CampaignSnapshot = {
      id: `snap-ai-${Date.now().toString(36)}`,
      name: `AI Optimized · ${timeLabel}`,
      updatedAt: new Date().toISOString().slice(0, 10),
      doc: optimizedDoc,
    };
    setSnapshots((prev) => [aiSnap, ...prev]);
    setAbSnapshotAId(baselineId);
    setAbSnapshotBId(aiSnap.id);
    setSplitMode('ab');
    setSplitView(true);
    setActiveSnapshotId(aiSnap.id);
    commitDoc(() => optimizedDoc);
    setAiAuditOpen(false);
    showToast(`Created A/B snapshot "${aiSnap.name}"`);
  };

  const handleUpdateWebhooks = (patch: Partial<WebhookConfig>) => {
    commitDoc((prev) => ({
      ...prev,
      webhooks: { ...prev.webhooks, ...patch },
    }));
  };

  const handleOpenPluginIde = (pluginId: string, targetNodeId?: string) => {
    setIdeState({ pluginId, targetNodeId });
    setBottomDockTab('ide');
    setBottomDockOpen(true);
  };

  const handleCreateNewPlugin = () => {
    const blank = createBlankPluginTemplate(user?.displayName || 'Creator', user?.uid);
    setUserPlugins((prev) => [blank, ...prev]);
    const inserted = insertCustomPluginSection(doc, blank);
    commitDoc(() => inserted.doc);
    setActivePage('home');
    setSelectedId(inserted.nodeId);
    setIdeState({ pluginId: blank.id, targetNodeId: inserted.nodeId });
    setBottomDockTab('ide');
    setBottomDockOpen(true);
    eventLogger.info('PluginIDE', `Created new plugin "${blank.name}"`, {
      pluginId: blank.id,
      nodeId: inserted.nodeId,
    });
    showToast(locale === 'ru' ? 'Создан новый плагин и добавлен на холст' : 'Created new plugin & added to canvas');
  };

  const handleForkPlugin = (pluginOrId: StorePlugin | string, targetNodeId?: string) => {
    const source =
      typeof pluginOrId === 'string' ? pluginRegistry[pluginOrId] : pluginOrId;
    if (!source) return;
    const forked = forkPlugin(source, user?.displayName || 'Creator', user?.uid);
    setUserPlugins((prev) => [forked, ...prev]);

    const resolvedTarget = targetNodeId || (doc.nodes[selectedId]?.pluginId === source.id ? selectedId : undefined);
    if (resolvedTarget && doc.cards[resolvedTarget]) {
      commitDoc((prev) => bindPluginToCardNode(prev, resolvedTarget, forked));
      setSelectedId(resolvedTarget);
    } else if (resolvedTarget && doc.nodes[resolvedTarget]) {
      commitDoc((prev) => ({
        ...prev,
        nodes: {
          ...prev.nodes,
          [resolvedTarget]: {
            ...prev.nodes[resolvedTarget],
            pluginId: forked.id,
            pluginProps: {
              ...extractDefaultPropsFromSchema(forked.propsSchema),
              ...(prev.nodes[resolvedTarget].pluginProps ?? {}),
            },
          },
        },
      }));
      setSelectedId(resolvedTarget);
    }

    setIdeState({ pluginId: forked.id, targetNodeId: resolvedTarget });
    setBottomDockTab('ide');
    setBottomDockOpen(true);
    eventLogger.info('PluginIDE', `Forked "${source.name}" -> "${forked.name}"`, {
      sourceId: source.id,
      forkedId: forked.id,
    });
    showToast(
      locale === 'ru'
        ? `Форк "${forked.name}" готов к редактированию`
        : `Forked "${forked.name}" into My Plugins`,
    );
  };

  // Milestone 3: Data Table CRUD
  const handleUpdateSku = (skuId: string, patch: Partial<ProductSku>) => {
    setCatalog((prev) =>
      prev.map((sku) => (sku.id === skuId ? { ...sku, ...patch } : sku)),
    );
  };

  const handleAddSku = () => {
    const idx = catalog.length + 1;
    const newSku: ProductSku = {
      id: `sku-custom-${Date.now().toString(36)}`,
      sku: `KIN-NEW-${String(idx).padStart(2, '0')}`,
      title: locale === 'ru' ? `Новый товар ${idx}` : `New Capsule SKU ${idx}`,
      category: 'Sneakers',
      price: 140,
      stock: 15,
      badge: 'New Drop',
      artworkId: 'sneaker-air-grey',
      sizes: ['40', '41', '42', '43', '44'],
      analytics: { views: 100, addToCartRate: 10.0, revenue: 0 },
    };
    setCatalog((prev) => [newSku, ...prev]);
    eventLogger.info('DataTable', `Added new SKU ${newSku.sku}`, { skuId: newSku.id });
    showToast(locale === 'ru' ? `Добавлен SKU ${newSku.sku}` : `Added ${newSku.sku}`);
  };

  const handleDuplicateSku = (skuId: string) => {
    const src = catalog.find((s) => s.id === skuId);
    if (!src) return;
    const copy: ProductSku = {
      ...structuredClone(src),
      id: `sku-copy-${Date.now().toString(36)}`,
      sku: `${src.sku}-COPY`,
      title: `${src.title} Copy`,
    };
    setCatalog((prev) => [copy, ...prev]);
    eventLogger.info('DataTable', `Duplicated SKU ${src.sku} -> ${copy.sku}`);
  };

  const handleDeleteSku = (skuId: string) => {
    if (catalog.length <= 1) return;
    const removed = catalog.find((s) => s.id === skuId);
    setCatalog((prev) => prev.filter((s) => s.id !== skuId));
    if (removed) {
      eventLogger.warn('DataTable', `Deleted SKU ${removed.sku} (${removed.title})`);
    }
  };

  // Milestone 4: Visual Automation Rules CRUD
  const handleAddRule = (preset?: Omit<StoreAutomationRule, 'id'>) => {
    const newRule: StoreAutomationRule = preset
      ? { ...preset, id: `rule-${Date.now().toString(36)}` }
      : {
          id: `rule-${Date.now().toString(36)}`,
          name: locale === 'ru' ? 'Новое правило триггера' : 'New Store Automation Rule',
          enabled: true,
          trigger: 'onCartTotalChanged',
          operator: 'gt',
          thresholdValue: '150',
          action: 'showPromoTicker',
          actionPayload: 'VIP GIFT UNLOCKED · FREE EXPRESS SHIPPING',
        };
    commitDoc((prev) => ({
      ...prev,
      automationRules: [newRule, ...(prev.automationRules ?? [])],
    }));
    eventLogger.info('EventLogic', `Created rule "${newRule.name}"`, newRule);
  };

  const handleUpdateRule = (ruleId: string, patch: Partial<StoreAutomationRule>) => {
    commitDoc((prev) => ({
      ...prev,
      automationRules: (prev.automationRules ?? []).map((r) =>
        r.id === ruleId ? { ...r, ...patch } : r,
      ),
    }));
  };

  const handleDeleteRule = (ruleId: string) => {
    commitDoc((prev) => ({
      ...prev,
      automationRules: (prev.automationRules ?? []).filter((r) => r.id !== ruleId),
    }));
  };

  const handleSavePlugin = (updated: StorePlugin) => {
    circuitBreakerRef.current.resetPlugin(updated.id);
    const cleanUpdated: StorePlugin = {
      ...updated,
      reviewStatus: 'ok',
      manualReviewReason: undefined,
    };
    setUserPlugins((prev) => {
      const exists = prev.some((p) => p.id === cleanUpdated.id);
      return exists ? prev.map((p) => (p.id === cleanUpdated.id ? cleanUpdated : p)) : [cleanUpdated, ...prev];
    });
    commitDoc((prev) => {
      let changed = false;
      const nextNodes = { ...prev.nodes };
      const defaults = extractDefaultPropsFromSchema(cleanUpdated.propsSchema);
      for (const [nid, node] of Object.entries(nextNodes)) {
        if (node.pluginId === cleanUpdated.id) {
          changed = true;
          nextNodes[nid] = {
            ...node,
            pluginProps: {
              ...defaults,
              ...(node.pluginProps ?? {}),
            },
          };
        }
      }
      if (!changed) return prev;
      return { ...prev, nodes: nextNodes };
    });
    showToast(locale === 'ru' ? `Плагин "${cleanUpdated.name}" обновлён` : `Saved plugin "${cleanUpdated.name}"`);
  };

  const handlePublishToNetwork = async (
    plugin: StorePlugin,
  ): Promise<{ ok: boolean; error?: string; violations?: string[] }> => {
    const token = await getIdToken();
    if (!token) {
      return {
        ok: false,
        error: locale === 'ru' ? 'Требуется вход через Google.' : 'Google Sign-In required.',
      };
    }
    const res = await fetch('/api/plugins', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(plugin),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, error: data.error, violations: data.violations };
    }
    setUserPlugins((prev) =>
      prev.map((p) => (p.id === plugin.id ? { ...plugin, isPublic: true } : p)),
    );
    await refreshMarketplacePlugins();
    showToast(
      locale === 'ru'
        ? `Плагин "${plugin.name}" опубликован в сеть`
        : `Published "${plugin.name}" to Marketplace`,
    );
    return { ok: true };
  };

  const handleInstallMarketplacePlugin = (
    plugin: StorePlugin,
    insertIndex?: number,
    targetCardId?: string,
  ) => {
    void fetch(`/api/plugins/${encodeURIComponent(plugin.id)}/install`, {
      method: 'POST',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.plugin) {
          setMarketplacePlugins((prev) =>
            prev.map((p) =>
              p.id === plugin.id
                ? { ...p, downloadsCount: data.plugin.downloadsCount ?? (p.downloadsCount ?? 0) + 1 }
                : p,
            ),
          );
        }
      })
      .catch(() => {});

    setUserPlugins((prev) => {
      if (prev.some((p) => p.id === plugin.id)) return prev;
      return [{ ...plugin }, ...prev];
    });

    if (plugin.targetKind === 'card') {
      const cardTarget = targetCardId || (doc.cards[selectedId] ? selectedId : undefined);
      if (cardTarget) {
        commitDoc((prev) => bindPluginToCardNode(prev, cardTarget, plugin));
        setActivePage('home');
        setSelectedId(cardTarget);
      } else {
        const res = addCardFromSku(doc, catalog[0], 'marketplace');
        const boundDoc = bindPluginToCardNode(res.doc, res.newCardId, plugin);
        commitDoc(() => boundDoc);
        setActivePage('home');
        setSelectedId(res.newCardId);
      }
      showToast(
        locale === 'ru'
          ? `Плагин карточки "${plugin.name}" применён`
          : `Installed card plugin "${plugin.name}"`,
      );
      return;
    }

    const inserted = insertPluginOnActivePage(plugin, insertIndex);
    commitDoc(() => inserted.nextDoc);
    setActivePage(inserted.targetPage);
    setSelectedId(inserted.nodeId);
    setSelectedFreeformElementId(null);
    showToast(
      locale === 'ru'
        ? `Плагин "${plugin.name}" добавлен на страницу`
        : `Installed "${plugin.name}" onto page`,
    );
  };

  const handleDropPluginAtSectionIndex = (pluginId: string, insertIndex: number) => {
    const plugin = pluginRegistry[pluginId];
    if (!plugin) return;
    handleInstallMarketplacePlugin(plugin, insertIndex);
  };

  const handleDropPluginAtCard = (pluginId: string, targetCardId: string) => {
    const plugin = pluginRegistry[pluginId];
    if (!plugin) return;
    if (plugin.targetKind === 'card') {
      handleInstallMarketplacePlugin(plugin, undefined, targetCardId);
    } else {
      const res = insertCustomPluginSection(doc, plugin);
      commitDoc(() => res.doc);
      setActivePage('home');
      setSelectedId(res.nodeId);
      showToast(`Added "${plugin.name}" section`);
    }
  };

  const handleUpgradeNodePlugin = (nodeId: string, latestPlugin: StorePlugin) => {
    setUserPlugins((prev) => {
      const existing = prev.find((p) => p.id === latestPlugin.id);
      if (existing) {
        return prev.map((p) => (p.id === latestPlugin.id ? { ...latestPlugin } : p));
      }
      return [{ ...latestPlugin }, ...prev];
    });
    commitDoc((prev) => {
      const node = prev.nodes[nodeId];
      if (!node) return prev;
      const updatedDoc: StoreDocument = {
        ...prev,
        nodes: {
          ...prev.nodes,
          [nodeId]: {
            ...node,
            pluginId: latestPlugin.id,
            pluginProps: {
              ...extractDefaultPropsFromSchema(latestPlugin.propsSchema),
              ...(node.pluginProps ?? {}),
            },
          },
        },
      };
      if (updatedDoc.cards[nodeId]) {
        updatedDoc.cards = {
          ...updatedDoc.cards,
          [nodeId]: {
            ...updatedDoc.cards[nodeId],
            pluginId: latestPlugin.id,
            pluginProps: updatedDoc.nodes[nodeId].pluginProps,
          },
        };
      }
      return updatedDoc;
    });
    showToast(
      locale === 'ru'
        ? `Обновлено до v${latestPlugin.version}`
        : `Updated plugin to v${latestPlugin.version}`,
    );
  };

  const handleInstallGeneratedPlugin = (plugin: StorePlugin, openIde = false) => {
    setUserPlugins((prev) => {
      const exists = prev.some((p) => p.id === plugin.id);
      return exists ? prev.map((p) => (p.id === plugin.id ? plugin : p)) : [plugin, ...prev];
    });

    const alreadyMountedNode = Object.values(doc.nodes).find((n) => n.pluginId === plugin.id);
    if (alreadyMountedNode) {
      handleSavePlugin(plugin);
      setSelectedId(alreadyMountedNode.id);
    } else if (plugin.targetKind === 'card') {
      const targetCard = doc.cards[selectedId] ? selectedId : doc.nodes['page-grid']?.childrenIds[0];
      if (targetCard) {
        commitDoc((prev) => bindPluginToCardNode(prev, targetCard, plugin));
        setActivePage('home');
        setSelectedId(targetCard);
      } else {
        const added = addCardFromSku(doc, catalog[0], 'marketplace');
        const bound = bindPluginToCardNode(added.doc, added.newCardId, plugin);
        commitDoc(() => bound);
        setActivePage('home');
        setSelectedId(added.newCardId);
      }
    } else {
      const inserted = insertCustomPluginSection(doc, plugin);
      commitDoc(() => inserted.doc);
      setActivePage('home');
      setSelectedId(inserted.nodeId);
    }

    if (openIde) {
      setIdeState({ pluginId: plugin.id });
      setBottomDockTab('ide');
      setBottomDockOpen(true);
    }
    showToast(
      locale === 'ru'
        ? `AI плагин "${plugin.name}" установлен на холст`
        : `Installed AI plugin "${plugin.name}" onto canvas`,
    );
  };

  const handleApplyCroOptimization = (proposal: RsiAutoOptimizeProposal) => {
    handleApplyAllAudit(proposal.auditResult);
  };

  const handleSnapshotCroOptimization = (proposal: RsiAutoOptimizeProposal) => {
    handleCreateSnapshotFromAi(proposal.auditResult);
  };

  const handleResetWorkspace = () => {
    const fresh = createInitialStoreDocument();
    const freshSnaps = createDefaultCampaignSnapshots().map((s) => ({
      ...s,
      doc: migrateStoreDocument(s.doc),
    }));
    setCatalog(PRODUCT_CATALOG);
    setCustomMedia([]);
    setUserPlugins([]);
    setIdeState(null);
    setSnapshots(freshSnaps);
    setHistory(createHistory(fresh));
    setSelectedId('card-3');
    setActivePage('home');
    setBreakpoint('desktop');
    setSplitView(false);
    setSplitMode('responsive');
    setAbSnapshotAId(freshSnaps[0]?.id ?? 'snap-default');
    setAbSnapshotBId(freshSnaps[1]?.id ?? 'snap-bf');
    setCanvasMode('design');
    setZoom(1);
    setActiveSnapshotId('snap-default');
    showToast('Workspace reset to default template');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'store-engine-schema.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported Store JSON schema');
  };

  const selectedCard = doc.cards[selectedId];
  const effectiveViewportDoc = canvasMode === 'preview' ? previewEvalResult.effectiveDoc : doc;
  const activeIdePlugin = ideState ? pluginRegistry[ideState.pluginId] ?? null : null;
  const leftWidthClass = workspaceLayout === 'plugin-dev' ? 'w-[228px]' : 'w-[252px]';
  const rightWidthClass = workspaceLayout === 'plugin-dev' ? 'w-[236px]' : 'w-[288px]';

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0E1014] text-zinc-100 overflow-hidden">
      <TopBar
        breakpoint={breakpoint}
        onBreakpointChange={setBreakpoint}
        splitView={splitView}
        splitMode={splitMode}
        onToggleSplitView={() => setSplitView((v) => !v)}
        onSplitModeChange={(mode) => {
          setSplitMode(mode);
          if (!splitView) setSplitView(true);
        }}
        canvasMode={canvasMode}
        onCanvasModeChange={(m) => {
          setCanvasMode(m);
          if (m !== 'preview') setCartOpen(false);
        }}
        complexity={complexity}
        onComplexityChange={handleComplexityChange}
        locale={locale}
        onLocaleChange={setLocale}
        syncStatus={syncStatus}
        showGuides={showGuides}
        onToggleGuides={() => setShowGuides((v) => !v)}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onResetWorkspace={handleResetWorkspace}
        onExportJson={handleExportJson}
        onOpenPublish={() => setPublishOpen(true)}
        onShowShortcuts={() => setShortcutsOpen(true)}
        onOpenAiAudit={() => setAiAuditOpen(true)}
        onOpenCsvImport={() => setCsvImportOpen(true)}
        snapshots={snapshots}
        activeSnapshotId={activeSnapshotId}
        onLoadSnapshot={handleLoadSnapshot}
        onSaveNewSnapshot={handleSaveNewSnapshot}
        workspaceLayout={workspaceLayout}
        onWorkspaceLayoutChange={handleWorkspaceLayoutChange}
        leftSidebarCollapsed={leftSidebarCollapsed}
        rightSidebarCollapsed={rightSidebarCollapsed}
        bottomDockOpen={bottomDockOpen}
        onToggleLeftSidebar={() => setLeftSidebarCollapsed((v) => !v)}
        onToggleRightSidebar={() => setRightSidebarCollapsed((v) => !v)}
        onToggleBottomDock={() => setBottomDockOpen((v) => !v)}
        onOpenContentDrawer={() => setContentDrawerOpen(true)}
        onOpenByokSettings={() => setAiSettingsOpen(true)}
        onOpenMcpModal={() => setMcpModalOpen(true)}
        onOpenNewProject={() => setWizardOpen(true)}
        onQuickAiCopy={() => void handleQuickAiCopy()}
        onQuickAiPalette={() => void handleQuickAiPalette()}
        onQuickAiStyleBlock={() => void handleQuickAiStyleBlock()}
        onOpenAiArchitectTab={() => {
          setBottomDockTab('ai-architect');
          setBottomDockOpen(true);
        }}
        hasByokKey={Boolean(byokConfig.apiKey.trim())}
        sseConnected={sseConnected}
        pages={doc.pages}
        activePage={activePage}
        onPageChange={handlePageChange}
        onOpenTransferProject={() => setTransferModalOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Sidebar: Structure + Store Library */}
        {!leftSidebarCollapsed && (
          <aside className={`${leftWidthClass} border-r border-white/[0.08] flex flex-col shrink-0 min-h-0 bg-[#161920]`}>
            <HierarchyPanel
              doc={doc}
              selectedId={selectedId}
              activePage={activePage}
              complexity={complexity}
              locale={locale}
              onSelect={handleSelectNode}
              onPageChange={handlePageChange}
              onCreatePage={handleCreatePage}
              onDeletePage={handleDeletePage}
              onToggleVisibility={(id) => {
                commitDoc((prev) => toggleNodeVisibility(prev, id));
              }}
              onToggleLock={(id) => {
                commitDoc((prev) => toggleNodeLock(prev, id));
              }}
              onAddQuickCard={() => handleInsertSkuCard(catalog[0])}
              onReorderSection={handleReorderSection}
            />
            <AssetsPanel
              catalog={catalog}
              selectedCardSkuId={selectedCard?.skuId}
              themeTokens={doc.themeTokens}
              customMedia={customMedia}
              complexity={complexity}
              locale={locale}
              userPlugins={userPlugins}
              marketplacePlugins={marketplacePlugins}
              marketplaceLoading={marketplaceLoading}
              onInsertSkuCard={(sku) => handleInsertSkuCard(sku)}
              onBindSkuToSelected={handleBindSkuToSelected}
              onApplyBlockTemplate={handleApplyBlockTemplate}
              onApplyGlobalTokenColor={handleApplyGlobalTokenColor}
              onUpdateThemeTokens={handleUpdateThemeTokens}
              onAddCustomMedia={handleAddCustomMedia}
              onApplyMediaToSelectedSku={handleApplyMediaToSelectedSku}
              onOpenCsvImport={() => setCsvImportOpen(true)}
              onHoverToken={setHoveredTokenType}
              onCreateNewPlugin={handleCreateNewPlugin}
              onOpenPluginIde={(pluginId) => handleOpenPluginIde(pluginId)}
              onInstallMarketplacePlugin={(p) => handleInstallMarketplacePlugin(p)}
              onInsertPluginBlock={(p) => handleInstallMarketplacePlugin(p)}
              onOpenDataTable={() => {
                setBottomDockTab('data-table');
                setBottomDockOpen(true);
              }}
              onApplyHeroImage={handleApplyHeroImage}
              onApplyLookbookImage={handleApplyLookbookImage}
              onApplyThemePreset={handleApplyThemePreset}
              onInsertIconToFreeform={handleInsertIconToFreeform}
            />
          </aside>
        )}

        {/* Central Storefront Viewport */}
        <StorefrontViewport
          doc={effectiveViewportDoc}
          catalog={catalog}
          selectedId={selectedId}
          selectedFreeformElementId={selectedFreeformElementId}
          breakpoint={breakpoint}
          splitView={splitView}
          splitMode={splitMode}
          snapshots={snapshots}
          abSnapshotAId={abSnapshotAId}
          abSnapshotBId={abSnapshotBId}
          activePage={activePage}
          pdpSkuId={pdpSkuId}
          complexity={complexity}
          locale={locale}
          hoveredTokenType={hoveredTokenType}
          canvasMode={canvasMode}
          activeInspectorState={activeInspectorState}
          zoom={zoom}
          showGuides={showGuides}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          cart={cart}
          wishlist={wishlist}
          cartOpen={cartOpen}
          pluginRegistry={pluginRegistry}
          highlightedSectionIds={
            canvasMode === 'preview' ? previewEvalResult.highlightedSectionIds : []
          }
          appliedPromo={appliedPromo}
          copiedCardStyle={copiedCardStyle}
          onCopyCardStyle={handleCopyCardStyle}
          onPasteCardStyle={handlePasteCardStyle}
          onApplyPromo={(code) => setAppliedPromo(code)}
          onCompleteOrder={handleCompleteOrder}
          onSelect={handleSelectNode}
          onSelectFreeformElement={setSelectedFreeformElementId}
          onPageChange={handlePageChange}
          onSelectPdpSku={(skuId) => {
            setPdpSkuId(skuId);
            setActivePage('pdp');
            if (canvasMode !== 'preview') {
              setSelectedId('pdp-template');
            }
          }}
          onAbSnapshotAChange={setAbSnapshotAId}
          onAbSnapshotBChange={setAbSnapshotBId}
          onUpdateDoc={commitDoc}
          onDuplicateCard={handleDuplicateCard}
          onHideNode={(id) => {
            commitDoc((prev) => toggleNodeVisibility(prev, id));
            setSelectedId('page-grid');
          }}
          onMoveCard={handleMoveCard}
          onReorderCards={handleReorderCards}
          onReorderSection={handleReorderSection}
          onMoveSection={handleMoveSection}
          onDropBlockAtSectionIndex={handleDropBlockAtSectionIndex}
          onDropPluginAtSectionIndex={handleDropPluginAtSectionIndex}
          onDropPluginAtCard={handleDropPluginAtCard}
          onOpenPluginIde={handleOpenPluginIde}
          onForkPlugin={handleForkPlugin}
          onDropSkuAtCard={handleDropSkuAtCard}
          onSwapCardSku={handleSwapCardSku}
          onQuickOptimizeCard={handleQuickOptimizeCard}
          onDeleteCard={handleDeleteCard}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onZoomChange={setZoom}
          onToggleGuides={() => setShowGuides((v) => !v)}
          onAddToCart={handleAddToCart}
          onToggleWishlist={handleToggleWishlist}
          onUpdateCartQty={handleUpdateCartQty}
          onRemoveCartItem={handleRemoveCartItem}
          onSetCartOpen={setCartOpen}
          onClearCart={() => setCart([])}
        />

        {/* Right Panel: Inspector */}
        {!rightSidebarCollapsed && (
          <InspectorPanel
            doc={doc}
            catalog={catalog}
            selectedId={selectedId}
            selectedFreeformElementId={selectedFreeformElementId}
            breakpoint={breakpoint}
            complexity={complexity}
            locale={locale}
            activeState={activeInspectorState}
            pluginRegistry={pluginRegistry}
            marketplaceMap={marketplaceMap}
            widthClass={rightWidthClass}
            onActiveStateChange={setActiveInspectorState}
            onSelect={handleSelectNode}
            onSelectFreeformElement={setSelectedFreeformElementId}
            onUpdateDoc={commitDoc}
            onOpenPluginIde={handleOpenPluginIde}
            onForkNodePlugin={(pid, nid) => handleForkPlugin(pid, nid)}
            onUpgradeNodePlugin={handleUpgradeNodePlugin}
          />
        )}
      </div>

      {/* UE5-style Bottom Dock Drawer (Orders CRM, Data Table, Plugin IDE, Output Log, Event Logic) */}
      <BottomDockPanel
        open={bottomDockOpen}
        activeTab={bottomDockTab}
        height={bottomDockHeight}
        locale={locale}
        complexity={complexity}
        projectId={projectId}
        ordersRefreshKey={ordersRefreshKey}
        activePlugin={activeIdePlugin}
        availablePlugins={Object.values(pluginRegistry)}
        ideFullscreen={ideFullscreen}
        isSignedIn={Boolean(user)}
        onToggleOpen={() => setBottomDockOpen((v) => !v)}
        onSelectTab={(tab) => setBottomDockTab(tab)}
        onHeightChange={setBottomDockHeight}
        onToggleIdeFullscreen={() => setIdeFullscreen((v) => !v)}
        onOpenPluginIde={(pluginId) => handleOpenPluginIde(pluginId)}
        onCreateNewPlugin={handleCreateNewPlugin}
        onCloseIdePlugin={() => {
          setIdeFullscreen(false);
          setIdeState(null);
        }}
        onSignInAndContinue={async () => Boolean(await signInWithGoogle())}
        onSavePlugin={handleSavePlugin}
        onForkPlugin={(source) => handleForkPlugin(source, ideState?.targetNodeId)}
        onPublishToNetwork={handlePublishToNetwork}
        catalog={catalog}
        onUpdateSku={handleUpdateSku}
        onAddSku={handleAddSku}
        onDuplicateSku={handleDuplicateSku}
        onDeleteSku={handleDeleteSku}
        onOpenCsvImport={() => setCsvImportOpen(true)}
        automationRules={doc.automationRules ?? []}
        triggeredRuleIds={previewEvalResult.triggeredRuleIds}
        onAddRule={handleAddRule}
        onUpdateRule={handleUpdateRule}
        onDeleteRule={handleDeleteRule}
        doc={doc}
        byokConfig={byokConfig}
        rsiMemory={rsiMemory}
        userPlugins={userPlugins}
        onUpdateRsiMemory={setRsiMemory}
        onInstallGeneratedPlugin={handleInstallGeneratedPlugin}
        onApplyCroOptimization={handleApplyCroOptimization}
        onSnapshotCroOptimization={handleSnapshotCroOptimization}
        onOpenByokSettings={() => setAiSettingsOpen(true)}
        onOpenMcpModal={() => setMcpModalOpen(true)}
        onQuickAiCopy={handleQuickAiCopy}
        onQuickAiPalette={handleQuickAiPalette}
        onQuickAiStyleBlock={handleQuickAiStyleBlock}
      />

      {/* Subtle Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-24 right-[304px] bg-[#1B2029] border border-white/15 text-zinc-100 px-3 py-1.5 rounded-md shadow-xl text-xs font-medium z-40"
        >
          {toast}
        </div>
      )}

      {/* Floating Content Drawer (Ctrl+Space) */}
      <ContentDrawerModal
        open={contentDrawerOpen}
        locale={locale}
        catalog={catalog}
        customMedia={customMedia}
        userPlugins={userPlugins}
        marketplacePlugins={marketplacePlugins}
        onClose={() => setContentDrawerOpen(false)}
        onInsertSkuCard={handleInsertSkuCard}
        onInstallPlugin={(plugin) => handleInstallMarketplacePlugin(plugin)}
        onOpenPluginIde={(pluginId) => handleOpenPluginIde(pluginId)}
        onOpenDataTable={() => {
          setBottomDockTab('data-table');
          setBottomDockOpen(true);
        }}
        onApplyMediaToSelectedSku={handleApplyMediaToSelectedSku}
      />

      {/* First-Launch / New Project Quick-Start Wizard */}
      <NewStoreWizardModal
        open={wizardOpen}
        locale={locale}
        byokConfig={byokConfig}
        hasByokKey={Boolean(byokConfig.apiKey.trim())}
        onSelectNiche={handleSelectNiche}
        onApplyGeneratedStore={handleApplyGeneratedStore}
        onOpenByokSettings={() => {
          setWizardOpen(false);
          setAiSettingsOpen(true);
        }}
        onClose={() => {
          const shouldShowTour = !onboardingCompleted && !autostartSkipped;
          setOnboardingCompleted(true);
          setWizardOpen(false);
          if (shouldShowTour) {
            setOnboardingTourActive(true);
          }
        }}
      />

      {/* 4-Step Interactive Onboarding Tour */}
      <OnboardingTour
        open={onboardingTourActive}
        locale={locale}
        onFinish={() => setOnboardingTourActive(false)}
      />

      {/* Project Transfer Modal (Client Handover) */}
      <TransferProjectModal
        open={transferModalOpen}
        projectId={projectId}
        doc={doc}
        catalog={catalog}
        userPlugins={userPlugins}
        locale={locale}
        initialToken={initialTransferToken}
        onAcceptTransferredWorkspace={(transferred) => {
          const migrated = migrateStoreDocument(transferred.doc);
          setProjectId(transferred.projectId);
          setHistory(createHistory(migrated));
          if (Array.isArray(transferred.catalog) && transferred.catalog.length > 0) {
            setCatalog(transferred.catalog);
          }
          if (Array.isArray(transferred.userPlugins)) {
            setUserPlugins(transferred.userPlugins);
          }
          setActivePage('home');
          const firstCard = migrated.nodes['page-grid']?.childrenIds[0];
          setSelectedId(firstCard || 'page-grid');
          setSelectedFreeformElementId(null);
          setTransferModalOpen(false);
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('transferToken');
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore URL cleanup error
          }
          showToast(
            locale === 'ru'
              ? `Проект «${transferred.storeName}» принят на ваш аккаунт`
              : `Accepted transferred project "${transferred.storeName}"`,
          );
        }}
        onClose={() => setTransferModalOpen(false)}
      />

      {/* Publish & Code Export Modal */}
      {publishOpen && (
        <PublishModal
          doc={doc}
          catalog={catalog}
          locale={locale}
          pluginRegistry={pluginRegistry}
          getIdToken={getIdToken}
          onUpdateWebhooks={handleUpdateWebhooks}
          onUpdateOgMeta={handleUpdateOgMeta}
          onUpdateCustomDomain={(customDomain) =>
            commitDoc((prev) => ({
              ...prev,
              customDomain,
            }))
          }
          onClose={() => setPublishOpen(false)}
        />
      )}

      {/* AI Merchandising Audit Modal */}
      {aiAuditOpen && (
        <AiAuditModal
          doc={doc}
          catalog={catalog}
          locale={locale}
          byokConfig={byokConfig}
          onOpenAiSettings={() => {
            setAiAuditOpen(false);
            setAiSettingsOpen(true);
          }}
          onClose={() => setAiAuditOpen(false)}
          onApplyHeroSuggestion={handleApplyHeroSuggestion}
          onApplyCardRecommendation={handleApplyCardRecommendation}
          onApplyAll={handleApplyAllAudit}
          onCreateSnapshotFromAi={handleCreateSnapshotFromAi}
        />
      )}

      {/* AI Provider Settings (BYOK) Modal */}
      {aiSettingsOpen && (
        <AiProviderSettingsModal
          config={byokConfig}
          locale={locale}
          onChangeConfig={setByokConfig}
          onClose={() => setAiSettingsOpen(false)}
        />
      )}

      {/* MCP Server Connect Modal */}
      {mcpModalOpen && (
        <McpConnectModal
          projectId={projectId}
          sseConnected={sseConnected}
          locale={locale}
          onClose={() => setMcpModalOpen(false)}
        />
      )}

      {/* CSV Catalog Import Modal */}
      {csvImportOpen && (
        <CsvImportModal
          locale={locale}
          onImport={handleImportCsvSkus}
          onClose={() => setCsvImportOpen(false)}
        />
      )}

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr(locale, 'shortcuts')}
          onClick={() => setShortcutsOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#161920] border border-white/12 rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="text-xs font-semibold text-white">
                {tr(locale, 'shortcuts')}
              </h2>
              <button
                type="button"
                aria-label="Close shortcuts"
                onClick={() => setShortcutsOpen(false)}
                className="p-1 rounded text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 text-xs">
              {(locale === 'ru'
                ? [
                    ['Контент-дравер', 'Ctrl+Space'],
                    ['Лог событий (Output Log)', 'Ctrl+~'],
                    ['Левая панель', 'Ctrl+B'],
                    ['Инспектор', 'Ctrl+I'],
                    ['Чистый холст', 'Ctrl+Shift+F'],
                    ['Отменить правку', '⌘Z / Ctrl+Z'],
                    ['Повторить правку', '⇧⌘Z / Ctrl+Shift+Z'],
                    ['Дублировать карточку', '⌘D / Ctrl+D'],
                    ['Удалить карточку', 'Del / Backspace'],
                    ['Сдвинуть карточку в сетке', '← / →'],
                    ['Править текст на холсте', 'Двойной клик'],
                    ['Горячие клавиши', '?'],
                    ['Выйти из превью / окна', 'Esc'],
                  ]
                : [
                    ['Content Drawer', 'Ctrl+Space'],
                    ['Output Log Dock', 'Ctrl+~'],
                    ['Toggle Left Panel', 'Ctrl+B'],
                    ['Toggle Inspector', 'Ctrl+I'],
                    ['Clean Canvas Mode', 'Ctrl+Shift+F'],
                    ['Undo last edit', '⌘Z / Ctrl+Z'],
                    ['Redo edit', '⇧⌘Z / Ctrl+Shift+Z'],
                    ['Duplicate selected card', '⌘D / Ctrl+D'],
                    ['Delete selected card', 'Del / Backspace'],
                    ['Move card in grid', '← / →'],
                    ['Edit text on canvas', 'Double Click'],
                    ['Show shortcuts', '?'],
                    ['Exit Preview / Modals', 'Esc'],
                  ]
              ).map(([label, key]) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-zinc-300">{label}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[#0D0F13] border border-white/10 font-mono text-[11px] text-zinc-200">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
