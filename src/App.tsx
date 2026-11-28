import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AiAuditRecommendation,
  AiMerchandisingAuditResult,
  Breakpoint,
  CampaignSnapshot,
  CanvasMode,
  CartItem,
  ColorSwatch,
  CustomMediaAsset,
  EditorComplexity,
  InteractionState,
  ProductSku,
  SmartCardPreset,
  StoreDocument,
  ThemeTokens,
} from './engine/types';
import {
  createDefaultCampaignSnapshots,
  createInitialStoreDocument,
  PRODUCT_CATALOG,
} from './engine/initialData';
import {
  addCardFromSku,
  applySmartCardPreset,
  createHistory,
  deleteCardNode,
  duplicateCardNode,
  moveCardNode,
  pushHistory,
  redoHistory,
  reorderCardToIndex,
  toggleNodeLock,
  toggleNodeVisibility,
  undoHistory,
} from './engine/storeEngine';
import { TopBar } from './components/TopBar';
import { HierarchyPanel } from './components/HierarchyPanel';
import { AssetsPanel } from './components/AssetsPanel';
import { StorefrontViewport } from './components/StorefrontViewport';
import { InspectorPanel } from './components/InspectorPanel';
import { PublishModal } from './components/PublishModal';
import { AiAuditModal } from './components/AiAuditModal';
import { CsvImportModal } from './components/CsvImportModal';
import { X } from 'lucide-react';

const STORAGE_KEY = 'store-engine-doc-v3';

function loadInitialDocument(): StoreDocument {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoreDocument;
      if (
        parsed &&
        parsed.nodes &&
        parsed.cards &&
        parsed.grid &&
        parsed.themeTokens &&
        parsed.promoTicker &&
        parsed.grid.breakpoints
      ) {
        return parsed;
      }
    }
  } catch {
    // fallback to clean initial document
  }
  return createInitialStoreDocument();
}

export default function App() {
  const [history, setHistory] = useState(() => createHistory(loadInitialDocument()));
  const [catalog, setCatalog] = useState<ProductSku[]>(PRODUCT_CATALOG);
  const [customMedia, setCustomMedia] = useState<CustomMediaAsset[]>([]);
  const [snapshots, setSnapshots] = useState<CampaignSnapshot[]>(() =>
    createDefaultCampaignSnapshots(),
  );
  const [activeSnapshotId, setActiveSnapshotId] = useState<string>('snap-default');

  const [selectedId, setSelectedId] = useState<string>('card-3');
  const [breakpoint, setBreakpoint] = useState<Breakpoint>('desktop');
  const [splitView, setSplitView] = useState<boolean>(false);
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('design');
  const [complexity, setComplexity] = useState<EditorComplexity>('pro');
  const [activeInspectorState, setActiveInspectorState] =
    useState<InteractionState>('normal');
  const [zoom, setZoom] = useState<number>(1);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<'saved' | 'saving'>('saved');
  const [cart, setCart] = useState<CartItem[]>([
    { skuId: 'sku-03', variantId: 'v-dk-blue', size: '42', quantity: 1 },
  ]);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [publishOpen, setPublishOpen] = useState<boolean>(false);
  const [aiAuditOpen, setAiAuditOpen] = useState<boolean>(false);
  const [csvImportOpen, setCsvImportOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const syncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const doc = history.present;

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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch {
      // ignore storage quota errors
    }
  }, [doc]);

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
      showToast('Duplicated product card');
    },
    [commitDoc, doc, showToast],
  );

  const handleDeleteCard = useCallback(
    (cardId: string) => {
      const gridChildren = doc.nodes['page-grid']?.childrenIds ?? [];
      if (gridChildren.length <= 1) {
        showToast('Item Grid requires at least 1 card');
        return;
      }
      const res = deleteCardNode(doc, cardId);
      commitDoc(() => res.doc);
      setSelectedId(res.nextSelectedId);
      showToast('Removed card from grid');
    },
    [commitDoc, doc, showToast],
  );

  const handleMoveCard = useCallback(
    (cardId: string, dir: 'prev' | 'next' | 'top') => {
      commitDoc((prev) => moveCardNode(prev, cardId, dir));
    },
    [commitDoc],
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
          target.isContentEditable);

      if (e.key === 'Escape') {
        setPublishOpen(false);
        setAiAuditOpen(false);
        setCsvImportOpen(false);
        setShortcutsOpen(false);
        setCartOpen(false);
        if (canvasMode === 'preview') setCanvasMode('design');
        return;
      }

      if (isInput) return;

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
    canvasMode,
    doc.cards,
    handleDeleteCard,
    handleDuplicateCard,
    handleMoveCard,
    handleRedo,
    handleUndo,
    selectedId,
  ]);

  const handleReorderCards = (sourceCardId: string, targetCardId: string) => {
    commitDoc((prev) => reorderCardToIndex(prev, sourceCardId, targetCardId));
    showToast('Reordered grid card');
  };

  const handleInsertSkuCard = (
    sku: ProductSku,
    preset: SmartCardPreset = 'marketplace',
    insertIndex?: number,
  ) => {
    const res = addCardFromSku(doc, sku, preset, insertIndex);
    commitDoc(() => res.doc);
    setSelectedId(res.newCardId);
    showToast(`Added ${sku.title} to grid`);
  };

  const handleDropSkuAtCard = (skuId: string, targetCardId?: string) => {
    const sku = catalog.find((item) => item.id === skuId);
    if (!sku) return;
    const gridChildren = doc.nodes['page-grid']?.childrenIds ?? [];
    const insertIdx = targetCardId ? Math.max(0, gridChildren.indexOf(targetCardId)) : undefined;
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
    showToast(`Bound ${sku.sku} to selected card`);
  };

  const handleApplyBlockTemplate = (templateId: string) => {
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
      showToast('Promo Ticker enabled');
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
      setSelectedId('page-trust-badges');
      showToast('Trust Badges section enabled');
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
      setSelectedId('page-featured-collection');
      showToast('Featured Collection enabled');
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
    showToast(`Updated primary design token to ${swatch.name}`);
  };

  const handleUpdateThemeTokens = (patch: Partial<ThemeTokens>) => {
    commitDoc((prev) => ({
      ...prev,
      themeTokens: { ...prev.themeTokens, ...patch },
    }));
  };

  const handleAddCustomMedia = (asset: CustomMediaAsset) => {
    setCustomMedia((prev) => [asset, ...prev]);
    showToast(`Added ${asset.name} to Media library`);
  };

  const handleApplyMediaToSelectedSku = (imageUrl: string) => {
    const targetSkuId = doc.cards[selectedId]?.skuId ?? catalog[0]?.id;
    if (!targetSkuId) return;
    setCatalog((prev) =>
      prev.map((sku) =>
        sku.id === targetSkuId ? { ...sku, customImageUrl: imageUrl } : sku,
      ),
    );
    showToast('Applied custom image to bound SKU');
  };

  const handleQuickOptimizeCard = (
    cardId: string,
    action: 'pin-top' | 'quick-buy' | 'enable-badge',
  ) => {
    if (action === 'pin-top') {
      commitDoc((prev) => moveCardNode(prev, cardId, 'top'));
      showToast('Pinned card to top of grid');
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
      showToast('Switched card to Quick Buy preset');
      return;
    }
    commitDoc((prev) => ({
      ...prev,
      cards: {
        ...prev.cards,
        [cardId]: { ...prev.cards[cardId], showSaleBadge: true },
      },
    }));
    showToast('Enabled sale badge on card');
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
    showToast(`Added ${sku.title} (${resolvedSize}) to bag`);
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
    commitDoc(() => structuredClone(snap.doc));
    setActiveSnapshotId(id);
    const firstCard = snap.doc.nodes['page-grid']?.childrenIds[0];
    if (firstCard) setSelectedId(firstCard);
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
        const updatedCard = applySmartCardPreset(existingCard, rec.recommendedPreset);
        next = {
          ...next,
          cards: {
            ...next.cards,
            [rec.cardId]: {
              ...updatedCard,
              showSaleBadge: rec.enableBadge ? true : updatedCard.showSaleBadge,
            },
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
    commitDoc((prev) => {
      let next: StoreDocument = {
        ...prev,
        hero: {
          ...prev.hero,
          headline: auditResult.heroSuggestion.headline,
          subtitle: auditResult.heroSuggestion.subtitle,
          ctaLabel: auditResult.heroSuggestion.ctaLabel,
        },
      };
      for (const rec of auditResult.cardRecommendations) {
        const existingCard = next.cards[rec.cardId];
        if (!existingCard) continue;
        const updatedCard = applySmartCardPreset(existingCard, rec.recommendedPreset);
        next = {
          ...next,
          cards: {
            ...next.cards,
            [rec.cardId]: {
              ...updatedCard,
              showSaleBadge: rec.enableBadge ? true : updatedCard.showSaleBadge,
            },
          },
        };
        if (rec.moveToTop) {
          next = moveCardNode(next, rec.cardId, 'top');
        }
      }
      return next;
    });
    showToast('Applied all AI merchandising optimizations');
  };

  const handleResetWorkspace = () => {
    const fresh = createInitialStoreDocument();
    setCatalog(PRODUCT_CATALOG);
    setHistory(createHistory(fresh));
    setSelectedId('card-3');
    setBreakpoint('desktop');
    setSplitView(false);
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

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0E1014] text-zinc-100 overflow-hidden">
      <TopBar
        breakpoint={breakpoint}
        onBreakpointChange={setBreakpoint}
        splitView={splitView}
        onToggleSplitView={() => setSplitView((v) => !v)}
        canvasMode={canvasMode}
        onCanvasModeChange={(m) => {
          setCanvasMode(m);
          if (m !== 'preview') setCartOpen(false);
        }}
        complexity={complexity}
        onComplexityChange={setComplexity}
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
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Sidebar: Structure + Store Library */}
        <aside className="w-[252px] border-r border-white/[0.08] flex flex-col shrink-0 min-h-0 bg-[#161920]">
          <HierarchyPanel
            doc={doc}
            selectedId={selectedId}
            onSelect={(id) => {
              setSelectedId(id);
              if (canvasMode === 'preview') setCanvasMode('design');
            }}
            onToggleVisibility={(id) => {
              commitDoc((prev) => toggleNodeVisibility(prev, id));
            }}
            onToggleLock={(id) => {
              commitDoc((prev) => toggleNodeLock(prev, id));
            }}
            onAddQuickCard={() => handleInsertSkuCard(catalog[0])}
          />
          <AssetsPanel
            catalog={catalog}
            selectedCardSkuId={selectedCard?.skuId}
            themeTokens={doc.themeTokens}
            customMedia={customMedia}
            onInsertSkuCard={(sku) => handleInsertSkuCard(sku)}
            onBindSkuToSelected={handleBindSkuToSelected}
            onApplyBlockTemplate={handleApplyBlockTemplate}
            onApplyGlobalTokenColor={handleApplyGlobalTokenColor}
            onUpdateThemeTokens={handleUpdateThemeTokens}
            onAddCustomMedia={handleAddCustomMedia}
            onApplyMediaToSelectedSku={handleApplyMediaToSelectedSku}
            onOpenCsvImport={() => setCsvImportOpen(true)}
          />
        </aside>

        {/* Central Storefront Viewport */}
        <StorefrontViewport
          doc={doc}
          catalog={catalog}
          selectedId={selectedId}
          breakpoint={breakpoint}
          splitView={splitView}
          canvasMode={canvasMode}
          activeInspectorState={activeInspectorState}
          zoom={zoom}
          showGuides={showGuides}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          cart={cart}
          cartOpen={cartOpen}
          onSelect={setSelectedId}
          onDuplicateCard={handleDuplicateCard}
          onHideNode={(id) => {
            commitDoc((prev) => toggleNodeVisibility(prev, id));
            setSelectedId('page-grid');
          }}
          onMoveCard={handleMoveCard}
          onReorderCards={handleReorderCards}
          onDropSkuAtCard={handleDropSkuAtCard}
          onQuickOptimizeCard={handleQuickOptimizeCard}
          onDeleteCard={handleDeleteCard}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onZoomChange={setZoom}
          onToggleGuides={() => setShowGuides((v) => !v)}
          onAddToCart={handleAddToCart}
          onUpdateCartQty={handleUpdateCartQty}
          onRemoveCartItem={handleRemoveCartItem}
          onSetCartOpen={setCartOpen}
          onClearCart={() => setCart([])}
        />

        {/* Right Panel: Inspector */}
        <InspectorPanel
          doc={doc}
          catalog={catalog}
          selectedId={selectedId}
          breakpoint={breakpoint}
          complexity={complexity}
          activeState={activeInspectorState}
          onActiveStateChange={setActiveInspectorState}
          onSelect={setSelectedId}
          onUpdateDoc={commitDoc}
        />
      </div>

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

      {/* Publish & Code Export Modal */}
      {publishOpen && (
        <PublishModal
          doc={doc}
          catalog={catalog}
          onClose={() => setPublishOpen(false)}
        />
      )}

      {/* AI Merchandising Audit Modal */}
      {aiAuditOpen && (
        <AiAuditModal
          doc={doc}
          catalog={catalog}
          onClose={() => setAiAuditOpen(false)}
          onApplyHeroSuggestion={handleApplyHeroSuggestion}
          onApplyCardRecommendation={handleApplyCardRecommendation}
          onApplyAll={handleApplyAllAudit}
        />
      )}

      {/* CSV Catalog Import Modal */}
      {csvImportOpen && (
        <CsvImportModal
          onImport={handleImportCsvSkus}
          onClose={() => setCsvImportOpen(false)}
        />
      )}

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
          onClick={() => setShortcutsOpen(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#161920] border border-white/12 rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="text-xs font-semibold text-white">
                Keyboard Shortcuts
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
              {[
                ['Undo last edit', '⌘Z / Ctrl+Z'],
                ['Redo edit', '⇧⌘Z / Ctrl+Shift+Z'],
                ['Duplicate selected card', '⌘D / Ctrl+D'],
                ['Delete selected card', 'Del / Backspace'],
                ['Move card in grid', '← / →'],
                ['Show shortcuts', '?'],
                ['Exit Preview / Modals', 'Esc'],
              ].map(([label, key]) => (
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
