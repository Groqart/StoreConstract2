import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Breakpoint,
  CanvasMode,
  CartItem,
  ColorSwatch,
  EditorComplexity,
  InteractionState,
  ProductSku,
  StoreDocument,
} from './engine/types';
import { createInitialStoreDocument, PRODUCT_CATALOG } from './engine/initialData';
import {
  addCardFromSku,
  createHistory,
  deleteCardNode,
  duplicateCardNode,
  moveCardNode,
  pushHistory,
  redoHistory,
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
import { X } from 'lucide-react';

const STORAGE_KEY = 'store-engine-doc-v2';

function loadInitialDocument(): StoreDocument {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoreDocument;
      if (parsed && parsed.nodes && parsed.cards && parsed.grid) {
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
  const [selectedId, setSelectedId] = useState<string>('card-3');
  const [breakpoint, setBreakpoint] = useState<Breakpoint>('desktop');
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('design');
  const [complexity, setComplexity] = useState<EditorComplexity>('pro');
  const [activeInspectorState, setActiveInspectorState] =
    useState<InteractionState>('normal');
  const [zoom, setZoom] = useState<number>(1);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<'saved' | 'saving'>('saved');
  const [cart, setCart] = useState<CartItem[]>([
    { skuId: 'sku-03', size: '42', quantity: 1 },
  ]);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [publishOpen, setPublishOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const syncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const doc = history.present;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isInput) return;
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if (e.key === 'Escape') {
        setPublishOpen(false);
        setShortcutsOpen(false);
        setCartOpen(false);
        if (canvasMode === 'preview') setCanvasMode('design');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canvasMode, handleRedo, handleUndo]);

  const handleDuplicateCard = (cardId: string) => {
    const res = duplicateCardNode(doc, cardId);
    commitDoc(() => res.doc);
    setSelectedId(res.newCardId);
    showToast('Duplicated product card');
  };

  const handleDeleteCard = (cardId: string) => {
    const gridChildren = doc.nodes['page-grid']?.childrenIds ?? [];
    if (gridChildren.length <= 1) {
      showToast('Item Grid requires at least 1 card');
      return;
    }
    const res = deleteCardNode(doc, cardId);
    commitDoc(() => res.doc);
    setSelectedId(res.nextSelectedId);
    showToast('Removed card from grid');
  };

  const handleMoveCard = (cardId: string, dir: 'prev' | 'next') => {
    commitDoc((prev) => moveCardNode(prev, cardId, dir));
  };

  const handleInsertSkuCard = (sku: ProductSku, preset: 'marketplace' | 'quick-order' = 'marketplace') => {
    const res = addCardFromSku(doc, sku, preset);
    commitDoc(() => res.doc);
    setSelectedId(res.newCardId);
    showToast(`Added ${sku.title} to grid`);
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
      handleInsertSkuCard(PRODUCT_CATALOG[0], 'marketplace');
      return;
    }
    if (templateId === 'blk-quick-order') {
      handleInsertSkuCard(PRODUCT_CATALOG[2], 'quick-order');
      return;
    }
    if (templateId === 'blk-sale-badge') {
      const targetId = doc.cards[selectedId] ? selectedId : 'card-1';
      commitDoc((prev) => ({
        ...prev,
        cards: {
          ...prev.cards,
          [targetId]: { ...prev.cards[targetId], showSaleBadge: true },
        },
      }));
      setSelectedId(targetId);
      showToast('Enabled sale badge on card');
      return;
    }
    if (templateId === 'blk-filters') {
      commitDoc((prev) => ({
        ...prev,
        nodes: {
          ...prev.nodes,
          'page-filters': { ...prev.nodes['page-filters'], visible: true },
        },
      }));
      setSelectedId('page-filters');
      showToast('Filters bar active');
    }
  };

  const handleApplySwatch = (swatch: ColorSwatch) => {
    const card = doc.cards[selectedId];
    if (card) {
      commitDoc((prev) => ({
        ...prev,
        cards: {
          ...prev.cards,
          [selectedId]: {
            ...prev.cards[selectedId],
            states: {
              ...prev.cards[selectedId].states,
              [activeInspectorState]: {
                ...prev.cards[selectedId].states[activeInspectorState],
                buttonBg: swatch.hex,
                buttonText:
                  swatch.hex === '#F4F4F5' || swatch.hex === '#C6B9A6'
                    ? '#18181B'
                    : '#FFFFFF',
              },
            },
          },
        },
      }));
      showToast(`Applied ${swatch.name} to ${activeInspectorState} button`);
    } else if (selectedId === 'page-hero') {
      commitDoc((prev) => ({
        ...prev,
        hero: { ...prev.hero, ctaBg: swatch.hex },
      }));
      showToast(`Applied ${swatch.name} to Hero CTA`);
    } else {
      commitDoc((prev) => ({
        ...prev,
        cartDrawer: { ...prev.cartDrawer, accentColor: swatch.hex },
      }));
      showToast(`Applied ${swatch.name} to Cart Accent`);
    }
  };

  const handleAddToCart = (sku: ProductSku, size?: string) => {
    const resolvedSize = size ?? sku.sizes[0];
    setCart((prev) => {
      const existing = prev.find(
        (i) => i.skuId === sku.id && i.size === resolvedSize,
      );
      if (existing) {
        return prev.map((i) =>
          i.skuId === sku.id && i.size === resolvedSize
            ? { ...i, quantity: i.quantity + 1 }
            : i,
        );
      }
      return [...prev, { skuId: sku.id, size: resolvedSize, quantity: 1 }];
    });
    showToast(`Added ${sku.title} (${resolvedSize}) to bag`);
  };

  const handleUpdateCartQty = (skuId: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.skuId === skuId && i.size === size
            ? { ...i, quantity: i.quantity + delta }
            : i,
        )
        .filter((i) => i.quantity > 0),
    );
  };

  const handleRemoveCartItem = (skuId: string, size: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.skuId === skuId && i.size === size)),
    );
  };

  const handleResetWorkspace = () => {
    const fresh = createInitialStoreDocument();
    setHistory(createHistory(fresh));
    setSelectedId('card-3');
    setBreakpoint('desktop');
    setCanvasMode('design');
    setZoom(1);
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
  const activeSwatchHex = selectedCard
    ? selectedCard.states[activeInspectorState].buttonBg
    : selectedId === 'page-hero'
      ? doc.hero.ctaBg
      : doc.cartDrawer.accentColor;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0E1014] text-zinc-100 overflow-hidden">
      <TopBar
        breakpoint={breakpoint}
        onBreakpointChange={setBreakpoint}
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
            onAddQuickCard={() => handleInsertSkuCard(PRODUCT_CATALOG[0])}
          />
          <AssetsPanel
            selectedCardSkuId={selectedCard?.skuId}
            onInsertSkuCard={(sku) => handleInsertSkuCard(sku)}
            onBindSkuToSelected={handleBindSkuToSelected}
            onApplyBlockTemplate={handleApplyBlockTemplate}
            onApplySwatch={handleApplySwatch}
            activeSwatchHex={activeSwatchHex}
          />
        </aside>

        {/* Central Storefront Viewport */}
        <StorefrontViewport
          doc={doc}
          selectedId={selectedId}
          breakpoint={breakpoint}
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
          selectedId={selectedId}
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

      {/* Publish Modal */}
      {publishOpen && (
        <PublishModal doc={doc} onClose={() => setPublishOpen(false)} />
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
                ['Exit Preview / Drawer', 'Esc'],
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
