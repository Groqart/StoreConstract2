import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Code2,
  Copy,
  CreditCard,
  EyeOff,
  FileText,
  Flame,
  GitFork,
  GripVertical,
  Heart,
  Home,
  Minus,
  Pilcrow,
  Pin,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Undo2,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Breakpoint,
  CampaignSnapshot,
  CanvasMode,
  CartItem,
  CopiedCardStyle,
  DeliveryMethodId,
  EditorComplexity,
  FreeformSectionConfig,
  InteractionState,
  Locale,
  PageTemplateId,
  PaymentGatewayId,
  ProductSku,
  SmartCardPreset,
  SplitViewMode,
  StoreDocument,
  StorePlugin,
  TokenHighlightType,
} from '../engine/types';
import {
  applySmartCardPreset,
  calculateCartSummary,
  classifyConversionTier,
  computeEstimatedStorefrontAtc,
  computeOpportunityScore,
  getCrossSellSuggestions,
  getPageOrderForPage,
  getSkuById,
  resolveCardDisplayFields,
  resolveCardEffectiveStyles,
  resolveCardRenderState,
  resolveGridCards,
  resolveGridForBreakpoint,
  resolveHeroForBreakpoint,
  updateGridGap,
} from '../engine/storeEngine';
import { getEffectiveNodePluginProps } from '../engine/pluginEngine';
import { eventLogger } from '../engine/eventLogger';
import { PROMO_CODES } from '../engine/initialData';
import { applyTypograf } from '../utils/typograf';
import { FreeformSectionEditor } from './FreeformSectionEditor';
import { PluginSandboxRenderer, StoreSdkProvider } from './PluginSandboxRenderer';
import { HeroVisualArtwork, ProductIllustration } from './ProductIllustration';
import { tr } from '../i18n/translations';

interface StorefrontViewportProps {
  doc: StoreDocument;
  catalog: ProductSku[];
  selectedId: string;
  breakpoint: Breakpoint;
  splitView: boolean;
  splitMode: SplitViewMode;
  snapshots: CampaignSnapshot[];
  abSnapshotAId: string;
  abSnapshotBId: string;
  activePage: PageTemplateId;
  pdpSkuId: string;
  locale: Locale;
  hoveredTokenType: TokenHighlightType;
  canvasMode: CanvasMode;
  activeInspectorState: InteractionState;
  zoom: number;
  showGuides: boolean;
  canUndo: boolean;
  canRedo: boolean;
  cart: CartItem[];
  cartOpen: boolean;
  wishlist: string[];
  pluginRegistry: Record<string, StorePlugin>;
  onSelect: (id: string) => void;
  onPageChange: (page: PageTemplateId) => void;
  onSelectPdpSku: (skuId: string) => void;
  onAbSnapshotAChange: (id: string) => void;
  onAbSnapshotBChange: (id: string) => void;
  onUpdateDoc: (updater: (prev: StoreDocument) => StoreDocument) => void;
  onDuplicateCard: (cardId: string) => void;
  onHideNode: (nodeId: string) => void;
  onMoveCard: (cardId: string, dir: 'prev' | 'next' | 'top') => void;
  onReorderCards: (sourceCardId: string, targetCardId: string) => void;
  onReorderSection: (sourceSectionId: string, targetSectionId: string) => void;
  onMoveSection: (sectionId: string, direction: 'up' | 'down') => void;
  onDropBlockAtSectionIndex: (blockId: string, insertIndex: number) => void;
  onDropPluginAtSectionIndex: (pluginId: string, insertIndex: number) => void;
  onDropPluginAtCard: (pluginId: string, targetCardId: string) => void;
  onOpenPluginIde: (pluginId: string, targetNodeId?: string) => void;
  onForkPlugin: (pluginId: string, targetNodeId?: string) => void;
  onSwapCardSku: (cardId: string, nextSkuId: string) => void;
  onDropSkuAtCard: (skuId: string, targetCardId?: string) => void;
  onQuickOptimizeCard: (cardId: string, action: 'pin-top' | 'quick-buy' | 'enable-badge') => void;
  onDeleteCard: (cardId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomChange: (zoom: number) => void;
  onToggleGuides: () => void;
  onAddToCart: (sku: ProductSku, size?: string, variantId?: string) => void;
  onUpdateCartQty: (skuId: string, size: string, delta: number, variantId?: string) => void;
  onRemoveCartItem: (skuId: string, size: string, variantId?: string) => void;
  onSetCartOpen: (open: boolean) => void;
  onClearCart: () => void;
  onToggleWishlist: (skuId: string) => void;
  highlightedSectionIds?: string[];
  appliedPromo?: string;
  onApplyPromo?: (code: string) => void;
  onCompleteOrder?: (details: {
    orderId: string;
    customer: { fullName: string; email: string; phone?: string; address?: string };
    appliedPromo?: string;
    paymentGateway?: string;
    deliveryMethod?: string;
    deliveryPointId?: string;
    shippingCost?: number;
    finalTotal?: number;
  }) => void;
  copiedCardStyle?: CopiedCardStyle | null;
  onCopyCardStyle?: (cardId: string) => void;
  onPasteCardStyle?: (cardId: string) => void;
  complexity?: EditorComplexity;
  selectedFreeformElementId?: string | null;
  onSelectFreeformElement?: (elementId: string | null) => void;
}

export const StorefrontViewport: React.FC<StorefrontViewportProps> = ({
  doc,
  catalog,
  selectedId,
  breakpoint,
  splitView,
  splitMode,
  snapshots,
  abSnapshotAId,
  abSnapshotBId,
  activePage,
  pdpSkuId,
  locale,
  hoveredTokenType,
  canvasMode,
  activeInspectorState,
  zoom,
  showGuides,
  canUndo,
  canRedo,
  cart,
  cartOpen,
  wishlist,
  pluginRegistry,
  onSelect,
  onPageChange,
  onSelectPdpSku,
  onAbSnapshotAChange,
  onAbSnapshotBChange,
  onUpdateDoc,
  onDuplicateCard,
  onHideNode,
  onMoveCard,
  onReorderCards,
  onReorderSection,
  onMoveSection,
  onDropBlockAtSectionIndex,
  onDropPluginAtSectionIndex,
  onDropPluginAtCard,
  onOpenPluginIde,
  onForkPlugin,
  onSwapCardSku,
  onDropSkuAtCard,
  onQuickOptimizeCard,
  onDeleteCard,
  onUndo,
  onRedo,
  onZoomChange,
  onToggleGuides,
  onAddToCart,
  onUpdateCartQty,
  onRemoveCartItem,
  onSetCartOpen,
  onClearCart,
  onToggleWishlist,
  highlightedSectionIds = [],
  appliedPromo: controlledAppliedPromo,
  onApplyPromo,
  onCompleteOrder,
  copiedCardStyle,
  onCopyCardStyle,
  onPasteCardStyle,
  complexity = 'pro',
  selectedFreeformElementId = null,
  onSelectFreeformElement,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'atc'>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [showWishlistOnly, setShowWishlistOnly] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [dragOverSectionSlot, setDragOverSectionSlot] = useState<number | null>(null);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [localAppliedPromo, setLocalAppliedPromo] = useState<string | undefined>(undefined);
  const [checkoutDone, setCheckoutDone] = useState(false);

  const appliedPromo = onApplyPromo ? controlledAppliedPromo : localAppliedPromo;
  const applyPromoCode = (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    if (onApplyPromo) {
      onApplyPromo(code);
    } else {
      setLocalAppliedPromo(code);
    }
    const promoMeta = PROMO_CODES[code];
    if (promoMeta) {
      eventLogger.info('PreviewPromo', `Applied promo code "${code}" (${promoMeta.label})`, {
        code,
        discountType: promoMeta.type,
        discountValue: promoMeta.value,
        subtotal: cartSummary.subtotal,
      });
    } else {
      eventLogger.warn('PreviewPromo', `Promo code "${code}" is not recognized`, { code });
    }
  };

  // Milestone 1.1 Inline Editing state
  const [editingInlineId, setEditingInlineId] = useState<string | null>(null);
  const [inlineDraft, setInlineDraft] = useState('');

  // Milestone 1.2 Spacing Handle active drag readout
  const [activeSpacingBadge, setActiveSpacingBadge] = useState<string | null>(null);

  // Milestone 4.1 PDP & Checkout local interactive preview states
  const [pdpSelectedSize, setPdpSelectedSize] = useState<string | null>(null);
  const [pdpSelectedVariantId, setPdpSelectedVariantId] = useState<string | null>(null);
  const [pdpSizeGuideOpen, setPdpSizeGuideOpen] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({
    fullName: 'Alex Kim',
    email: 'alex@kinetic.studio',
    phone: '+1 (415) 555-0194',
    address: '420 Townsend St, San Francisco, CA',
  });
  const [checkoutDeliveryOverride, setCheckoutDeliveryOverride] = useState<DeliveryMethodId | null>(null);
  const [checkoutGatewayOverride, setCheckoutGatewayOverride] = useState<PaymentGatewayId | null>(null);
  const [checkoutPickupOverride, setCheckoutPickupOverride] = useState<string | null>(null);
  const [lastOrderSummary, setLastOrderSummary] = useState<{
    orderId: string;
    gateway: string;
    delivery: string;
  } | null>(null);

  const dragStartRef = useRef<{ startX: number; startY: number; startVal: number } | null>(null);
  const catalogSearchRef = useRef<HTMLInputElement>(null);
  const catalogSectionRef = useRef<HTMLElement>(null);

  const isPreview = canvasMode === 'preview';
  const isHeatmap = canvasMode === 'heatmap';

  const cartSummary = calculateCartSummary(
    cart,
    doc.cartDrawer.freeShippingThreshold,
    catalog,
    appliedPromo,
  );
  const crossSells = getCrossSellSuggestions(cart, catalog);

  const commitInlineEdit = (fieldId: string, rawValue: string) => {
    const val = rawValue.trim();
    setEditingInlineId(null);
    if (!val) return;
    if (fieldId === 'promo-ticker.text') {
      onUpdateDoc((prev) => ({ ...prev, promoTicker: { ...prev.promoTicker, text: val } }));
      return;
    }
    if (fieldId === 'header.brandName') {
      onUpdateDoc((prev) => ({ ...prev, header: { ...prev.header, brandName: val } }));
      return;
    }
    if (fieldId.startsWith('header.navLink:')) {
      const idx = Number(fieldId.replace('header.navLink:', ''));
      if (!Number.isInteger(idx) || idx < 0) return;
      onUpdateDoc((prev) => {
        const nextLinks = [...prev.header.navLinks];
        if (idx < nextLinks.length) nextLinks[idx] = val;
        return { ...prev, header: { ...prev.header, navLinks: nextLinks } };
      });
      return;
    }
    if (fieldId === 'hero.headline') {
      onUpdateDoc((prev) => ({ ...prev, hero: { ...prev.hero, headline: val } }));
      return;
    }
    if (fieldId === 'hero.subtitle') {
      onUpdateDoc((prev) => ({ ...prev, hero: { ...prev.hero, subtitle: val } }));
      return;
    }
    if (fieldId === 'hero.ctaLabel') {
      onUpdateDoc((prev) => ({ ...prev, hero: { ...prev.hero, ctaLabel: val } }));
      return;
    }
    if (fieldId === 'footer.copyright') {
      onUpdateDoc((prev) => ({ ...prev, footer: { ...prev.footer, copyright: val } }));
      return;
    }
    if (fieldId.startsWith('footer.colHeading:')) {
      const idx = Number(fieldId.replace('footer.colHeading:', ''));
      if (!Number.isInteger(idx) || idx < 0) return;
      onUpdateDoc((prev) => {
        const existing = prev.footer.colHeadings ?? [];
        const nextCols = [...existing];
        nextCols[idx] = val;
        return { ...prev, footer: { ...prev.footer, colHeadings: nextCols } };
      });
      return;
    }
    if (fieldId.startsWith('card.titleOverride:')) {
      const cardId = fieldId.replace('card.titleOverride:', '');
      onUpdateDoc((prev) => {
        if (!prev.cards[cardId]) return prev;
        return {
          ...prev,
          cards: {
            ...prev.cards,
            [cardId]: { ...prev.cards[cardId], titleOverride: val },
          },
        };
      });
      return;
    }
    if (fieldId.startsWith('card.categoryOverride:')) {
      const cardId = fieldId.replace('card.categoryOverride:', '');
      onUpdateDoc((prev) => {
        if (!prev.cards[cardId]) return prev;
        return {
          ...prev,
          cards: {
            ...prev.cards,
            [cardId]: { ...prev.cards[cardId], categoryOverride: val },
          },
        };
      });
      return;
    }
    if (fieldId.startsWith('card.priceOverride:')) {
      const cardId = fieldId.replace('card.priceOverride:', '');
      const numeric = parseFloat(val.replace(/[^0-9.]/g, ''));
      if (!Number.isFinite(numeric) || numeric < 0) return;
      onUpdateDoc((prev) => {
        if (!prev.cards[cardId]) return prev;
        return {
          ...prev,
          cards: {
            ...prev.cards,
            [cardId]: { ...prev.cards[cardId], priceOverride: numeric },
          },
        };
      });
      return;
    }
    if (fieldId.startsWith('card.buttonLabel:')) {
      const cardId = fieldId.replace('card.buttonLabel:', '');
      onUpdateDoc((prev) => {
        if (!prev.cards[cardId]) return prev;
        return {
          ...prev,
          cards: {
            ...prev.cards,
            [cardId]: { ...prev.cards[cardId], buttonLabel: val },
          },
        };
      });
    }
  };

  const startInlineEdit = (
    fieldId: string,
    currentVal: string,
    e: React.MouseEvent,
  ) => {
    if (isPreview) return;
    e.stopPropagation();
    setEditingInlineId(fieldId);
    setInlineDraft(currentVal);
  };

  // Milestone 1.2: Drag handle helper snapping to 4px steps
  const beginSpacingDrag = (
    e: React.PointerEvent,
    axis: 'x' | 'y',
    initialVal: number,
    min: number,
    max: number,
    labelPrefix: string,
    onStepValue: (nextVal: number) => void,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const startCoord = axis === 'x' ? e.clientX : e.clientY;
    dragStartRef.current = { startX: startCoord, startY: startCoord, startVal: initialVal };
    setActiveSpacingBadge(`${labelPrefix}: ${initialVal}px`);

    const onMove = (ev: PointerEvent) => {
      if (!dragStartRef.current) return;
      const cur = axis === 'x' ? ev.clientX : ev.clientY;
      const delta = cur - dragStartRef.current.startY;
      const raw = dragStartRef.current.startVal + delta;
      const snapped = Math.max(min, Math.min(max, Math.round(raw / 4) * 4));
      setActiveSpacingBadge(`${labelPrefix}: ${snapped}px`);
      onStepValue(snapped);
    };

    const onUp = () => {
      dragStartRef.current = null;
      setActiveSpacingBadge(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSelectableClick = (id: string, e: React.MouseEvent, targetDoc: StoreDocument) => {
    if (isPreview) return;
    e.stopPropagation();
    const node = targetDoc.nodes[id];
    if (node?.locked) return;
    onSelect(id);
  };

  const renderStorefrontFrame = (
    targetDoc: StoreDocument,
    bp: Breakpoint,
    isSecondaryFrame = false,
    allowInlineAndHandles = true,
  ) => {
    const resolvedGrid = resolveGridForBreakpoint(targetDoc.grid, bp);
    const resolvedHero = resolveHeroForBreakpoint(targetDoc.hero, bp);

    const gridCols =
      resolvedGrid.columns === 'auto-fit'
        ? 'repeat(auto-fit, minmax(195px, 1fr))'
        : `repeat(${resolvedGrid.columns}, minmax(0, 1fr))`;

    // Resolve Grid Cards (Manual OR Dynamic Collection + Grid-Level Conditional Rules)
    const baseResolvedItems = resolveGridCards(targetDoc, catalog);
    const dynamicCategories = Array.from(
      new Set(baseResolvedItems.map((item) => item.sku.category).filter(Boolean)),
    );
    const filterTabs = ['All', ...dynamicCategories, 'Sale'];
    const activeFilterValue = filterTabs.includes(categoryFilter) ? categoryFilter : 'All';

    const filteredItems = baseResolvedItems.filter(({ sku }) => {
      if (isPreview && showWishlistOnly && !wishlist.includes(sku.id)) return false;
      if (activeFilterValue === 'Sale' && !sku.compareAtPrice) return false;
      if (
        activeFilterValue !== 'All' &&
        activeFilterValue !== 'Sale' &&
        sku.category !== activeFilterValue
      ) {
        return false;
      }
      if (
        searchQuery.trim() &&
        !sku.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !sku.sku.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const sortedItems = [...filteredItems].sort((a, b) => {
      if (sortBy === 'featured') return 0;
      if (sortBy === 'price-asc') return a.sku.price - b.sku.price;
      if (sortBy === 'price-desc') return b.sku.price - a.sku.price;
      return b.sku.analytics.addToCartRate - a.sku.analytics.addToCartRate;
    });

    const canvasBg = targetDoc.themeTokens.canvasBg || '#FFFFFF';
    const surfaceBg = targetDoc.themeTokens.surface || '#FFFFFF';
    const borderCol = targetDoc.themeTokens.border || '#E4E4E7';
    const textPrimary = targetDoc.themeTokens.textPrimary || '#09090B';
    const textMuted = targetDoc.themeTokens.textMuted || '#52525B';
    const radiusPx = targetDoc.themeTokens.radiusScale ?? 10;
    const isDarkTheme =
      targetDoc.themeTokens.themePresetId === 'dark-tech' ||
      canvasBg.toLowerCase().startsWith('#0') ||
      canvasBg.toLowerCase().startsWith('#1');
    const motionCls =
      targetDoc.themeTokens.motionPreset === 'editorial'
        ? 'motion-reveal-editorial'
        : targetDoc.themeTokens.motionPreset === 'subtle'
          ? 'motion-reveal-subtle'
          : '';

    const tickerNode = targetDoc.nodes['global-promo-ticker'];
    const headerNode = targetDoc.nodes['global-header'];
    const heroNode = targetDoc.nodes['page-hero'];
    const trustNode = targetDoc.nodes['page-trust-badges'];
    const featuredNode = targetDoc.nodes['page-featured-collection'];
    const catalogNode = targetDoc.nodes['page-catalog'];
    const filtersNode = targetDoc.nodes['page-filters'];
    const gridNode = targetDoc.nodes['page-grid'];
    const footerNode = targetDoc.nodes['global-footer'];
    const cartDrawerNode = targetDoc.nodes['global-cart-drawer'];

    const showCartDrawerOverlay =
      !isSecondaryFrame &&
      (cartOpen || (!isPreview && selectedId === 'global-cart-drawer' && cartDrawerNode?.visible));

    const pdpSku = getSkuById(pdpSkuId, catalog);
    const activePdpVariant =
      pdpSku.variants?.find((v) => v.id === pdpSelectedVariantId) ?? pdpSku.variants?.[0];
    const activePdpSize = pdpSelectedSize ?? pdpSku.sizes[0];
    const pdpPrice = pdpSku.price + (activePdpVariant?.priceDelta ?? 0);

    const tickerPlugin = pluginRegistry[tickerNode?.pluginId || 'sys-promo-ticker'];
    const trustPlugin = pluginRegistry[trustNode?.pluginId || 'sys-trust-badges'];

    return (
      <StoreSdkProvider
        value={{
          catalog,
          cart,
          themeTokens: targetDoc.themeTokens,
          getSkuById: (id?: string) => catalog.find((s) => s.id === id) ?? catalog[0],
          addToCart: onAddToCart,
          navigate: (page, skuId) => {
            if (skuId) onSelectPdpSku(skuId);
            onPageChange(page);
          },
        }}
      >
      <div
        data-testid={isSecondaryFrame ? 'storefront-frame-secondary' : 'storefront-frame'}
        style={{
          width:
            splitView && splitMode === 'ab'
              ? '820px'
              : bp === 'desktop'
                ? '100%'
                : bp === 'tablet'
                  ? '768px'
                  : '390px',
          maxWidth:
            splitView && splitMode === 'ab'
              ? undefined
              : bp === 'desktop'
                ? splitView
                  ? '560px'
                  : '920px'
                : undefined,
          zoom:
            splitView && splitMode === 'ab'
              ? 0.52
              : isSecondaryFrame && splitMode === 'responsive'
                ? 0.8
                : !splitView && zoom !== 1
                  ? zoom
                  : undefined,
          fontFamily:
            targetDoc.themeTokens.fontBody === 'JetBrains Mono'
              ? 'var(--font-mono)'
              : 'var(--font-sans)',
          backgroundColor: canvasBg,
          color: textPrimary,
        }}
        className={`${
          splitView ? 'shrink-0' : 'mx-auto'
        } rounded-lg shadow-[0_24px_80px_rgba(0,0,0,0.65)] border border-white/10 transition-all duration-200 relative overflow-hidden`}
      >
        {/* 0. GLOBAL PROMO TICKER */}
        {tickerNode?.visible && (
          <div
            data-testid="canvas-promo-ticker"
            onClick={(e) => handleSelectableClick('global-promo-ticker', e, targetDoc)}
            onDoubleClick={(e) =>
              allowInlineAndHandles && startInlineEdit('promo-ticker.text', targetDoc.promoTicker.text, e)
            }
            className={`cursor-pointer ${
              !isPreview && selectedId === 'global-promo-ticker'
                ? 'ring-2 ring-inset ring-violet-400'
                : ''
            }`}
          >
            {editingInlineId === 'promo-ticker.text' && allowInlineAndHandles ? (
              <div
                style={{
                  backgroundColor: targetDoc.promoTicker.bgColor,
                  color: targetDoc.promoTicker.textColor,
                }}
                className="px-4 py-1.5 text-center flex items-center justify-center gap-1.5"
              >
                <input
                  type="text"
                  autoFocus
                  value={inlineDraft}
                  onChange={(e) => setInlineDraft(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={() => commitInlineEdit('promo-ticker.text', inlineDraft)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitInlineEdit('promo-ticker.text', inlineDraft);
                    if (e.key === 'Escape') setEditingInlineId(null);
                  }}
                  aria-label="Edit promo ticker text inline"
                  className="w-full max-w-lg bg-black/30 border border-white/40 rounded px-2 py-0.5 text-center text-[10px] font-semibold uppercase text-white focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="inline-typograf-btn"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setInlineDraft(applyTypograf(inlineDraft));
                  }}
                  title={tr(locale, 'typografBtn')}
                  className="px-1.5 py-0.5 rounded bg-black/40 border border-white/30 text-[10px] font-mono text-white hover:bg-blue-600"
                >
                  ¶
                </button>
              </div>
            ) : tickerPlugin ? (
              <PluginSandboxRenderer
                plugin={tickerPlugin}
                props={getEffectiveNodePluginProps(targetDoc, 'global-promo-ticker', tickerPlugin)}
                onOpenIde={() => onOpenPluginIde(tickerPlugin.id, 'global-promo-ticker')}
                onSelectNode={() => !isPreview && onSelect('global-promo-ticker')}
              />
            ) : (
              <div
                style={{
                  backgroundColor: targetDoc.promoTicker.bgColor,
                  color: targetDoc.promoTicker.textColor,
                }}
                className="px-4 py-1.5 text-[10px] font-semibold tracking-wider text-center uppercase"
              >
                {targetDoc.promoTicker.text}
              </div>
            )}
          </div>
        )}

        {/* 1. STOREFRONT HEADER (Global) */}
        {headerNode?.visible && (
          <div
            onClick={(e) => handleSelectableClick('global-header', e, targetDoc)}
            style={{
              backgroundColor: surfaceBg,
              borderColor: borderCol,
              color: textPrimary,
            }}
            className={`relative border-b px-5 py-3.5 flex items-center justify-between gap-4 ${
              targetDoc.header.sticky ? 'sticky top-0 z-20' : ''
            } ${
              !isPreview && selectedId === 'global-header'
                ? 'ring-2 ring-inset ring-violet-500'
                : !isPreview
                  ? 'hover:ring-1 hover:ring-inset hover:ring-violet-400/50 cursor-pointer'
                  : ''
            }`}
          >
            {!isPreview && selectedId === 'global-header' && (
              <span className="absolute top-1 left-2 px-1.5 py-0.5 bg-violet-600 text-white text-[10px] font-medium rounded z-20">
                Global · Header
              </span>
            )}

            {editingInlineId === 'header.brandName' && allowInlineAndHandles ? (
              <input
                type="text"
                autoFocus
                data-testid="inline-edit-header-brand"
                value={inlineDraft}
                onChange={(e) => setInlineDraft(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onBlur={() => commitInlineEdit('header.brandName', inlineDraft)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitInlineEdit('header.brandName', inlineDraft);
                  if (e.key === 'Escape') setEditingInlineId(null);
                }}
                aria-label="Edit brand name inline"
                className="bg-white text-zinc-950 border-2 border-blue-500 rounded px-2 py-0.5 font-display font-bold text-base focus:outline-none w-44"
              />
            ) : (
              <button
                type="button"
                data-testid="header-brand-text"
                onDoubleClick={(e) =>
                  allowInlineAndHandles && startInlineEdit('header.brandName', targetDoc.header.brandName, e)
                }
                title={!isPreview ? tr(locale, 'inlineEditHint') : undefined}
                onClick={(e) => {
                  if (isPreview) {
                    e.stopPropagation();
                    onPageChange('home');
                  }
                }}
                style={{ color: textPrimary }}
                className="font-display font-bold text-lg tracking-tight whitespace-nowrap shrink-0 text-left"
              >
                {targetDoc.header.brandName}
              </button>
            )}

            {bp !== 'mobile' && (
              <nav aria-label="Store navigation" className="flex items-center gap-5 text-xs font-medium">
                {targetDoc.header.navLinks.map((link, linkIdx) =>
                  editingInlineId === `header.navLink:${linkIdx}` && allowInlineAndHandles ? (
                    <input
                      key={linkIdx}
                      type="text"
                      autoFocus
                      value={inlineDraft}
                      onChange={(e) => setInlineDraft(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      onBlur={() => commitInlineEdit(`header.navLink:${linkIdx}`, inlineDraft)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitInlineEdit(`header.navLink:${linkIdx}`, inlineDraft);
                        if (e.key === 'Escape') setEditingInlineId(null);
                      }}
                      className="w-24 bg-white text-zinc-950 border-2 border-blue-500 rounded px-1.5 py-0.5 text-xs focus:outline-none"
                    />
                  ) : (
                    <button
                      key={`${link}-${linkIdx}`}
                      type="button"
                      onDoubleClick={(e) =>
                        allowInlineAndHandles && startInlineEdit(`header.navLink:${linkIdx}`, link, e)
                      }
                      title={!isPreview ? tr(locale, 'inlineEditHint') : undefined}
                      onClick={(e) => {
                        if (isPreview) {
                          e.stopPropagation();
                          const trimmed = link.trim();
                          if (trimmed.startsWith('#')) {
                            const targetEl = document.getElementById(trimmed.slice(1));
                            if (targetEl) {
                              targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              return;
                            }
                          }
                          const normalized = trimmed.replace(/^\//, '').toLowerCase();
                          const customPageMatch = Object.values(targetDoc.pages ?? {}).find(
                            (p) =>
                              !p.isSystemTemplate &&
                              (p.slug.toLowerCase() === normalized ||
                                p.title.toLowerCase() === normalized),
                          );
                          if (customPageMatch) {
                            onPageChange(customPageMatch.id);
                            return;
                          }
                          onPageChange('home');
                          if (dynamicCategories.includes(link)) {
                            setCategoryFilter(link);
                          } else {
                            setCategoryFilter('All');
                          }
                        }
                      }}
                      style={{ color: textMuted }}
                      className="hover:opacity-80 transition-opacity whitespace-nowrap"
                    >
                      {link}
                    </button>
                  ),
                )}
              </nav>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {targetDoc.header.showSearch && (
                <button
                  type="button"
                  aria-label="Search store"
                  onClick={(e) => {
                    if (isPreview) {
                      e.stopPropagation();
                      onPageChange('home');
                      setTimeout(() => {
                        catalogSectionRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                        catalogSearchRef.current?.focus();
                      }, 60);
                    }
                  }}
                  style={{ color: textPrimary }}
                  className="p-1.5 rounded-md hover:bg-black/5"
                >
                  <Search className="w-4 h-4" />
                </button>
              )}
              {targetDoc.header.showWishlist && (
                <button
                  type="button"
                  aria-label="Wishlist"
                  data-testid="header-wishlist-btn"
                  onClick={(e) => {
                    if (isPreview) {
                      e.stopPropagation();
                      onPageChange('home');
                      setShowWishlistOnly((prev) => !prev);
                    }
                  }}
                  style={{ color: isPreview && showWishlistOnly ? undefined : textPrimary }}
                  className={`relative p-1.5 rounded-md flex items-center gap-1 transition-colors ${
                    isPreview && showWishlistOnly
                      ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-300'
                      : 'hover:bg-black/5'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isPreview && showWishlistOnly ? 'fill-rose-500 text-rose-500' : ''
                    }`}
                  />
                  {wishlist.length > 0 && (
                    <span
                      data-testid="wishlist-count-badge"
                      className="min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono tabular-nums flex items-center justify-center"
                    >
                      {wishlist.length}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                aria-label="Open shopping bag"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isPreview) {
                    onSetCartOpen(true);
                  } else {
                    onSelect('global-cart-drawer');
                  }
                }}
                style={{ color: textPrimary }}
                className="relative p-1.5 rounded-md hover:bg-black/5 flex items-center gap-1"
              >
                <ShoppingBag className="w-4 h-4" />
                {cartSummary.itemCount > 0 && (
                  <span
                    style={{
                      backgroundColor: targetDoc.themeTokens.primaryAction,
                      color: targetDoc.themeTokens.primaryActionText || '#FFFFFF',
                    }}
                    className="min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono tabular-nums flex items-center justify-center"
                  >
                    {cartSummary.itemCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}

        {/* PAGE CONTENT: HOME vs PDP vs CHECKOUT */}
        {activePage === 'pdp' ? (
          <section
            data-testid="storefront-pdp-page"
            onClick={(e) => {
              if (!isPreview) {
                e.stopPropagation();
                onSelect('pdp-template');
              }
            }}
            className={`p-6 space-y-6 ${
              !isPreview && selectedId === 'pdp-template'
                ? 'ring-2 ring-inset ring-blue-500'
                : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPageChange('home');
                  onSelect('page-grid');
                }}
                style={{ color: textMuted }}
                className="inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-80"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{tr(locale, 'backToCatalog')}</span>
              </button>
              <span style={{ color: textMuted }} className="font-mono text-[11px]">{pdpSku.sku}</span>
            </div>

            <div
              className={`grid gap-6 ${
                bp === 'mobile'
                  ? 'grid-cols-1'
                  : targetDoc.pdp.layoutVariant === 'split'
                    ? 'grid-cols-2'
                    : 'grid-cols-12'
              }`}
            >
              <div
                style={{
                  backgroundColor: isDarkTheme ? '#1C1D24' : '#F4F4F5',
                  borderColor: borderCol,
                }}
                className={`relative ${
                  bp === 'mobile'
                    ? ''
                    : targetDoc.pdp.layoutVariant === 'split'
                      ? ''
                      : 'col-span-7'
                } rounded-xl border p-8 flex items-center justify-center min-h-[260px]`}
              >
                <button
                  type="button"
                  aria-label={`Toggle wishlist for ${pdpSku.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWishlist(pdpSku.id);
                  }}
                  className="absolute top-3 right-3 p-2 rounded-full bg-white/90 border border-zinc-200 shadow-sm hover:scale-105 transition-transform"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      wishlist.includes(pdpSku.id)
                        ? 'fill-rose-500 text-rose-500'
                        : 'text-zinc-600'
                    }`}
                  />
                </button>
                {pdpSku.customImageUrl ? (
                  <img
                    src={pdpSku.customImageUrl}
                    alt={pdpSku.title}
                    referrerPolicy="no-referrer"
                    className="max-h-56 w-auto object-contain"
                  />
                ) : (
                  <ProductIllustration
                    artworkId={activePdpVariant?.artworkId ?? pdpSku.artworkId}
                    className="h-52 w-auto"
                  />
                )}
              </div>

              <div
                className={`${
                  bp === 'mobile'
                    ? ''
                    : targetDoc.pdp.layoutVariant === 'split'
                      ? ''
                      : 'col-span-5'
                } flex flex-col justify-between space-y-4`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: textMuted }} className="font-medium">{pdpSku.category}</span>
                    {targetDoc.pdp.showStockStatus && (
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          pdpSku.stock === 0
                            ? 'text-rose-500'
                            : pdpSku.stock < 10
                              ? 'text-amber-500'
                              : 'text-emerald-500'
                        }`}
                      >
                        {pdpSku.stock === 0
                          ? locale === 'ru'
                            ? 'Нет в наличии'
                            : 'Out of Stock'
                          : locale === 'ru'
                            ? `${pdpSku.stock} в наличии`
                            : `${pdpSku.stock} in stock`}
                      </span>
                    )}
                  </div>

                  <h1 style={{ color: textPrimary }} className="font-display text-2xl font-bold tracking-tight">
                    {pdpSku.title}
                  </h1>

                  <div className="flex items-baseline gap-2.5">
                    <span style={{ color: textPrimary }} className="text-xl font-bold font-mono tabular-nums">
                      ${pdpPrice.toFixed(2)}
                    </span>
                    {pdpSku.compareAtPrice && (
                      <span style={{ color: textMuted }} className="text-sm line-through font-mono tabular-nums opacity-75">
                        ${pdpSku.compareAtPrice.toFixed(2)}
                      </span>
                    )}
                  </div>

                  {targetDoc.pdp.showVariants && pdpSku.variants && pdpSku.variants.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div style={{ color: textMuted }} className="text-xs font-medium">
                        Colorway: <span style={{ color: textPrimary }}>{activePdpVariant?.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {pdpSku.variants.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPdpSelectedVariantId(v.id);
                              if (isPreview) {
                                eventLogger.info('PreviewPDP', `Switched colorway to "${v.name}" on ${pdpSku.title}`, {
                                  skuId: pdpSku.id,
                                  variantId: v.id,
                                  variantName: v.name,
                                });
                              }
                            }}
                            style={{ backgroundColor: v.colorHex }}
                            aria-label={`Select PDP variant ${v.name}`}
                            className={`w-6 h-6 rounded-full border ${
                              activePdpVariant?.id === v.id
                                ? 'ring-2 ring-zinc-900 ring-offset-2 border-white'
                                : 'border-zinc-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: textMuted }} className="font-medium">Select Size</span>
                      {targetDoc.pdp.showSizeGuide && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPdpSizeGuideOpen((o) => !o);
                          }}
                          className="text-blue-500 hover:underline font-medium"
                        >
                          {tr(locale, 'sizeGuide')}
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {pdpSku.sizes.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPdpSelectedSize(sz);
                            if (isPreview) {
                              eventLogger.info('PreviewPDP', `Selected size ${sz} on ${pdpSku.title}`, {
                                skuId: pdpSku.id,
                                size: sz,
                              });
                            }
                          }}
                          style={
                            activePdpSize === sz
                              ? {
                                  backgroundColor: targetDoc.themeTokens.primaryAction,
                                  color: targetDoc.themeTokens.primaryActionText || '#FFFFFF',
                                  borderColor: targetDoc.themeTokens.primaryAction,
                                }
                              : {
                                  backgroundColor: surfaceBg,
                                  color: textPrimary,
                                  borderColor: borderCol,
                                }
                          }
                          className="py-2 rounded border text-xs font-mono transition-colors hover:opacity-90"
                        >
                          {sz}
                        </button>
                      ))}
                    </div>

                    {targetDoc.pdp.showSizeGuide && pdpSizeGuideOpen && (
                      <div
                        style={{
                          backgroundColor: surfaceBg,
                          borderColor: borderCol,
                          color: textMuted,
                        }}
                        className="mt-2 p-2.5 rounded border text-[11px] font-mono"
                      >
                        {pdpSku.category === 'Sneakers'
                          ? 'EU 40 (25.5cm) · EU 41 (26.2cm) · EU 42 (27.0cm) · EU 43 (27.8cm) · EU 44 (28.5cm)'
                          : 'S (Chest 54cm) · M (Chest 57cm) · L (Chest 60cm) · XL (Chest 63cm)'}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={pdpSku.stock === 0}
                  style={{ backgroundColor: targetDoc.themeTokens.primaryAction }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (pdpSku.stock > 0) {
                      onAddToCart(pdpSku, activePdpSize, activePdpVariant?.id);
                      onSetCartOpen(true);
                    }
                  }}
                  className="w-full py-3 rounded-lg text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40"
                >
                  {pdpSku.stock === 0 ? 'Sold Out' : targetDoc.pdp.ctaLabel}
                </button>
              </div>
            </div>

            {targetDoc.pdp.showCrossSell && (
              <div style={{ borderColor: borderCol }} className="pt-4 border-t">
                <h2 style={{ color: textPrimary }} className="text-xs font-bold mb-3">Related Drops</h2>
                <div className="grid grid-cols-3 gap-3">
                  {catalog
                    .filter((s) => s.id !== pdpSku.id && s.stock > 0)
                    .slice(0, 3)
                    .map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPdpSku(rel.id);
                          setPdpSelectedSize(null);
                          setPdpSelectedVariantId(null);
                        }}
                        style={{
                          backgroundColor: surfaceBg,
                          borderColor: borderCol,
                        }}
                        className="p-2.5 rounded-lg border hover:opacity-90 text-left flex items-center gap-2.5"
                      >
                        <div className="w-11 h-11 rounded bg-white border border-zinc-200 p-1 flex items-center justify-center shrink-0">
                          <ProductIllustration artworkId={rel.artworkId} />
                        </div>
                        <div className="min-w-0">
                          <div style={{ color: textPrimary }} className="text-xs font-semibold truncate">
                            {rel.title}
                          </div>
                          <div style={{ color: textMuted }} className="text-[11px] font-mono tabular-nums">
                            ${rel.price.toFixed(2)}
                          </div>
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </section>
        ) : activePage === 'checkout' ? (
          <section
            data-testid="storefront-checkout-page"
            onClick={(e) => {
              if (!isPreview) {
                e.stopPropagation();
                onSelect('checkout-template');
              }
            }}
            className={`p-6 space-y-5 ${
              !isPreview && selectedId === 'checkout-template'
                ? 'ring-2 ring-inset ring-emerald-500'
                : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h1 style={{ color: textPrimary }} className="font-display text-xl font-bold">
                  {targetDoc.checkout.title}
                </h1>
                <p style={{ color: textMuted }} className="text-xs">
                  {targetDoc.header.brandName} · Secured Headless Checkout Flow
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPageChange('home');
                  onSelect('page-grid');
                }}
                style={{ color: textMuted }}
                className="text-xs hover:opacity-80 inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{tr(locale, 'backToCatalog')}</span>
              </button>
            </div>

            {checkoutDone ? (
              <div
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                className="py-12 text-center rounded-xl border space-y-3"
                data-testid="checkout-confirmed-box"
              >
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <div style={{ color: textPrimary }} className="text-base font-bold">
                  {locale === 'ru'
                    ? `Заказ ${lastOrderSummary?.orderId || '#1049'} подтверждён`
                    : `Order ${lastOrderSummary?.orderId || '#1049'} Confirmed`}
                </div>
                <p style={{ color: textMuted }} className="text-xs max-w-sm mx-auto">
                  {locale === 'ru'
                    ? `Оплата (${lastOrderSummary?.gateway || 'ЮKassa'}) · Доставка (${lastOrderSummary?.delivery || 'free-threshold'}). Чек отправлен на ${checkoutForm.email}.`
                    : `Paid via ${lastOrderSummary?.gateway || 'yookassa'} · Delivery (${lastOrderSummary?.delivery || 'free-threshold'}). Confirmation sent to ${checkoutForm.email}.`}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCheckoutDone(false);
                    onPageChange('home');
                  }}
                  style={{
                    backgroundColor: targetDoc.themeTokens.primaryAction,
                    color: targetDoc.themeTokens.primaryActionText || '#FFFFFF',
                  }}
                  className="px-4 py-2 rounded-md text-xs font-semibold"
                >
                  {locale === 'ru' ? 'Вернуться на витрину' : 'Return to Storefront'}
                </button>
              </div>
            ) : (() => {
              const activeDelivery: DeliveryMethodId =
                checkoutDeliveryOverride ?? targetDoc.checkout.deliveryMethod ?? 'free-threshold';
              const activeGateway: PaymentGatewayId =
                checkoutGatewayOverride ?? targetDoc.checkout.paymentGateway ?? 'yookassa';
              const activePickup =
                checkoutPickupOverride ??
                targetDoc.checkout.selectedPickupPoint ??
                'ПВЗ №142 · Тверская ул., 18';
              const baseShippingCost = targetDoc.checkout.deliveryFixedCost ?? 12;
              const freeThreshold =
                targetDoc.checkout.freeDeliveryThreshold ??
                targetDoc.cartDrawer.freeShippingThreshold ??
                150;
              const shippingCost =
                cart.length === 0
                  ? 0
                  : activeDelivery === 'fixed'
                    ? baseShippingCost
                    : activeDelivery === 'cdek' || activeDelivery === 'boxberry'
                      ? cartSummary.finalTotal >= freeThreshold
                        ? 0
                        : Math.min(baseShippingCost, 6)
                      : cartSummary.finalTotal >= freeThreshold
                        ? 0
                        : baseShippingCost;
              const grandTotal = cartSummary.finalTotal + shippingCost;
              const gatewayLabelMap: Record<PaymentGatewayId, string> = {
                yookassa: 'ЮKassa',
                tinkoff: 'Тинькофф Касса',
                cloudpayments: 'CloudPayments',
                stripe: 'Stripe',
              };
              const pvzPresets = [
                'ПВЗ №142 · Тверская ул., 18',
                'ПВЗ №308 · Невский пр., 55',
                'ПВЗ №081 · ул. Ленина, 42',
              ];

              return (
              <div className={`grid gap-6 ${bp === 'mobile' ? 'grid-cols-1' : 'grid-cols-12'}`}>
                <div className={`${bp === 'mobile' ? '' : 'col-span-7'} space-y-4`}>
                  {targetDoc.checkout.showExpressPay && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={(e) => e.stopPropagation()}
                        className="py-2 rounded-lg bg-zinc-950 text-white border border-white/15 text-xs font-semibold"
                      >
                        Apple Pay
                      </button>
                      <button
                        type="button"
                        onClick={(e) => e.stopPropagation()}
                        className="py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                      >
                        Shop Pay
                      </button>
                    </div>
                  )}

                  <div
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-4 rounded-xl border space-y-3"
                  >
                    <div style={{ color: textPrimary }} className="text-xs font-semibold">
                      {locale === 'ru' ? 'Контактные данные' : 'Contact & Shipping'}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={checkoutForm.fullName}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setCheckoutForm((f) => ({ ...f, fullName: e.target.value }))
                        }
                        placeholder="Full name"
                        className="min-w-0 w-full px-3 py-2 rounded-md border border-zinc-300 bg-white text-xs text-zinc-900"
                      />
                      <input
                        type="email"
                        value={checkoutForm.email}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setCheckoutForm((f) => ({ ...f, email: e.target.value }))
                        }
                        placeholder="Email"
                        className="min-w-0 w-full px-3 py-2 rounded-md border border-zinc-300 bg-white text-xs text-zinc-900"
                      />
                    </div>
                    {targetDoc.checkout.requirePhone && (
                      <input
                        type="tel"
                        value={checkoutForm.phone}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setCheckoutForm((f) => ({ ...f, phone: e.target.value }))
                        }
                        placeholder="Phone number"
                        className="w-full px-3 py-2 rounded-md border border-zinc-300 bg-white text-xs text-zinc-900"
                      />
                    )}
                    <input
                      type="text"
                      value={checkoutForm.address}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        setCheckoutForm((f) => ({ ...f, address: e.target.value }))
                      }
                      placeholder="Street address, city"
                      className="w-full px-3 py-2 rounded-md border border-zinc-300 bg-white text-xs text-zinc-900"
                    />
                  </div>

                  {/* Delivery Method & PVZ Selection */}
                  <div
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-4 rounded-xl border space-y-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div style={{ color: textPrimary }} className="text-xs font-semibold flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-blue-500" />
                      <span>{tr(locale, 'deliveryMethodLabel')}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {(
                        [
                          { id: 'free-threshold', label: locale === 'ru' ? `Курьер (от $${freeThreshold} беспл.)` : `Standard (Free $${freeThreshold}+)` },
                          { id: 'fixed', label: locale === 'ru' ? `Курьер ($${baseShippingCost})` : `Fixed Express ($${baseShippingCost})` },
                          { id: 'cdek', label: locale === 'ru' ? 'СДЭК · ПВЗ ($6)' : 'CDEK Pickup ($6)' },
                          { id: 'boxberry', label: locale === 'ru' ? 'Boxberry · ПВЗ ($6)' : 'Boxberry Pickup ($6)' },
                        ] as { id: DeliveryMethodId; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`checkout-delivery-${opt.id}`}
                          onClick={() => setCheckoutDeliveryOverride(opt.id)}
                          className={`px-2.5 py-2 rounded-lg border text-left font-medium transition-colors ${
                            activeDelivery === opt.id
                              ? 'border-blue-500 bg-blue-500/10 text-blue-600'
                              : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {(activeDelivery === 'cdek' || activeDelivery === 'boxberry') && (
                      <div className="space-y-1 pt-1">
                        <label className="text-[11px] font-medium text-zinc-500">
                          {tr(locale, 'pickupPointLabel')}
                        </label>
                        <select
                          data-testid="checkout-pvz-select"
                          value={activePickup}
                          onChange={(e) => setCheckoutPickupOverride(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-md border border-zinc-300 bg-white text-xs text-zinc-900"
                        >
                          {pvzPresets.map((pvz) => (
                            <option key={pvz} value={pvz}>
                              {pvz}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Payment Acquiring Gateway Selection */}
                  <div
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-4 rounded-xl border space-y-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div style={{ color: textPrimary }} className="text-xs font-semibold flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{tr(locale, 'paymentGatewayLabel')}</span>
                      </span>
                      {(targetDoc.checkout.paymentTestMode ?? true) && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 text-[10px] font-mono">
                          TEST MODE
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {(['yookassa', 'tinkoff', 'cloudpayments', 'stripe'] as PaymentGatewayId[]).map((gw) => (
                        <button
                          key={gw}
                          type="button"
                          data-testid={`checkout-gateway-${gw}`}
                          onClick={() => setCheckoutGatewayOverride(gw)}
                          className={`px-2 py-2 rounded-lg border text-center font-semibold transition-colors ${
                            activeGateway === gw
                              ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700'
                              : 'border-zinc-300 text-zinc-700 hover:bg-zinc-100'
                          }`}
                        >
                          {gatewayLabelMap[gw]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div
                  style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                  className={`${
                    bp === 'mobile' ? '' : 'col-span-5'
                  } p-4 rounded-xl border space-y-3 h-fit`}
                >
                  <div style={{ color: textPrimary }} className="text-xs font-semibold">
                    {locale === 'ru'
                      ? `Ваш заказ (${cartSummary.itemCount})`
                      : `Order Summary (${cartSummary.itemCount})`}
                  </div>

                  <div className="space-y-1">
                    <div style={{ color: textMuted }} className="flex justify-between text-[11px]">
                      <span>
                        {cartSummary.remainingForFreeShipping === 0
                          ? locale === 'ru'
                            ? 'Бесплатная доставка открыта'
                            : 'Free shipping unlocked'
                          : locale === 'ru'
                            ? `Еще $${cartSummary.remainingForFreeShipping.toFixed(2)} до беспл. доставки`
                            : `$${cartSummary.remainingForFreeShipping.toFixed(2)} to free shipping`}
                      </span>
                      <span className="font-mono">{cartSummary.freeShippingProgress}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-500/20 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${cartSummary.freeShippingProgress}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2 max-h-40 overflow-y-auto" data-testid="checkout-order-summary">
                    {cart.map((item) => {
                      const sku = getSkuById(item.skuId, catalog);
                      const variant = sku.variants?.find((v) => v.id === item.variantId);
                      const unitPrice = sku.price + (variant?.priceDelta ?? 0);
                      return (
                        <div
                          key={`${item.skuId}-${item.size}-${item.variantId ?? 'base'}`}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {variant && (
                              <span
                                title={variant.name}
                                style={{ backgroundColor: variant.colorHex }}
                                className="w-2.5 h-2.5 rounded-full border border-zinc-300 shrink-0"
                              />
                            )}
                            <span style={{ color: textMuted }} className="truncate">
                              {item.quantity}× {sku.title} ({item.size}
                              {variant ? ` · ${variant.name}` : ''})
                            </span>
                          </div>
                          <span style={{ color: textPrimary }} className="font-mono tabular-nums font-medium shrink-0">
                            ${(unitPrice * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {targetDoc.checkout.showPromoField && (
                    <div className="flex gap-1.5 min-w-0" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        value={promoCodeInput}
                        onChange={(e) => setPromoCodeInput(e.target.value)}
                        placeholder={locale === 'ru' ? 'Промокод (KINETIC15)' : 'Promo (KINETIC15)'}
                        className="min-w-0 flex-1 px-2.5 py-1.5 rounded border border-zinc-300 bg-white text-xs text-zinc-900"
                      />
                      <button
                        type="button"
                        onClick={() => applyPromoCode(promoCodeInput)}
                        className="shrink-0 px-2.5 py-1.5 rounded bg-zinc-200 hover:bg-zinc-300 text-xs font-medium text-zinc-900"
                      >
                        {locale === 'ru' ? 'Применить' : 'Apply'}
                      </button>
                    </div>
                  )}

                  {cartSummary.appliedPromoLabel && (
                    <div className="flex justify-between text-[11px] text-emerald-500 font-medium">
                      <span>{cartSummary.appliedPromoLabel}</span>
                      <span className="font-mono">-${cartSummary.discountAmount.toFixed(2)}</span>
                    </div>
                  )}

                  <div style={{ color: textMuted }} className="flex justify-between text-xs">
                    <span>{locale === 'ru' ? 'Доставка' : 'Delivery'}</span>
                    <span className="font-mono">
                      {shippingCost === 0 ? (locale === 'ru' ? 'Бесплатно' : 'Free') : `$${shippingCost.toFixed(2)}`}
                    </span>
                  </div>

                  <div style={{ borderColor: borderCol, color: textPrimary }} className="pt-2 border-t flex items-center justify-between text-sm font-bold">
                    <span>{locale === 'ru' ? 'Итого' : 'Total'}</span>
                    <span className="font-mono tabular-nums">${grandTotal.toFixed(2)}</span>
                  </div>

                  <button
                    type="button"
                    data-testid="checkout-complete-order-btn"
                    disabled={cart.length === 0}
                    style={{ backgroundColor: targetDoc.themeTokens.primaryAction }}
                    onClick={(e) => {
                      e.stopPropagation();
                      const orderId = `ORD-${Math.floor(1050 + (Date.now() % 8900))}`;
                      onCompleteOrder?.({
                        orderId,
                        customer: {
                          ...checkoutForm,
                          address:
                            activeDelivery === 'cdek' || activeDelivery === 'boxberry'
                              ? `${activeDelivery.toUpperCase()}: ${activePickup}`
                              : checkoutForm.address,
                        },
                        appliedPromo,
                        paymentGateway: activeGateway,
                        deliveryMethod: activeDelivery,
                        deliveryPointId:
                          activeDelivery === 'cdek' || activeDelivery === 'boxberry'
                            ? activePickup
                            : undefined,
                        shippingCost,
                        finalTotal: grandTotal,
                      });
                      setLastOrderSummary({
                        orderId,
                        gateway: gatewayLabelMap[activeGateway],
                        delivery: activeDelivery,
                      });
                      setCheckoutDone(true);
                      onClearCart();
                    }}
                    className="w-full py-2.5 rounded-lg text-xs font-semibold text-white disabled:opacity-40"
                  >
                    {targetDoc.checkout.ctaLabel} · {gatewayLabelMap[activeGateway]}
                  </button>
                </div>
              </div>
              );
            })()}
          </section>
        ) : (
          /* HOME PAGE CONTENT — Dynamic Section Order (Milestone 1.1 & 1.2) */
          <div
            data-testid="home-sections-container"
            onDragOver={(e) => {
              if (isPreview || !allowInlineAndHandles) return;
              const types = Array.from(e.dataTransfer.types);
              if (
                types.includes('application/x-store-block') ||
                types.includes('application/x-store-plugin') ||
                types.includes('application/x-store-section')
              ) {
                e.preventDefault();
              }
            }}
          >
            {(() => {
              const activePageOrder = getPageOrderForPage(targetDoc, activePage);
              const renderSectionToolbar = (sectionId: string, orderIdx: number) => {
                if (isPreview || !allowInlineAndHandles || selectedId !== sectionId) return null;
                const secPluginId = targetDoc.nodes[sectionId]?.pluginId;
                return (
                  <div
                    data-testid={`section-toolbar-${sectionId}`}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-2 right-5 z-30 flex items-center gap-0.5 rounded-md bg-[#14171D] text-zinc-100 border border-white/15 px-1.5 py-0.5 shadow-lg text-[10px]"
                  >
                    {complexity === 'pro' && secPluginId && (
                      <>
                        <button
                          type="button"
                          title={tr(locale, 'viewSourceCode')}
                          aria-label={`Edit ${sectionId} plugin source`}
                          onClick={() => onOpenPluginIde(secPluginId, sectionId)}
                          className="p-0.5 rounded hover:bg-white/10 text-blue-300 flex items-center gap-0.5 px-1"
                        >
                          <Code2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title={tr(locale, 'forkPluginBtn')}
                          aria-label={`Fork ${sectionId} plugin`}
                          onClick={() => onForkPlugin(secPluginId, sectionId)}
                          className="p-0.5 rounded hover:bg-violet-500/20 text-violet-300 flex items-center gap-0.5 px-1"
                        >
                          <GitFork className="w-3 h-3" />
                        </button>
                        <span className="w-px h-3 bg-white/15 mx-0.5" />
                      </>
                    )}
                    <span
                      className="inline-flex items-center px-1 text-zinc-400 cursor-grab"
                      title={tr(locale, 'dragSection')}
                    >
                      <GripVertical className="w-3 h-3" />
                    </span>
                    <button
                      type="button"
                      aria-label={`Move ${sectionId} up`}
                      title={tr(locale, 'moveSectionUp')}
                      disabled={orderIdx === 0}
                      onClick={() => onMoveSection(sectionId, 'up')}
                      className="p-0.5 rounded hover:bg-white/10 text-zinc-200 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${sectionId} down`}
                      title={tr(locale, 'moveSectionDown')}
                      disabled={orderIdx === activePageOrder.length - 1}
                      onClick={() => onMoveSection(sectionId, 'down')}
                      className="p-0.5 rounded hover:bg-white/10 text-zinc-200 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                );
              };

              const renderSectionDropZone = (slotIdx: number) => {
                if (isPreview || !allowInlineAndHandles) return null;
                const isOver = dragOverSectionSlot === slotIdx;
                const isActive = isOver || draggedSectionId !== null;
                return (
                  <div
                    key={`drop-slot-${slotIdx}`}
                    data-testid={`section-dropzone-${slotIdx}`}
                    onDragOver={(e) => {
                      const types = Array.from(e.dataTransfer.types);
                      if (
                        types.includes('application/x-store-block') ||
                        types.includes('application/x-store-plugin') ||
                        types.includes('application/x-store-section') ||
                        draggedSectionId
                      ) {
                        e.preventDefault();
                        e.stopPropagation();
                        if (dragOverSectionSlot !== slotIdx) setDragOverSectionSlot(slotIdx);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverSectionSlot === slotIdx) setDragOverSectionSlot(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragOverSectionSlot(null);
                      const pluginId = e.dataTransfer.getData('application/x-store-plugin');
                      if (pluginId) {
                        onDropPluginAtSectionIndex(pluginId, slotIdx);
                        setDraggedSectionId(null);
                        return;
                      }
                      const blockId = e.dataTransfer.getData('application/x-store-block');
                      if (blockId) {
                        onDropBlockAtSectionIndex(blockId, slotIdx);
                        setDraggedSectionId(null);
                        return;
                      }
                      const srcSection =
                        e.dataTransfer.getData('application/x-store-section') || draggedSectionId;
                      setDraggedSectionId(null);
                      if (!srcSection) return;
                      const fromIdx = activePageOrder.indexOf(srcSection);
                      if (fromIdx === -1) return;
                      const targetId =
                        slotIdx >= activePageOrder.length
                          ? activePageOrder[activePageOrder.length - 1]
                          : fromIdx < slotIdx
                            ? activePageOrder[Math.max(0, slotIdx - 1)]
                            : activePageOrder[slotIdx];
                      if (targetId && targetId !== srcSection) {
                        onReorderSection(srcSection, targetId);
                      }
                    }}
                    className={`transition-all mx-5 rounded-lg flex items-center justify-center text-[11px] font-medium ${
                      isOver
                        ? 'h-11 my-1.5 border-2 border-dashed border-blue-500 bg-blue-500/20 text-blue-500'
                        : isActive
                          ? 'h-7 my-1 border border-dashed border-blue-400/60 bg-blue-500/10 text-blue-400'
                          : 'h-1.5 my-0 border border-transparent'
                    }`}
                  >
                    {(isOver || isActive) && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-semibold shadow-sm flex items-center gap-1">
                        <span>{isOver ? tr(locale, 'moveHereBadge') : tr(locale, 'dropSectionHere')}</span>
                      </span>
                    )}
                  </div>
                );
              };

              const renderPageSection = (sectionId: string, orderIdx: number) => {
                if (sectionId === 'page-hero' && heroNode?.visible) {
                  return (
                    <section
                      key="page-hero"
                      id="page-hero"
                      data-testid="canvas-section-page-hero"
                      draggable={!isPreview && allowInlineAndHandles && !heroNode.locked}
                      onDragStart={(e) => {
                        if (isPreview || !allowInlineAndHandles) return;
                        setDraggedSectionId('page-hero');
                        e.dataTransfer.setData('application/x-store-section', 'page-hero');
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedSectionId(null);
                        setDragOverSectionSlot(null);
                      }}
                      onClick={(e) => handleSelectableClick('page-hero', e, targetDoc)}
                      className={`relative px-5 pt-5 pb-4 ${motionCls} ${
                        isPreview && highlightedSectionIds.includes('page-hero')
                          ? 'ring-2 ring-inset ring-amber-400 bg-amber-50/30'
                          : !isPreview && selectedId === 'page-hero'
                            ? 'ring-2 ring-inset ring-blue-500'
                            : !isPreview
                              ? 'hover:ring-1 hover:ring-inset hover:ring-blue-400/50 cursor-pointer'
                              : ''
                      }`}
                    >
                      {!isPreview && selectedId === 'page-hero' && (
                        <span className="absolute top-2 left-5 px-1.5 py-0.5 bg-blue-600 text-white text-[10px] font-medium rounded z-20">
                          {tr(locale, 'heroBannerTitle')} ({bp})
                        </span>
                      )}
                      {renderSectionToolbar('page-hero', orderIdx)}

                      <div className={`grid gap-4 ${bp === 'mobile' ? 'grid-cols-1' : 'grid-cols-12'}`}>
                        <div
                          style={{
                            paddingTop: `${resolvedHero.paddingY}px`,
                            paddingBottom: `${resolvedHero.paddingY}px`,
                            background: isDarkTheme
                              ? `linear-gradient(135deg, ${surfaceBg}, ${canvasBg})`
                              : `linear-gradient(135deg, ${surfaceBg}, ${targetDoc.hero.accentCardBg || '#F4F4F5'})`,
                            borderColor: borderCol,
                            borderRadius: `${Math.max(0, radiusPx)}px`,
                          }}
                          className={`relative ${
                            bp === 'mobile' ? 'col-span-1' : 'col-span-8'
                          } border px-6 flex overflow-hidden ${
                            bp === 'mobile' ? 'flex-col gap-4' : 'items-center justify-between gap-4'
                          }`}
                        >
                          {/* Milestone 1.2 Interactive Hero PaddingY Handle */}
                          {allowInlineAndHandles && showGuides && !isPreview && selectedId === 'page-hero' && (
                            <div
                              role="slider"
                              aria-label="Hero padding Y handle"
                              aria-valuenow={resolvedHero.paddingY}
                              onPointerDown={(e) =>
                                beginSpacingDrag(e, 'y', resolvedHero.paddingY, 16, 64, 'hero padY', (py) => {
                                  onUpdateDoc((prev) => {
                                    if (bp === 'desktop') {
                                      return { ...prev, hero: { ...prev.hero, paddingY: py } };
                                    }
                                    return {
                                      ...prev,
                                      hero: {
                                        ...prev.hero,
                                        breakpoints: {
                                          ...prev.hero.breakpoints,
                                          [bp]: { ...prev.hero.breakpoints[bp], paddingY: py },
                                        },
                                      },
                                    };
                                  });
                                })
                              }
                              title="Drag to adjust Hero vertical padding (4px snap)"
                              className="absolute bottom-1 left-1/2 -translate-x-1/2 h-3 px-2 rounded bg-blue-600/90 text-white font-mono text-[9px] flex items-center gap-1 cursor-ns-resize z-30 shadow"
                            >
                              <span>↕ padY {resolvedHero.paddingY}px</span>
                            </div>
                          )}

                          <div
                            className={`max-w-sm ${
                              targetDoc.hero.alignment === 'center'
                                ? 'text-center mx-auto'
                                : targetDoc.hero.alignment === 'right'
                                  ? 'text-right ml-auto'
                                  : 'text-left'
                            }`}
                          >
                            {editingInlineId === 'hero.headline' && allowInlineAndHandles ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  autoFocus
                                  value={inlineDraft}
                                  onChange={(e) => setInlineDraft(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  onBlur={() => commitInlineEdit('hero.headline', inlineDraft)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitInlineEdit('hero.headline', inlineDraft);
                                    if (e.key === 'Escape') setEditingInlineId(null);
                                  }}
                                  aria-label="Edit hero headline inline"
                                  className="w-full bg-white border-2 border-blue-500 rounded px-2 py-1 font-bold text-zinc-950 text-lg focus:outline-none"
                                />
                                <button
                                  type="button"
                                  data-testid="inline-typograf-btn"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInlineDraft(applyTypograf(inlineDraft));
                                  }}
                                  title={tr(locale, 'typografBtn')}
                                  className="px-2 py-1.5 rounded bg-blue-600 text-white text-xs font-mono shrink-0"
                                >
                                  ¶
                                </button>
                              </div>
                            ) : (
                              <h1
                                onDoubleClick={(e) =>
                                  allowInlineAndHandles &&
                                  startInlineEdit('hero.headline', targetDoc.hero.headline, e)
                                }
                                title={!isPreview ? tr(locale, 'inlineEditHint') : undefined}
                                style={{
                                  fontSize: `${resolvedHero.headlineSize}px`,
                                  color: textPrimary,
                                  fontFamily:
                                    targetDoc.themeTokens.fontHeading === 'Outfit'
                                      ? 'var(--font-display)'
                                      : 'var(--font-sans)',
                                }}
                                className="font-bold leading-[1.15] tracking-tight text-balance"
                              >
                                {targetDoc.hero.headline}
                              </h1>
                            )}

                            {editingInlineId === 'hero.subtitle' && allowInlineAndHandles ? (
                              <div className="mt-2 flex items-start gap-1">
                                <textarea
                                  rows={2}
                                  autoFocus
                                  value={inlineDraft}
                                  onChange={(e) => setInlineDraft(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  onBlur={() => commitInlineEdit('hero.subtitle', inlineDraft)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                      e.preventDefault();
                                      commitInlineEdit('hero.subtitle', inlineDraft);
                                    }
                                    if (e.key === 'Escape') setEditingInlineId(null);
                                  }}
                                  aria-label="Edit hero subtitle inline"
                                  className="w-full bg-white border-2 border-blue-500 rounded px-2 py-1 text-xs text-zinc-800 focus:outline-none resize-none"
                                />
                                <button
                                  type="button"
                                  data-testid="inline-typograf-btn"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setInlineDraft(applyTypograf(inlineDraft));
                                  }}
                                  title={tr(locale, 'typografBtn')}
                                  className="px-2 py-1 rounded bg-blue-600 text-white text-xs font-mono shrink-0"
                                >
                                  ¶
                                </button>
                              </div>
                            ) : (
                              <p
                                onDoubleClick={(e) =>
                                  allowInlineAndHandles &&
                                  startInlineEdit('hero.subtitle', targetDoc.hero.subtitle, e)
                                }
                                title={!isPreview ? tr(locale, 'inlineEditHint') : undefined}
                                style={{ color: textMuted }}
                                className="mt-2.5 text-xs sm:text-[13px] leading-relaxed"
                              >
                                {targetDoc.hero.subtitle}
                              </p>
                            )}

                            {editingInlineId === 'hero.ctaLabel' && allowInlineAndHandles ? (
                              <input
                                type="text"
                                autoFocus
                                value={inlineDraft}
                                onChange={(e) => setInlineDraft(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                                onBlur={() => commitInlineEdit('hero.ctaLabel', inlineDraft)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitInlineEdit('hero.ctaLabel', inlineDraft);
                                  if (e.key === 'Escape') setEditingInlineId(null);
                                }}
                                aria-label="Edit hero CTA label inline"
                                className="mt-4 bg-white border-2 border-blue-500 rounded px-3 py-1.5 text-xs font-semibold text-zinc-950 focus:outline-none"
                              />
                            ) : (
                              <button
                                type="button"
                                onDoubleClick={(e) =>
                                  allowInlineAndHandles &&
                                  startInlineEdit('hero.ctaLabel', targetDoc.hero.ctaLabel, e)
                                }
                                onClick={(e) => {
                                  if (isPreview) {
                                    e.stopPropagation();
                                    setCategoryFilter('All');
                                  }
                                }}
                                style={{
                                  backgroundColor: targetDoc.hero.ctaBg || targetDoc.themeTokens.primaryAction,
                                  color: targetDoc.themeTokens.primaryActionText || '#FFFFFF',
                                  borderRadius: `${Math.max(0, Math.min(radiusPx, 12))}px`,
                                }}
                                className="mt-4 px-4 py-2 text-xs font-semibold hover:opacity-90 transition-opacity"
                              >
                                {targetDoc.hero.ctaLabel}
                              </button>
                            )}
                          </div>

                          <div className="w-full sm:w-44 shrink-0">
                            {targetDoc.hero.heroImageUrl ? (
                              <img
                                data-testid="hero-custom-image"
                                src={targetDoc.hero.heroImageUrl}
                                alt={targetDoc.hero.headline}
                                style={{ borderColor: borderCol, borderRadius: `${Math.max(4, radiusPx - 2)}px` }}
                                className="w-full h-36 object-cover border"
                              />
                            ) : (
                              <HeroVisualArtwork />
                            )}
                          </div>
                        </div>

                        {bp !== 'mobile' && (
                          <div
                            style={{
                              backgroundColor: targetDoc.hero.accentCardBg || surfaceBg,
                              borderColor: borderCol,
                              borderRadius: `${Math.max(0, radiusPx)}px`,
                            }}
                            className="col-span-4 border p-4 flex flex-col justify-between overflow-hidden"
                          >
                            <div style={{ color: textMuted }} className="flex items-center justify-between text-[11px] font-medium">
                              <span>{catalog[0]?.category || 'Capsule 04'}</span>
                              <span className="font-mono tabular-nums">{catalog[0]?.sku || '480 GSM'}</span>
                            </div>
                            <div className="flex items-center justify-center gap-1 my-2">
                              {catalog[0]?.customImageUrl ? (
                                <img
                                  src={catalog[0].customImageUrl}
                                  alt={catalog[0].title}
                                  className="h-20 w-28 object-cover rounded-md"
                                />
                              ) : (
                                <>
                                  <div className="w-20 h-20">
                                    <ProductIllustration artworkId={catalog[0]?.artworkId || 'hoodie-obsidian'} />
                                  </div>
                                  <div className="w-20 h-20 -ml-5">
                                    <ProductIllustration artworkId={catalog[1]?.artworkId || 'hoodie-sand'} />
                                  </div>
                                </>
                              )}
                            </div>
                            <div className="flex items-center justify-between">
                              <span style={{ color: textPrimary }} className="text-xs font-semibold truncate">
                                {catalog[0]?.title || 'Heavyweight Fleece'}
                              </span>
                              <span style={{ color: textMuted }} className="text-xs font-mono tabular-nums shrink-0 ml-1">
                                ${catalog[0]?.price?.toFixed(0) ?? 74}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </section>
                  );
                }

                if (sectionId === 'page-trust-badges' && trustNode?.visible) {
                  return (
                    <section
                      key="page-trust-badges"
                      data-testid="canvas-section-page-trust-badges"
                      draggable={!isPreview && allowInlineAndHandles && !trustNode.locked}
                      onDragStart={(e) => {
                        if (isPreview || !allowInlineAndHandles) return;
                        setDraggedSectionId('page-trust-badges');
                        e.dataTransfer.setData('application/x-store-section', 'page-trust-badges');
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedSectionId(null);
                        setDragOverSectionSlot(null);
                      }}
                      onClick={(e) => handleSelectableClick('page-trust-badges', e, targetDoc)}
                      className={`relative mx-5 my-2 rounded-lg ${
                        isPreview && highlightedSectionIds.includes('page-trust-badges')
                          ? 'ring-2 ring-amber-400'
                          : !isPreview && selectedId === 'page-trust-badges'
                            ? 'ring-2 ring-blue-500'
                            : !isPreview
                              ? 'hover:ring-1 hover:ring-blue-400/50 cursor-pointer'
                              : ''
                      }`}
                    >
                      {renderSectionToolbar('page-trust-badges', orderIdx)}
                      {trustPlugin ? (
                        <PluginSandboxRenderer
                          plugin={trustPlugin}
                          props={getEffectiveNodePluginProps(targetDoc, 'page-trust-badges', trustPlugin)}
                          onOpenIde={() => onOpenPluginIde(trustPlugin.id, 'page-trust-badges')}
                          onSelectNode={() => !isPreview && onSelect('page-trust-badges')}
                        />
                      ) : (
                        <div
                          style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                          className={`rounded-lg border px-4 py-3 grid gap-3 ${
                            bp === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'
                          }`}
                        >
                          {targetDoc.trustBadges.items.map((item, idx) => (
                            <div key={item.id} className="flex items-center gap-2.5">
                              <div
                                style={{ backgroundColor: canvasBg, borderColor: borderCol, color: textPrimary }}
                                className="w-7 h-7 rounded-md border flex items-center justify-center shrink-0"
                              >
                                {idx === 0 ? (
                                  <Truck className="w-3.5 h-3.5" />
                                ) : idx === 1 ? (
                                  <RotateCcw className="w-3.5 h-3.5" />
                                ) : (
                                  <ShieldCheck className="w-3.5 h-3.5" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div style={{ color: textPrimary }} className="text-xs font-semibold truncate">
                                  {item.title}
                                </div>
                                <div style={{ color: textMuted }} className="text-[11px] truncate">
                                  {item.subtitle}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  );
                }

                if (sectionId === 'page-featured-collection' && featuredNode?.visible) {
                  return (
                    <section
                      key="page-featured-collection"
                      data-testid="canvas-section-page-featured-collection"
                      draggable={!isPreview && allowInlineAndHandles && !featuredNode.locked}
                      onDragStart={(e) => {
                        if (isPreview || !allowInlineAndHandles) return;
                        setDraggedSectionId('page-featured-collection');
                        e.dataTransfer.setData('application/x-store-section', 'page-featured-collection');
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedSectionId(null);
                        setDragOverSectionSlot(null);
                      }}
                      onClick={(e) => handleSelectableClick('page-featured-collection', e, targetDoc)}
                      style={{ backgroundColor: surfaceBg, borderColor: borderCol, borderRadius: `${radiusPx}px` }}
                      className={`relative mx-5 my-2 border p-4 ${motionCls} ${
                        isPreview && highlightedSectionIds.includes('page-featured-collection')
                          ? 'ring-2 ring-amber-400'
                          : !isPreview && selectedId === 'page-featured-collection'
                            ? 'ring-2 ring-blue-500'
                            : !isPreview
                              ? 'hover:border-blue-300 cursor-pointer'
                              : ''
                      }`}
                    >
                      {renderSectionToolbar('page-featured-collection', orderIdx)}
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <h2 style={{ color: textPrimary }} className="font-display text-sm font-bold">
                            {targetDoc.featuredCollection.title}
                          </h2>
                          <p style={{ color: textMuted }} className="text-[11px]">
                            {targetDoc.featuredCollection.subtitle}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                          {locale === 'ru' ? 'Закрепленная капсула' : 'Pinned Capsule'}
                        </span>
                      </div>
                      <div className={`grid gap-3 ${bp === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'}`}>
                        {targetDoc.featuredCollection.pinnedSkuIds.map((sid) => {
                          const sku = getSkuById(sid, catalog);
                          return (
                            <div
                              key={sid}
                              style={{ backgroundColor: canvasBg, borderColor: borderCol }}
                              className="border rounded-md p-2.5 flex items-center gap-3"
                            >
                              <div className="w-12 h-12 rounded bg-zinc-100 flex items-center justify-center p-1 shrink-0">
                                <ProductIllustration artworkId={sku.artworkId} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div style={{ color: textPrimary }} className="text-xs font-semibold truncate">
                                  {sku.title}
                                </div>
                                <div style={{ color: textMuted }} className="text-[11px] font-mono tabular-nums">
                                  ${sku.price.toFixed(2)}
                                </div>
                              </div>
                              {isPreview && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onAddToCart(sku, sku.sizes[0]);
                                    onSetCartOpen(true);
                                  }}
                                  className="px-2 py-1 rounded bg-zinc-900 text-white text-[10px] font-semibold"
                                >
                                  {tr(locale, 'addBtn')}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                }

                if (sectionId === 'page-catalog' && catalogNode?.visible) {
                  return (
                    <section
                      key="page-catalog"
                      ref={isSecondaryFrame ? undefined : catalogSectionRef}
                      data-testid="canvas-section-page-catalog"
                      draggable={!isPreview && allowInlineAndHandles && !catalogNode.locked}
                      onDragStart={(e) => {
                        if (isPreview || !allowInlineAndHandles) return;
                        setDraggedSectionId('page-catalog');
                        e.dataTransfer.setData('application/x-store-section', 'page-catalog');
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedSectionId(null);
                        setDragOverSectionSlot(null);
                      }}
                      onClick={(e) => handleSelectableClick('page-catalog', e, targetDoc)}
                      className={`relative ${
                        isPreview && highlightedSectionIds.includes('page-catalog')
                          ? 'ring-2 ring-inset ring-amber-400'
                          : !isPreview && selectedId === 'page-catalog'
                            ? 'ring-2 ring-inset ring-emerald-500'
                            : ''
                      }`}
                    >
                      {renderSectionToolbar('page-catalog', orderIdx)}
                      {/* Filters Bar */}
                      {filtersNode?.visible && (
                        <div
                          onClick={(e) => handleSelectableClick('page-filters', e, targetDoc)}
                          style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                          className={`px-5 py-3 border-y flex flex-wrap items-center justify-between gap-3 ${
                            !isPreview && selectedId === 'page-filters'
                              ? 'ring-2 ring-inset ring-blue-500'
                              : !isPreview
                                ? 'hover:opacity-95 cursor-pointer'
                                : ''
                          }`}
                        >
                          <div
                            style={{
                              borderColor: borderCol,
                              backgroundColor: targetDoc.filters.styleVariant === 'underline' ? 'transparent' : canvasBg,
                            }}
                            className={
                              targetDoc.filters.styleVariant === 'underline'
                                ? 'flex items-center gap-4 border-b overflow-x-auto'
                                : 'flex items-center gap-1 p-1 rounded-lg border overflow-x-auto'
                            }
                          >
                            {filterTabs.map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCategoryFilter(cat);
                                }}
                                style={{
                                  color: activeFilterValue === cat ? textPrimary : textMuted,
                                  backgroundColor:
                                    targetDoc.filters.styleVariant !== 'underline' && activeFilterValue === cat
                                      ? surfaceBg
                                      : 'transparent',
                                  borderColor:
                                    targetDoc.filters.styleVariant === 'underline' && activeFilterValue === cat
                                      ? textPrimary
                                      : 'transparent',
                                }}
                                className={
                                  targetDoc.filters.styleVariant === 'underline'
                                    ? 'pb-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap'
                                    : 'px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shadow-xs'
                                }
                              >
                                {locale === 'ru'
                                  ? cat === 'All'
                                    ? 'Все'
                                    : cat === 'Sneakers'
                                      ? 'Кроссовки'
                                      : cat === 'Hoodies'
                                        ? 'Худи'
                                        : cat === 'Sale'
                                          ? 'Скидки'
                                          : cat
                                  : cat === 'Sale'
                                    ? 'On Sale'
                                    : cat}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-2">
                            {targetDoc.filters.showSearchInput && (
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                  ref={isSecondaryFrame ? undefined : catalogSearchRef}
                                  type="text"
                                  value={searchQuery}
                                  onChange={(e) => setSearchQuery(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  placeholder={locale === 'ru' ? 'Поиск товаров...' : 'Search catalog...'}
                                  aria-label="Search catalog products"
                                  style={{ backgroundColor: canvasBg, borderColor: borderCol, color: textPrimary }}
                                  className="pl-8 pr-3 py-1.5 text-xs rounded-md border placeholder:text-zinc-400 focus:outline-none w-36"
                                />
                              </div>
                            )}
                            {targetDoc.filters.showSortSelect && (
                              <select
                                value={sortBy}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                                aria-label="Sort catalog"
                                style={{ backgroundColor: canvasBg, borderColor: borderCol, color: textPrimary }}
                                className="px-2.5 py-1.5 text-xs rounded-md border focus:outline-none"
                              >
                                <option value="featured">{locale === 'ru' ? 'Популярные' : 'Featured'}</option>
                                <option value="price-asc">{locale === 'ru' ? 'Цена: по возр.' : 'Price: Low to High'}</option>
                                <option value="price-desc">{locale === 'ru' ? 'Цена: по убыв.' : 'Price: High to Low'}</option>
                                <option value="atc">{locale === 'ru' ? 'Топ конверсия' : 'Top Converting'}</option>
                              </select>
                            )}
                          </div>
                        </div>
                      )}

                {/* ITEM GRID */}
                {gridNode?.visible && (
                  <div
                    onClick={(e) => handleSelectableClick('page-grid', e, targetDoc)}
                    onDragOver={(e) => {
                      if (isPreview) return;
                      e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (isPreview) return;
                      const skuId = e.dataTransfer.getData('application/store-sku-id');
                      if (skuId) {
                        e.preventDefault();
                        e.stopPropagation();
                        onDropSkuAtCard(skuId);
                      }
                    }}
                    style={{
                      paddingLeft: `${resolvedGrid.paddingX}px`,
                      paddingRight: `${resolvedGrid.paddingX}px`,
                      paddingTop: `${resolvedGrid.paddingY}px`,
                      paddingBottom: `${resolvedGrid.paddingY}px`,
                    }}
                    className={`relative ${
                      !isPreview && selectedId === 'page-grid'
                        ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/20'
                        : ''
                    }`}
                  >
                    {/* Milestone 1.2: Visual Interactive Spacing Handles on Item Grid */}
                    {allowInlineAndHandles && showGuides && !isPreview && selectedId === 'page-grid' && (
                      <>
                        {/* Padding Y Drag Handle */}
                        <div
                          role="slider"
                          aria-label="Grid vertical padding handle"
                          aria-valuenow={resolvedGrid.paddingY}
                          onPointerDown={(e) =>
                            beginSpacingDrag(e, 'y', resolvedGrid.paddingY, 8, 64, 'padY', (py) => {
                              onUpdateDoc((prev) => {
                                if (bp === 'desktop') {
                                  return { ...prev, grid: { ...prev.grid, paddingY: py } };
                                }
                                return {
                                  ...prev,
                                  grid: {
                                    ...prev.grid,
                                    breakpoints: {
                                      ...prev.grid.breakpoints,
                                      [bp]: { ...prev.grid.breakpoints[bp], paddingY: py },
                                    },
                                  },
                                };
                              });
                            })
                          }
                          title="Drag to adjust grid vertical padding (4px snap)"
                          className="absolute top-1 left-1/2 -translate-x-1/2 h-4 px-2 rounded bg-blue-600 text-white font-mono text-[9px] flex items-center cursor-ns-resize z-30 shadow"
                        >
                          ↕ padY {resolvedGrid.paddingY}px
                        </div>

                        {/* Padding X Drag Handle */}
                        <div
                          role="slider"
                          aria-label="Grid horizontal padding handle"
                          aria-valuenow={resolvedGrid.paddingX}
                          onPointerDown={(e) =>
                            beginSpacingDrag(e, 'x', resolvedGrid.paddingX, 8, 64, 'padX', (px) => {
                              onUpdateDoc((prev) => {
                                if (bp === 'desktop') {
                                  return { ...prev, grid: { ...prev.grid, paddingX: px } };
                                }
                                return {
                                  ...prev,
                                  grid: {
                                    ...prev.grid,
                                    breakpoints: {
                                      ...prev.grid.breakpoints,
                                      [bp]: { ...prev.grid.breakpoints[bp], paddingX: px },
                                    },
                                  },
                                };
                              });
                            })
                          }
                          title="Drag to adjust grid horizontal padding (4px snap)"
                          className="absolute top-1/2 left-1 -translate-y-1/2 px-1.5 py-1 rounded bg-indigo-600 text-white font-mono text-[9px] cursor-ew-resize z-30 shadow"
                        >
                          ↔ {resolvedGrid.paddingX}px
                        </div>

                        {/* Interactive Row/Col Gap Controls */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mb-2.5 mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono bg-blue-600/10 border border-blue-500/30 rounded px-2.5 py-1 text-blue-700"
                        >
                          <span>
                            Item Grid ({bp}) · {targetDoc.grid.sourceMode.toUpperCase()} · {resolvedGrid.columns} cols
                          </span>
                          <div className="flex items-center gap-3">
                            <label className="flex items-center gap-1">
                              <span>rowGap: {resolvedGrid.rowGap}px</span>
                              <input
                                type="range"
                                min={0}
                                max={48}
                                step={4}
                                value={resolvedGrid.rowGap}
                                onChange={(e) =>
                                  onUpdateDoc((prev) => ({
                                    ...prev,
                                    grid: updateGridGap(prev.grid, 'row', Number(e.target.value), bp),
                                  }))
                                }
                                aria-label="Canvas row gap handle"
                                className="w-16 accent-blue-600"
                              />
                            </label>
                            <label className="flex items-center gap-1">
                              <span>colGap: {resolvedGrid.colGap}px</span>
                              <input
                                type="range"
                                min={0}
                                max={48}
                                step={4}
                                value={resolvedGrid.colGap}
                                onChange={(e) =>
                                  onUpdateDoc((prev) => ({
                                    ...prev,
                                    grid: updateGridGap(prev.grid, 'col', Number(e.target.value), bp),
                                  }))
                                }
                                aria-label="Canvas col gap handle"
                                className="w-16 accent-indigo-600"
                              />
                            </label>
                          </div>
                        </div>
                      </>
                    )}

                    {sortedItems.length === 0 ? (
                      <div className="py-12 text-center border border-dashed border-zinc-300 rounded-lg">
                        <p className="text-sm font-medium text-zinc-700">
                          No products match the current filter
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCategoryFilter('All');
                            setSearchQuery('');
                          }}
                          className="mt-2 px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-md"
                        >
                          Clear Filters
                        </button>
                      </div>
                    ) : (
                      <div
                        data-testid={isSecondaryFrame ? 'item-grid-secondary' : 'item-grid'}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: gridCols,
                          rowGap: `${resolvedGrid.rowGap}px`,
                          columnGap: `${resolvedGrid.colGap}px`,
                        }}
                      >
                        {sortedItems.map(({ cardId, card, sku, isPinned, isVirtual, appliedAutoFomo }, idx) => {
                          const node = targetDoc.nodes[cardId];
                          const isSelected = !isPreview && !isSecondaryFrame && selectedId === cardId;
                          const isHovered = hoveredCardId === cardId;

                          const previewState: InteractionState = isSelected
                            ? activeInspectorState
                            : isHovered
                              ? 'hover'
                              : 'normal';

                          const { stateStyle, cardRadius, buttonRadius } =
                            resolveCardEffectiveStyles(targetDoc, card, previewState);

                          const renderState = resolveCardRenderState(card, sku);
                          const displayFields = resolveCardDisplayFields(card, sku);
                          const activeVariant =
                            sku.variants?.find((v) => v.id === selectedVariants[cardId]) ??
                            sku.variants?.[0];
                          const effectiveArtwork = activeVariant?.artworkId ?? sku.artworkId;
                          const effectivePrice = displayFields.price + (activeVariant?.priceDelta ?? 0);
                          const activeSize =
                            selectedSizes[cardId] ?? sku.sizes[Math.min(1, sku.sizes.length - 1)];

                          const tier = classifyConversionTier(sku.analytics.addToCartRate);
                          const opportunityScore = computeOpportunityScore(
                            sku.analytics.views,
                            sku.analytics.addToCartRate,
                          );

                          const heatmapBg =
                            tier === 'high'
                              ? 'from-emerald-500/20 via-emerald-500/5 to-transparent border-emerald-500/50'
                              : tier === 'medium'
                                ? 'from-amber-500/20 via-amber-500/5 to-transparent border-amber-500/50'
                                : 'from-rose-500/20 via-rose-500/5 to-transparent border-rose-500/50';

                          const shadowClass =
                            stateStyle.shadowLevel === 'lg'
                              ? 'shadow-lg'
                              : stateStyle.shadowLevel === 'md'
                                ? 'shadow-md'
                                : stateStyle.shadowLevel === 'sm'
                                  ? 'shadow-sm'
                                  : '';

                          const isEditorial = card.preset === 'editorial';

                          // Milestone 2.3 Token Dependency Highlighting
                          const tokenHighlightActive =
                            !isPreview && hoveredTokenType !== null;
                          const isTokenLinked = card.useGlobalTokens;

                          return (
                            <div
                              key={cardId}
                              data-testid={`product-card-${cardId}`}
                              data-token-linked={String(isTokenLinked)}
                              draggable={!isPreview && !node?.locked && !isSecondaryFrame && !isVirtual}
                              onDragStart={(e) => {
                                if (isPreview || isVirtual) return;
                                e.stopPropagation();
                                setDraggedCardId(cardId);
                                e.dataTransfer.setData('application/store-card-id', cardId);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragOver={(e) => {
                                if (isPreview || isVirtual) return;
                                e.preventDefault();
                                if (dragOverCardId !== cardId) setDragOverCardId(cardId);
                              }}
                              onDragLeave={() => {
                                if (dragOverCardId === cardId) setDragOverCardId(null);
                              }}
                              onDrop={(e) => {
                                if (isPreview || isVirtual) return;
                                const pluginId = e.dataTransfer.getData('application/x-store-plugin');
                                if (pluginId) {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setDragOverCardId(null);
                                  onDropPluginAtCard(pluginId, cardId);
                                  return;
                                }
                                const blockId = e.dataTransfer.getData('application/x-store-block');
                                if (blockId) {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  onDropBlockAtSectionIndex(blockId, idx);
                                  return;
                                }
                                e.preventDefault();
                                e.stopPropagation();
                                setDragOverCardId(null);
                                const skuId = e.dataTransfer.getData('application/store-sku-id');
                                const srcCardId =
                                  e.dataTransfer.getData('application/store-card-id') || draggedCardId;
                                if (skuId) {
                                  onDropSkuAtCard(skuId, cardId);
                                } else if (srcCardId && srcCardId !== cardId) {
                                  onReorderCards(srcCardId, cardId);
                                }
                                setDraggedCardId(null);
                              }}
                              onDragEnd={() => {
                                setDraggedCardId(null);
                                setDragOverCardId(null);
                              }}
                              onMouseEnter={() => setHoveredCardId(cardId)}
                              onMouseLeave={() => setHoveredCardId(null)}
                              onClick={(e) => {
                                if (isPreview) {
                                  e.stopPropagation();
                                  onSelectPdpSku(sku.id);
                                  onPageChange('pdp');
                                  return;
                                }
                                if (!isVirtual) {
                                  handleSelectableClick(cardId, e, targetDoc);
                                }
                              }}
                              style={{
                                backgroundColor: stateStyle.cardBg,
                                borderColor:
                                  tokenHighlightActive && !isTokenLinked
                                    ? '#F59E0B'
                                    : dragOverCardId === cardId
                                      ? '#8B5CF6'
                                      : isSelected
                                        ? '#3B82F6'
                                        : stateStyle.borderColor,
                                borderRadius: cardRadius,
                                padding: `${card.cardPadding}px`,
                                transform: `translateY(${stateStyle.cardLiftY}px)`,
                              }}
                              className={`group/card relative transition-all duration-150 flex flex-col ${shadowClass} ${
                                tokenHighlightActive
                                  ? isTokenLinked
                                    ? 'border ring-2 ring-blue-500 ring-offset-1 ring-offset-white'
                                    : 'border-2 border-dashed border-amber-500'
                                  : dragOverCardId === cardId
                                    ? 'border ring-2 ring-violet-500'
                                    : isSelected
                                      ? 'border ring-2 ring-blue-500 ring-offset-2 ring-offset-white z-10'
                                      : !isPreview
                                        ? 'border hover:border-blue-300 cursor-pointer'
                                        : 'border cursor-pointer'
                              }`}
                            >
                              {/* Milestone 2.3 Token Dependency Badge */}
                              {tokenHighlightActive && (
                                <span
                                  className={`absolute -top-2.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold z-20 shadow-sm ${
                                    isTokenLinked
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-amber-500 text-zinc-950'
                                  }`}
                                >
                                  {isTokenLinked
                                    ? tr(locale, 'linkedTokenBadge')
                                    : tr(locale, 'overrideTokenBadge')}
                                </span>
                              )}

                              {/* Pinned / Auto FOMO Indicator */}
                              {!tokenHighlightActive && !isHeatmap && (isPinned || appliedAutoFomo) && (
                                <span className="absolute -top-2 left-2 px-1.5 py-0.5 rounded bg-zinc-900 text-white text-[9px] font-mono flex items-center gap-0.5 z-20">
                                  {isPinned && <Pin className="w-2.5 h-2.5 text-amber-400" />}
                                  <span>{isPinned ? 'Pinned' : 'FOMO'}</span>
                                </span>
                              )}

                              {/* Active State Badge Indicator */}
                              {isSelected && (
                                <span
                                  className={`absolute -bottom-4 right-1 px-1.5 py-0.5 text-[9px] font-mono font-semibold rounded shadow-sm z-20 ${
                                    activeInspectorState === 'hover'
                                      ? 'bg-amber-500 text-zinc-950'
                                      : activeInspectorState === 'active'
                                        ? 'bg-violet-600 text-white'
                                        : 'bg-zinc-800 text-zinc-200'
                                  }`}
                                >
                                  state: {activeInspectorState}
                                </span>
                              )}

                              {/* Spacing Rulers around Selected Card */}
                              {isSelected && showGuides && (
                                <>
                                  <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute -bottom-4 left-2 px-1.5 py-0.5 bg-blue-600 text-white font-mono text-[9px] rounded shadow-sm whitespace-nowrap z-20"
                                  >
                                    gap {resolvedGrid.rowGap}px
                                  </div>
                                  <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute top-1/2 -left-1 -translate-x-full -translate-y-1/2 px-1 py-0.5 bg-indigo-600 text-white font-mono text-[9px] rounded shadow-sm whitespace-nowrap z-20"
                                  >
                                    {resolvedGrid.colGap}px
                                  </div>
                                </>
                              )}

                              {/* Context Mini-Bar directly above Selected Card */}
                              {isSelected && !isVirtual && (
                                <div
                                  role="toolbar"
                                  aria-label="Selected card actions"
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute -top-10 left-0 bg-[#14171D] text-zinc-100 border border-white/15 rounded-md shadow-xl px-1.5 py-1 flex items-center gap-1 z-30 whitespace-nowrap"
                                >
                                  <select
                                    value={card.preset}
                                    onChange={(e) =>
                                      onUpdateDoc((prev) => ({
                                        ...prev,
                                        cards: {
                                          ...prev.cards,
                                          [cardId]: applySmartCardPreset(
                                            prev.cards[cardId],
                                            e.target.value as SmartCardPreset,
                                          ),
                                        },
                                      }))
                                    }
                                    aria-label="Quick card preset"
                                    title={tr(locale, 'presetQuickLabel')}
                                    className="bg-[#0E1014] border border-white/15 rounded px-1 py-0.5 text-[10px] text-zinc-100 max-w-[82px]"
                                  >
                                    <option value="minimal">{tr(locale, 'presetMinimal')}</option>
                                    <option value="marketplace">{tr(locale, 'presetMarket')}</option>
                                    <option value="quick-order">{tr(locale, 'presetQuickBuy')}</option>
                                    <option value="editorial">{tr(locale, 'presetEditorial')}</option>
                                  </select>
                                  <select
                                    value={card.skuId}
                                    onChange={(e) => onSwapCardSku(cardId, e.target.value)}
                                    aria-label="Quick card SKU"
                                    title={tr(locale, 'skuQuickLabel')}
                                    className="bg-[#0E1014] border border-white/15 rounded px-1 py-0.5 text-[10px] text-zinc-100 max-w-[92px]"
                                  >
                                    {catalog.map((item) => (
                                      <option key={item.id} value={item.id}>
                                        {item.title}
                                      </option>
                                    ))}
                                  </select>
                                  <span className="w-px h-3.5 bg-white/15 mx-0.5" />
                                  <button
                                    type="button"
                                    title="Duplicate card (Cmd+D)"
                                    aria-label="Duplicate card"
                                    onClick={() => onDuplicateCard(cardId)}
                                    className="p-1 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Hide card"
                                    aria-label="Hide card"
                                    onClick={() => onHideNode(cardId)}
                                    className="p-1 rounded hover:bg-white/10 text-zinc-300 hover:text-white"
                                  >
                                    <EyeOff className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Move left"
                                    aria-label="Move card left"
                                    disabled={idx === 0}
                                    onClick={() => onMoveCard(cardId, 'prev')}
                                    className="p-1 rounded hover:bg-white/10 text-zinc-300 hover:text-white disabled:opacity-30"
                                  >
                                    <ArrowLeft className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    title="Move right"
                                    aria-label="Move card right"
                                    disabled={idx === sortedItems.length - 1}
                                    onClick={() => onMoveCard(cardId, 'next')}
                                    className="p-1 rounded hover:bg-white/10 text-zinc-300 hover:text-white disabled:opacity-30"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                  <span className="w-px h-3.5 bg-white/15 mx-0.5" />
                                  <button
                                    type="button"
                                    title="Select parent Item Grid"
                                    aria-label="Select parent Item Grid"
                                    onClick={() => onSelect('page-grid')}
                                    className="px-1.5 py-0.5 rounded hover:bg-blue-600/30 text-[10px] font-medium text-blue-300 flex items-center gap-1"
                                  >
                                    <ArrowUp className="w-2.5 h-2.5" />
                                    <span>Grid</span>
                                  </button>
                                  {complexity === 'pro' && (
                                    <>
                                      <button
                                        type="button"
                                        title={tr(locale, 'viewSourceCode')}
                                        aria-label="Open plugin source code"
                                        data-testid="card-toolbar-ide-btn"
                                        onClick={() =>
                                          onOpenPluginIde(
                                            card.pluginId || targetDoc.nodes[cardId]?.pluginId || 'sys-product-card',
                                            cardId,
                                          )
                                        }
                                        className="p-1 rounded hover:bg-white/10 text-blue-300 hover:text-blue-200"
                                      >
                                        <Code2 className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        title={tr(locale, 'forkPluginBtn')}
                                        aria-label="Fork product card plugin"
                                        data-testid="card-toolbar-fork-btn"
                                        onClick={() =>
                                          onForkPlugin(
                                            card.pluginId || targetDoc.nodes[cardId]?.pluginId || 'sys-product-card',
                                            cardId,
                                          )
                                        }
                                        className="p-1 rounded hover:bg-violet-500/20 text-violet-300 hover:text-violet-200"
                                      >
                                        <GitFork className="w-3 h-3" />
                                      </button>
                                    </>
                                  )}
                                    {onCopyCardStyle && (
                                      <button
                                        type="button"
                                        data-testid="card-copy-style-btn"
                                        title={tr(locale, 'copyStyleBtn')}
                                        aria-label={tr(locale, 'copyStyleBtn')}
                                        onClick={() => onCopyCardStyle(cardId)}
                                        className="px-1.5 py-0.5 rounded hover:bg-white/10 text-[10px] font-medium text-emerald-300"
                                      >
                                        {tr(locale, 'copyStyleBtn')}
                                      </button>
                                    )}
                                    {onPasteCardStyle && (
                                      <button
                                        type="button"
                                        data-testid="card-paste-style-btn"
                                        disabled={!copiedCardStyle}
                                        title={tr(locale, 'pasteStyleBtn')}
                                        aria-label={tr(locale, 'pasteStyleBtn')}
                                        onClick={() => onPasteCardStyle(cardId)}
                                        className="px-1.5 py-0.5 rounded hover:bg-white/10 text-[10px] font-medium text-amber-300 disabled:opacity-35"
                                      >
                                        {tr(locale, 'pasteStyleBtn')}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      title="Delete card (Del)"
                                      aria-label="Delete card"
                                      onClick={() => onDeleteCard(cardId)}
                                      className="p-1 rounded hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                              )}

                              {(() => {
                                const cardPluginId =
                                  card.pluginId || targetDoc.nodes[cardId]?.pluginId || 'sys-product-card';
                                const customCardPlugin =
                                  cardPluginId !== 'sys-product-card'
                                    ? pluginRegistry[cardPluginId]
                                    : undefined;
                                if (customCardPlugin) {
                                  return (
                                    <PluginSandboxRenderer
                                      plugin={customCardPlugin}
                                      props={getEffectiveNodePluginProps(
                                        targetDoc,
                                        cardId,
                                        customCardPlugin,
                                      )}
                                      sku={sku}
                                      onOpenIde={() => onOpenPluginIde(customCardPlugin.id, cardId)}
                                      onSelectNode={() => !isPreview && !isVirtual && onSelect(cardId)}
                                    />
                                  );
                                }
                                return (
                                  <>
                              {/* Product Image Container */}
                              <div
                                style={{ backgroundColor: isDarkTheme ? '#18181B' : '#F4F4F5' }}
                                className={`relative rounded-md flex items-center justify-center p-2 overflow-hidden mb-2.5 ${
                                  isEditorial ? 'aspect-[3/4]' : 'h-36'
                                }`}
                              >
                                <div
                                  style={{ transform: `scale(${stateStyle.imageScale})` }}
                                  className="w-full h-full flex items-center justify-center transition-transform duration-150"
                                >
                                  {sku.customImageUrl ? (
                                    <img
                                      src={sku.customImageUrl}
                                      alt={sku.title}
                                      referrerPolicy="no-referrer"
                                      className={`max-h-full w-full ${
                                        card.imageFit === 'cover' ? 'object-cover h-full' : 'object-contain'
                                      }`}
                                    />
                                  ) : (
                                    <ProductIllustration
                                      artworkId={effectiveArtwork}
                                      className={`max-h-full ${
                                        card.imageFit === 'cover' ? 'w-full scale-110' : 'w-auto'
                                      }`}
                                    />
                                  )}
                                </div>

                                {/* Dynamic / Conditional Badge */}
                                {renderState.effectiveBadge && card.preset !== 'minimal' && !isHeatmap && (
                                  <span
                                    className={`absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                      renderState.isSoldOut
                                        ? 'bg-rose-600 text-white'
                                        : 'bg-zinc-900/85 text-white'
                                    }`}
                                  >
                                    {renderState.effectiveBadge}
                                  </span>
                                )}

                                {/* Preview Wishlist Toggle Button */}
                                {isPreview && !isHeatmap && (
                                  <button
                                    type="button"
                                    aria-label={`Toggle wishlist for ${sku.title}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onToggleWishlist(sku.id);
                                    }}
                                    className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 border border-zinc-200 shadow-sm hover:scale-105 transition-transform z-10"
                                  >
                                    <Heart
                                      className={`w-3.5 h-3.5 ${
                                        wishlist.includes(sku.id)
                                          ? 'fill-rose-500 text-rose-500'
                                          : 'text-zinc-600'
                                      }`}
                                    />
                                  </button>
                                )}

                                {/* Actionable Heatmap Conversion Layer */}
                                {isHeatmap && (() => {
                                  const isMissedDemand =
                                    sku.analytics.views > 2000 && sku.analytics.addToCartRate < 9;
                                  const usedSkuIds = new Set(
                                    Object.values(targetDoc.cards).map((c) => c.skuId),
                                  );
                                  const topReserveSku =
                                    [...catalog]
                                      .filter((s) => s.id !== sku.id && s.stock > 0 && !usedSkuIds.has(s.id))
                                      .sort((a, b) => b.analytics.addToCartRate - a.analytics.addToCartRate)[0] ??
                                    [...catalog]
                                      .filter((s) => s.id !== sku.id && s.stock > 0)
                                      .sort((a, b) => b.analytics.addToCartRate - a.analytics.addToCartRate)[0];

                                  return (
                                    <div
                                      onClick={(e) => e.stopPropagation()}
                                      className={`absolute inset-0 bg-gradient-to-t ${heatmapBg} border rounded-md p-1.5 flex flex-col justify-between`}
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span
                                          className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                                            tier === 'high'
                                              ? 'bg-emerald-600 text-white'
                                              : tier === 'medium'
                                                ? 'bg-amber-500 text-zinc-950'
                                                : 'bg-rose-600 text-white'
                                          }`}
                                        >
                                          {tier === 'high'
                                            ? 'High'
                                            : tier === 'medium'
                                              ? 'Warm'
                                              : 'Low ATC'}
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded bg-zinc-950/85 text-white font-mono text-[9px] tabular-nums">
                                          Opp {opportunityScore}
                                        </span>
                                      </div>

                                      {/* Milestone 4.2 Missed Demand Opportunity Callout */}
                                      {isMissedDemand ? (
                                        <div
                                          data-testid={`missed-demand-${cardId}`}
                                          className="rounded bg-rose-950/90 border border-rose-400/50 px-1.5 py-1 text-center space-y-1"
                                        >
                                          <div className="text-[9px] font-semibold text-rose-200 uppercase tracking-wide">
                                            {tr(locale, 'missedDemand')}
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (card.preset !== 'quick-order') {
                                                onQuickOptimizeCard(cardId, 'quick-buy');
                                              } else if (topReserveSku) {
                                                onSwapCardSku(cardId, topReserveSku.id);
                                              }
                                            }}
                                            className="w-full py-0.5 px-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] font-semibold"
                                          >
                                            {card.preset !== 'quick-order'
                                              ? tr(locale, 'enableQuickBuy')
                                              : tr(locale, 'swapTopSku')}
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="flex flex-wrap items-center gap-1 justify-center">
                                          <button
                                            type="button"
                                            title="Pin card to top of grid"
                                            onClick={() => onQuickOptimizeCard(cardId, 'pin-top')}
                                            className="px-1 py-0.5 rounded bg-zinc-950/90 hover:bg-blue-600 text-white text-[9px] font-medium flex items-center gap-0.5"
                                          >
                                            <ArrowUp className="w-2.5 h-2.5" />
                                            <span>Top</span>
                                          </button>
                                          <button
                                            type="button"
                                            title="Switch card to Quick Buy preset"
                                            onClick={() => onQuickOptimizeCard(cardId, 'quick-buy')}
                                            className="px-1 py-0.5 rounded bg-zinc-950/90 hover:bg-emerald-600 text-white text-[9px] font-medium flex items-center gap-0.5"
                                          >
                                            <Zap className="w-2.5 h-2.5" />
                                            <span>Quick</span>
                                          </button>
                                          <button
                                            type="button"
                                            title="Enable sale badge"
                                            onClick={() => onQuickOptimizeCard(cardId, 'enable-badge')}
                                            className="px-1 py-0.5 rounded bg-zinc-950/90 hover:bg-amber-600 text-white text-[9px] font-medium flex items-center gap-0.5"
                                          >
                                            <Tag className="w-2.5 h-2.5" />
                                            <span>Badge</span>
                                          </button>
                                        </div>
                                      )}

                                      <div className="flex items-center justify-between text-[9px] font-mono tabular-nums bg-zinc-950/80 text-zinc-100 px-1.5 py-0.5 rounded">
                                        <span>{sku.analytics.addToCartRate}% ATC</span>
                                        <span>${sku.analytics.revenue.toLocaleString()}</span>
                                      </div>
                                    </div>
                                  );
                                })()}
                              </div>

                              {/* Card Metadata & Price */}
                              <div
                                className={`flex-1 flex flex-col ${
                                  card.textAlign === 'center'
                                    ? 'items-center text-center'
                                    : card.textAlign === 'right'
                                      ? 'items-end text-right'
                                      : 'items-start text-left'
                                }`}
                              >
                                {card.preset !== 'minimal' && (
                                  <div style={{ color: textMuted }} className="flex items-center gap-1.5 text-[11px] font-medium">
                                    {editingInlineId === `card.categoryOverride:${cardId}` && allowInlineAndHandles ? (
                                      <input
                                        type="text"
                                        autoFocus
                                        value={inlineDraft}
                                        onChange={(e) => setInlineDraft(e.target.value)}
                                        onClick={(e) => e.stopPropagation()}
                                        onBlur={() => commitInlineEdit(`card.categoryOverride:${cardId}`, inlineDraft)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') commitInlineEdit(`card.categoryOverride:${cardId}`, inlineDraft);
                                          if (e.key === 'Escape') setEditingInlineId(null);
                                        }}
                                        className="w-24 bg-white text-zinc-950 border border-blue-500 rounded px-1 py-0 text-[11px] focus:outline-none"
                                      />
                                    ) : (
                                      <span
                                        onDoubleClick={(e) =>
                                          allowInlineAndHandles &&
                                          !isVirtual &&
                                          startInlineEdit(`card.categoryOverride:${cardId}`, displayFields.category, e)
                                        }
                                        title={!isPreview ? tr(locale, 'inlineEditHint') : undefined}
                                      >
                                        {displayFields.category}
                                      </span>
                                    )}
                                    {renderState.sizesCountLabel && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{renderState.sizesCountLabel}</span>
                                      </>
                                    )}
                                  </div>
                                )}

                                {editingInlineId === `card.titleOverride:${cardId}` && allowInlineAndHandles ? (
                                  <input
                                    type="text"
                                    autoFocus
                                    data-testid={`inline-edit-card-title-${cardId}`}
                                    value={inlineDraft}
                                    onChange={(e) => setInlineDraft(e.target.value)}
                                    onClick={(e) => e.stopPropagation()}
                                    onBlur={() => commitInlineEdit(`card.titleOverride:${cardId}`, inlineDraft)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') commitInlineEdit(`card.titleOverride:${cardId}`, inlineDraft);
                                      if (e.key === 'Escape') setEditingInlineId(null);
                                    }}
                                    className="mt-0.5 w-full bg-white text-zinc-950 border-2 border-blue-500 rounded px-1.5 py-0.5 text-[13px] font-semibold focus:outline-none"
                                  />
                                ) : (
                                  <h3
                                    data-testid={`card-title-${cardId}`}
                                    onDoubleClick={(e) =>
                                      allowInlineAndHandles &&
                                      !isVirtual &&
                                      startInlineEdit(
                                        `card.titleOverride:${cardId}`,
                                        card.bindings.titleField === 'product.sku' ? sku.sku : displayFields.title,
                                        e,
                                      )
                                    }
                                    title={!isPreview ? tr(locale, 'inlineEditHint') : undefined}
                                    style={{ color: textPrimary }}
                                    className="text-[13px] font-semibold leading-snug mt-0.5"
                                  >
                                    {card.bindings.titleField === 'product.sku'
                                      ? sku.sku
                                      : displayFields.title}
                                  </h3>
                                )}

                                <div className="flex items-baseline gap-2 mt-1">
                                  {editingInlineId === `card.priceOverride:${cardId}` && allowInlineAndHandles ? (
                                    <input
                                      type="text"
                                      autoFocus
                                      value={inlineDraft}
                                      onChange={(e) => setInlineDraft(e.target.value)}
                                      onClick={(e) => e.stopPropagation()}
                                      onBlur={() => commitInlineEdit(`card.priceOverride:${cardId}`, inlineDraft)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') commitInlineEdit(`card.priceOverride:${cardId}`, inlineDraft);
                                        if (e.key === 'Escape') setEditingInlineId(null);
                                      }}
                                      className="w-20 bg-white text-zinc-950 border border-blue-500 rounded px-1 py-0 text-sm font-mono focus:outline-none"
                                    />
                                  ) : (
                                    <span
                                      onDoubleClick={(e) =>
                                        allowInlineAndHandles &&
                                        !isVirtual &&
                                        startInlineEdit(`card.priceOverride:${cardId}`, effectivePrice.toFixed(2), e)
                                      }
                                      title={!isPreview ? tr(locale, 'inlineEditHint') : undefined}
                                      style={{ color: textPrimary }}
                                      className={`text-sm tabular-nums ${
                                        card.priceTypography === 'mono'
                                          ? 'font-mono font-semibold'
                                          : card.priceTypography === 'medium'
                                            ? 'font-medium'
                                            : 'font-bold'
                                      }`}
                                    >
                                      ${effectivePrice.toFixed(2)}
                                    </span>
                                  )}
                                  {card.showOriginalPrice && sku.compareAtPrice && (
                                    <span style={{ color: textMuted }} className="text-xs line-through tabular-nums">
                                      ${sku.compareAtPrice.toFixed(2)}
                                    </span>
                                  )}
                                </div>

                                {renderState.lowStockLabel && card.preset !== 'minimal' && (
                                  <span
                                    className={`mt-1 text-[10px] font-medium ${
                                      renderState.isSoldOut ? 'text-rose-600' : 'text-amber-700'
                                    }`}
                                  >
                                    {renderState.lowStockLabel}
                                  </span>
                                )}

                                {/* Colorway Variants inside Card */}
                                {sku.variants && sku.variants.length > 0 && card.preset !== 'minimal' && (
                                  <div
                                    className="mt-2 flex items-center gap-1.5"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {sku.variants.map((variant) => {
                                      const isVarSelected = activeVariant?.id === variant.id;
                                      return (
                                        <button
                                          key={variant.id}
                                          type="button"
                                          title={variant.name}
                                          aria-label={`Select colorway ${variant.name} for ${sku.title}`}
                                          onClick={() => {
                                            setSelectedVariants((prev) => ({
                                              ...prev,
                                              [cardId]: variant.id,
                                            }));
                                            if (isPreview) {
                                              eventLogger.info(
                                                'PreviewCard',
                                                `Selected colorway "${variant.name}" for ${sku.title}`,
                                                { skuId: sku.id, variantId: variant.id },
                                              );
                                            }
                                          }}
                                          style={{ backgroundColor: variant.colorHex }}
                                          className={`w-4 h-4 rounded-full border transition-transform ${
                                            isVarSelected
                                              ? 'ring-2 ring-zinc-900 ring-offset-1 border-white scale-110'
                                              : 'border-zinc-300 hover:scale-105'
                                          }`}
                                        />
                                      );
                                    })}
                                  </div>
                                )}

                                {/* Smart Card Preset: Quick-Order inline size selector */}
                                {card.preset === 'quick-order' && !renderState.isSoldOut && (
                                  <div
                                    className="mt-2.5 w-full flex flex-wrap gap-1"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {sku.sizes.slice(0, 4).map((sz) => (
                                      <button
                                        key={sz}
                                        type="button"
                                        onClick={() => {
                                          setSelectedSizes((prev) => ({
                                            ...prev,
                                            [cardId]: sz,
                                          }));
                                          if (isPreview) {
                                            eventLogger.info(
                                              'PreviewCard',
                                              `Selected size ${sz} for ${sku.title}`,
                                              { skuId: sku.id, size: sz },
                                            );
                                          }
                                        }}
                                        className={`flex-1 min-w-[30px] py-1 text-[10px] font-mono rounded border transition-colors ${
                                          activeSize === sz
                                            ? 'bg-zinc-900 text-white border-zinc-900'
                                            : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-400'
                                        }`}
                                      >
                                        {sz}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Action Button with Inline Double-Click Editing */}
                              {editingInlineId === `card.buttonLabel:${cardId}` && allowInlineAndHandles ? (
                                <input
                                  type="text"
                                  autoFocus
                                  value={inlineDraft}
                                  onChange={(e) => setInlineDraft(e.target.value)}
                                  onClick={(e) => e.stopPropagation()}
                                  onBlur={() => commitInlineEdit(`card.buttonLabel:${cardId}`, inlineDraft)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      commitInlineEdit(`card.buttonLabel:${cardId}`, inlineDraft);
                                    }
                                    if (e.key === 'Escape') setEditingInlineId(null);
                                  }}
                                  aria-label={`Edit button label for ${sku.title}`}
                                  className="mt-3 w-full py-1.5 px-2 text-xs font-semibold text-center bg-white text-zinc-950 border-2 border-blue-500 rounded focus:outline-none"
                                />
                              ) : (
                                <button
                                  type="button"
                                  disabled={renderState.isSoldOut}
                                  onDoubleClick={(e) =>
                                    allowInlineAndHandles &&
                                    !isVirtual &&
                                    startInlineEdit(
                                      `card.buttonLabel:${cardId}`,
                                      card.buttonLabel,
                                      e,
                                    )
                                  }
                                  onClick={(e) => {
                                    if (isPreview) {
                                      e.stopPropagation();
                                      if (!renderState.isSoldOut) {
                                        onAddToCart(sku, activeSize, activeVariant?.id);
                                        onSetCartOpen(true);
                                      }
                                    }
                                  }}
                                  style={{
                                    backgroundColor: renderState.isSoldOut
                                      ? '#E4E4E7'
                                      : stateStyle.buttonBg,
                                    color: renderState.isSoldOut
                                      ? '#71717A'
                                      : stateStyle.buttonText,
                                    borderRadius: buttonRadius,
                                  }}
                                  className={`mt-3 w-full py-2 px-3 text-xs font-semibold transition-all disabled:cursor-not-allowed ${
                                    isEditorial && !isSelected
                                      ? 'opacity-0 group-hover/card:opacity-100'
                                      : 'opacity-100'
                                  }`}
                                >
                                  {renderState.effectiveButtonLabel}
                                </button>
                              )}
                                  </>
                                );
                              })()}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
                    </section>
                  );
                }

                const customSecNode = targetDoc.nodes[sectionId];
                if (customSecNode?.kind === 'freeform-section' && customSecNode.visible) {
                  const ffConfig = targetDoc.freeformSections?.[sectionId];
                  if (!ffConfig) return null;
                  return (
                    <section
                      key={sectionId}
                      id={sectionId}
                      data-testid={`canvas-section-${sectionId}`}
                      onClick={(e) => handleSelectableClick(sectionId, e, targetDoc)}
                      className={`relative mx-5 my-3 rounded-xl ${motionCls}`}
                    >
                      {renderSectionToolbar(sectionId, orderIdx)}
                      <FreeformSectionEditor
                        sectionId={sectionId}
                        section={ffConfig}
                        catalog={catalog}
                        locale={locale}
                        isSelected={!isPreview && selectedId === sectionId}
                        isPreview={isPreview}
                        showGuides={showGuides}
                        selectedElementId={selectedId === sectionId ? selectedFreeformElementId : null}
                        onSelectSection={() => {
                          if (!isPreview) onSelect(sectionId);
                        }}
                        onSelectElement={(elId) => {
                          onSelectFreeformElement?.(elId);
                        }}
                        onUpdateSection={(updater) => {
                          onUpdateDoc((prev) => {
                            const cur = prev.freeformSections?.[sectionId];
                            if (!cur) return prev;
                            return {
                              ...prev,
                              freeformSections: {
                                ...(prev.freeformSections ?? {}),
                                [sectionId]: updater(cur),
                              },
                            };
                          });
                        }}
                        onAddToCart={onAddToCart}
                        onNavigateLink={(href) => {
                          if (href.startsWith('#')) {
                            const targetEl = document.getElementById(href.slice(1));
                            if (targetEl) {
                              targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              return;
                            }
                          }
                          const normalized = href.replace(/^\//, '').toLowerCase();
                          const matchedPage = Object.values(targetDoc.pages ?? {}).find(
                            (p) =>
                              p.slug.toLowerCase() === normalized ||
                              p.id.toLowerCase() === normalized,
                          );
                          if (matchedPage) {
                            onPageChange(matchedPage.id);
                          }
                        }}
                      />
                    </section>
                  );
                }

                if (customSecNode?.kind === 'custom-plugin' && customSecNode.visible) {
                  const customPlugin = customSecNode.pluginId
                    ? pluginRegistry[customSecNode.pluginId]
                    : undefined;
                  return (
                    <section
                      key={sectionId}
                      id={sectionId}
                      data-testid={`canvas-section-${sectionId}`}
                      draggable={!isPreview && allowInlineAndHandles && !customSecNode.locked}
                      onDragStart={(e) => {
                        if (isPreview || !allowInlineAndHandles) return;
                        setDraggedSectionId(sectionId);
                        e.dataTransfer.setData('application/x-store-section', sectionId);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedSectionId(null);
                        setDragOverSectionSlot(null);
                      }}
                      onClick={(e) => handleSelectableClick(sectionId, e, targetDoc)}
                      className={`relative mx-5 my-2 rounded-lg ${motionCls} ${
                        isPreview && highlightedSectionIds.includes(sectionId)
                          ? 'ring-2 ring-amber-400'
                          : !isPreview && selectedId === sectionId
                            ? 'ring-2 ring-blue-500'
                            : !isPreview
                              ? 'hover:ring-1 hover:ring-blue-400/50 cursor-pointer'
                              : ''
                      }`}
                    >
                      {renderSectionToolbar(sectionId, orderIdx)}
                      {customPlugin ? (
                        <PluginSandboxRenderer
                          plugin={customPlugin}
                          props={getEffectiveNodePluginProps(targetDoc, sectionId, customPlugin)}
                          onOpenIde={() => onOpenPluginIde(customPlugin.id, sectionId)}
                          onSelectNode={() => !isPreview && onSelect(sectionId)}
                        />
                      ) : (
                        <div className="p-4 rounded-lg border border-amber-400/40 bg-amber-50 text-xs text-amber-900">
                          Plugin "{customSecNode.pluginId}" not installed.
                        </div>
                      )}
                    </section>
                  );
                }

                return null;
              };

              return (
                <>
                  {activePageOrder.length === 0 && activePage !== 'home' && (
                    <div
                      data-testid="empty-custom-page-hint"
                      className="m-5 p-8 rounded-xl border-2 border-dashed border-zinc-300/70 text-center text-xs text-zinc-500 space-y-1"
                    >
                      <div className="font-semibold text-zinc-700">
                        {locale === 'ru'
                          ? 'Пустая страница — перетащите или добавьте любой блок слева'
                          : 'Blank page — click or drag any block from the Assets panel'}
                      </div>
                    </div>
                  )}
                  {activePageOrder.map((secId, idx) => {
                    const secEl = renderPageSection(secId, idx);
                    if (!secEl) return null;
                    return (
                      <React.Fragment key={secId}>
                        {renderSectionDropZone(idx)}
                        {secEl}
                      </React.Fragment>
                    );
                  })}
                  {renderSectionDropZone(activePageOrder.length)}
                </>
              );
            })()}
          </div>
        )}

        {/* 4. GLOBAL FOOTER */}
        {footerNode?.visible && (
          <footer
            onClick={(e) => handleSelectableClick('global-footer', e, targetDoc)}
            style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: textMuted }}
            className={`border-t px-5 py-5 text-xs flex flex-wrap items-center justify-between gap-4 ${
              !isPreview && selectedId === 'global-footer'
                ? 'ring-2 ring-inset ring-violet-500'
                : !isPreview
                  ? 'hover:ring-1 hover:ring-inset hover:ring-violet-400/50 cursor-pointer'
                  : ''
            }`}
          >
            <div>
              <div style={{ color: textPrimary }} className="font-display font-bold text-sm">
                {targetDoc.header.brandName}
              </div>
              {editingInlineId === 'footer.copyright' && allowInlineAndHandles ? (
                <input
                  type="text"
                  autoFocus
                  value={inlineDraft}
                  onChange={(e) => setInlineDraft(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={() => commitInlineEdit('footer.copyright', inlineDraft)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitInlineEdit('footer.copyright', inlineDraft);
                    if (e.key === 'Escape') setEditingInlineId(null);
                  }}
                  className="mt-1 bg-white text-zinc-950 border border-blue-500 rounded px-2 py-0.5 text-xs w-64 focus:outline-none"
                />
              ) : (
                <p
                  data-testid="footer-copyright-text"
                  onDoubleClick={(e) =>
                    allowInlineAndHandles && startInlineEdit('footer.copyright', targetDoc.footer.copyright, e)
                  }
                  title={!isPreview ? tr(locale, 'inlineEditHint') : undefined}
                  style={{ color: textMuted }}
                  className="mt-1"
                >
                  {targetDoc.footer.copyright}
                </p>
              )}
            </div>
            {targetDoc.footer.showNewsletter && (
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <input
                  type="email"
                  placeholder={locale === 'ru' ? 'Email для дропов...' : 'Drop alerts email...'}
                  aria-label="Newsletter email"
                  style={{ backgroundColor: canvasBg, borderColor: borderCol, color: textPrimary }}
                  className="px-3 py-1.5 rounded-md border text-xs w-40"
                />
                <button
                  type="button"
                  style={{
                    backgroundColor: targetDoc.themeTokens.primaryAction,
                    color: targetDoc.themeTokens.primaryActionText || '#FFFFFF',
                  }}
                  className="px-3 py-1.5 rounded-md font-medium text-xs"
                >
                  {locale === 'ru' ? 'Подписка' : 'Join'}
                </button>
              </div>
            )}
          </footer>
        )}

        {/* 5. SLIDE-OUT CART DRAWER (Global Component) */}
        {showCartDrawerOverlay && (
          <div
            role="dialog"
            aria-label="Shopping Bag Drawer"
            onClick={(e) => e.stopPropagation()}
            className="absolute top-0 right-0 w-80 max-w-full h-[580px] max-h-full bg-white border-l border-b border-zinc-200 rounded-bl-xl shadow-2xl z-40 flex flex-col"
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-zinc-900" />
                <span className="font-semibold text-sm text-zinc-950">
                  {targetDoc.cartDrawer.title} ({cartSummary.itemCount})
                </span>
              </div>
              <button
                type="button"
                aria-label="Close bag drawer"
                onClick={() => {
                  onSetCartOpen(false);
                  if (!isPreview && selectedId === 'global-cart-drawer') {
                    onSelect('page-grid');
                  }
                }}
                className="p-1 rounded hover:bg-zinc-100 text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2 bg-zinc-50 border-b border-zinc-100 text-xs">
              <div className="flex items-center justify-between text-zinc-700 mb-1">
                <span>
                  {cartSummary.remainingForFreeShipping === 0
                    ? locale === 'ru'
                      ? 'Бесплатная экспресс-доставка открыта'
                      : 'Free express shipping unlocked'
                    : locale === 'ru'
                      ? `Ещё $${cartSummary.remainingForFreeShipping.toFixed(2)} до бесплатной доставки`
                      : `Add $${cartSummary.remainingForFreeShipping.toFixed(2)} for free shipping`}
                </span>
                <span className="font-mono tabular-nums text-[11px] text-zinc-500">
                  {cartSummary.freeShippingProgress}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${cartSummary.freeShippingProgress}%` }}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {checkoutDone ? (
                <div className="py-10 text-center space-y-2">
                  <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
                  <div className="text-sm font-semibold text-zinc-900">
                    {locale === 'ru' ? 'Заказ #1048 подтверждён' : 'Order #1048 Confirmed'}
                  </div>
                  <p className="text-xs text-zinc-500">
                    {locale === 'ru'
                      ? 'Тестовое оформление заказа в режиме Превью прошло успешно.'
                      : 'Simulated checkout flow succeeded inside Store Engine Preview.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setCheckoutDone(false)}
                    className="mt-2 px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-md"
                  >
                    {locale === 'ru' ? 'Продолжить тест' : 'Continue Testing'}
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-500">
                  {locale === 'ru'
                    ? 'Корзина пуста. Нажмите «Добавить в корзину» на любой карточке в режиме Превью.'
                    : 'Your bag is empty. Click Add to Cart on any product card in Preview mode.'}
                </div>
              ) : (
                cart.map((item) => {
                  const sku = getSkuById(item.skuId, catalog);
                  const variant = sku.variants?.find((v) => v.id === item.variantId);
                  const unitPrice = sku.price + (variant?.priceDelta ?? 0);
                  return (
                    <div
                      key={`${item.skuId}-${item.size}-${item.variantId ?? 'base'}`}
                      className="flex gap-3 pb-3 border-b border-zinc-100"
                    >
                      <div className="w-14 h-14 rounded bg-zinc-100 flex items-center justify-center p-1 shrink-0">
                        <ProductIllustration artworkId={variant?.artworkId ?? sku.artworkId} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-zinc-900 truncate">
                          {sku.title}
                        </div>
                        <div className="text-[11px] text-zinc-500 font-mono">
                          {variant ? `${variant.name} · ` : ''}Size {item.size} · ${unitPrice.toFixed(2)}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between">
                          <div className="inline-flex items-center border border-zinc-200 rounded">
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${sku.title}`}
                              onClick={() =>
                                onUpdateCartQty(item.skuId, item.size, -1, item.variantId)
                              }
                              className="p-1 text-zinc-600 hover:bg-zinc-100"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 text-xs font-mono tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${sku.title}`}
                              onClick={() =>
                                onUpdateCartQty(item.skuId, item.size, 1, item.variantId)
                              }
                              className="p-1 text-zinc-600 hover:bg-zinc-100"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onRemoveCartItem(item.skuId, item.size, item.variantId)
                            }
                            className="text-[11px] text-zinc-400 hover:text-rose-600"
                          >
                            {locale === 'ru' ? 'Удалить' : 'Remove'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Cross-Sell / Upsell Recommendations */}
              {targetDoc.cartDrawer.showCrossSell && !checkoutDone && crossSells.length > 0 && (
                <div className="pt-2 border-t border-zinc-100">
                  <div className="text-[11px] font-semibold text-zinc-800 mb-2 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-blue-600" />
                    <span>{locale === 'ru' ? 'Дополните образ' : 'Complete Your Look'}</span>
                  </div>
                  <div className="space-y-1.5">
                    {crossSells.map((cs) => (
                      <div
                        key={cs.id}
                        className="flex items-center justify-between gap-2 p-1.5 rounded bg-zinc-50 border border-zinc-200/70"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-9 h-9 rounded bg-white border border-zinc-200 flex items-center justify-center p-0.5 shrink-0">
                            <ProductIllustration artworkId={cs.artworkId} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-medium text-zinc-900 truncate">
                              {cs.title}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-500">
                              ${cs.price.toFixed(2)}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddToCart(cs, cs.sizes[0])}
                          className="px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-[10px] font-semibold shrink-0"
                        >
                          {locale === 'ru' ? '+ Взять' : '+ Add'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {cart.length > 0 && !checkoutDone && (
              <div className="p-3.5 border-t border-zinc-200 bg-zinc-50 space-y-2.5">
                {targetDoc.cartDrawer.enablePromoCode && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      applyPromoCode(promoCodeInput);
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value)}
                      placeholder={locale === 'ru' ? 'Промокод (KINETIC15)' : 'Promo (try KINETIC15)'}
                      aria-label="Promo code"
                      className="flex-1 px-2.5 py-1 rounded border border-zinc-300 bg-white text-xs text-zinc-900 placeholder:text-zinc-400"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded bg-zinc-200 hover:bg-zinc-300 text-zinc-900 text-xs font-medium"
                    >
                      {locale === 'ru' ? 'Применить' : 'Apply'}
                    </button>
                  </form>
                )}

                {cartSummary.appliedPromoLabel && (
                  <div className="flex items-center justify-between text-[11px] text-emerald-700 font-medium">
                    <span>{cartSummary.appliedPromoLabel}</span>
                    <span className="font-mono tabular-nums">
                      -${cartSummary.discountAmount.toFixed(2)}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-sm">
                  <span className="text-zinc-600">{locale === 'ru' ? 'Итого' : 'Total'}</span>
                  <span className="font-bold font-mono tabular-nums text-zinc-950">
                    ${cartSummary.finalTotal.toFixed(2)}
                  </span>
                </div>
                <button
                  type="button"
                  style={{ backgroundColor: targetDoc.cartDrawer.accentColor }}
                  onClick={() => {
                    onSetCartOpen(false);
                    onPageChange('checkout');
                  }}
                  className="w-full py-2 rounded-md text-xs font-semibold text-white hover:opacity-95"
                >
                  {targetDoc.cartDrawer.checkoutLabel}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      </StoreSdkProvider>
    );
  };

  const snapA = snapshots.find((s) => s.id === abSnapshotAId) ?? snapshots[0];
  const snapB = snapshots.find((s) => s.id === abSnapshotBId) ?? snapshots[1] ?? snapshots[0];

  const docA = snapA?.doc ?? doc;
  const docB = snapB?.doc ?? doc;
  const estAtcLive = computeEstimatedStorefrontAtc(doc, catalog);
  const estAtcA = computeEstimatedStorefrontAtc(docA, catalog);
  const estAtcB = computeEstimatedStorefrontAtc(docB, catalog);
  const estAtcDelta = Number((estAtcB - estAtcA).toFixed(1));

  const frameWidthLabel = splitView
    ? splitMode === 'ab'
      ? 'A/B Split'
      : 'Split · Desktop + 390px'
    : breakpoint === 'desktop'
      ? 'Fluid · 100%'
      : breakpoint === 'tablet'
        ? '768px'
        : '390px';

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-[#0D0F13] relative overflow-hidden">
      {/* Top Document & Multi-Page Tab Strip */}
      <div className="h-9 bg-[#14171D] border-b border-white/[0.08] px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {(
            [
              { id: 'home', label: tr(locale, 'pageHome'), icon: Home, nodeTarget: 'page-grid' },
              { id: 'pdp', label: tr(locale, 'pagePdp'), icon: FileText, nodeTarget: 'pdp-template' },
              { id: 'checkout', label: tr(locale, 'pageCheckout'), icon: CreditCard, nodeTarget: 'checkout-template' },
            ] as const
          ).map(({ id, label, icon: Icon, nodeTarget }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onPageChange(id);
                  if (id === 'checkout') onSetCartOpen(false);
                  if (!isPreview) onSelect(nodeTarget);
                }}
                className={`px-2.5 py-1.5 rounded-t text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#0D0F13] border-t-2 border-t-blue-500 border-x border-white/[0.08] text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            );
          })}

          <span className="font-mono text-[10px] text-zinc-500 tabular-nums px-1.5 hidden md:inline">
            {frameWidthLabel}
          </span>

          {activeSpacingBadge && (
            <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-mono text-[10px]">
              {activeSpacingBadge}
            </span>
          )}

          {isHeatmap && (
            <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-[10px] text-amber-200 whitespace-nowrap">
              <Flame className="w-3 h-3 text-amber-400" />
              <span>High ≥14% · Warm 9–13% · Low &lt;9%</span>
            </div>
          )}
          {isPreview && (
            <div className="px-2 py-0.5 rounded bg-blue-500/15 border border-blue-500/30 text-[10px] text-blue-300 font-medium whitespace-nowrap hidden lg:block">
              {tr(locale, 'previewHintBanner')}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-mono text-emerald-400 tabular-nums hidden sm:inline">
            {tr(locale, 'estAtc')}: {estAtcLive}%
          </span>
          <span className="text-[11px] text-zinc-500 font-mono tabular-nums hidden sm:inline">
            {Math.round(zoom * 100)}%
          </span>
        </div>
      </div>

      {/* Scrollable Dark Workspace Canvas */}
      <div
        className="flex-1 overflow-auto ide-canvas-bg p-5 pb-24"
        onClick={() => {
          if (!isPreview && activePage === 'home') onSelect('page-grid');
        }}
      >
        {splitView ? (
          splitMode === 'ab' ? (
            <div className="space-y-3 mx-auto">
              <div className="flex items-center justify-center gap-3 text-xs">
                <span className="font-mono text-zinc-400">
                  {tr(locale, 'abCompareLabel')} ({tr(locale, 'estAtc')}):
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums px-2 py-0.5 rounded ${
                    estAtcDelta >= 0
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {estAtcDelta >= 0 ? `+${estAtcDelta}%` : `${estAtcDelta}%`} vs {snapA?.name}
                </span>
              </div>

              <div className="flex items-start justify-center gap-4 mx-auto">
                <div className="space-y-2 w-[426px] shrink-0 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 bg-[#14171D] border border-white/[0.08] rounded px-2.5 py-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-mono text-zinc-400">{tr(locale, 'snapshotA')}:</span>
                      <select
                        value={abSnapshotAId}
                        onChange={(e) => onAbSnapshotAChange(e.target.value)}
                        aria-label="Select Snapshot A"
                        className="bg-[#0D0F13] border border-white/10 rounded px-1.5 py-0.5 text-xs text-zinc-100 max-w-[160px]"
                      >
                        {snapshots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-zinc-200 tabular-nums">
                      {tr(locale, 'estAtc')}: {estAtcA}%
                    </span>
                  </div>
                  {renderStorefrontFrame(docA, 'desktop', false, false)}
                </div>

                <div className="space-y-2 w-[426px] shrink-0 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 bg-[#14171D] border border-blue-500/30 rounded px-2.5 py-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-mono text-blue-300">{tr(locale, 'snapshotB')}:</span>
                      <select
                        value={abSnapshotBId}
                        onChange={(e) => onAbSnapshotBChange(e.target.value)}
                        aria-label="Select Snapshot B"
                        className="bg-[#0D0F13] border border-white/10 rounded px-1.5 py-0.5 text-xs text-zinc-100 max-w-[160px]"
                      >
                        {snapshots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-emerald-300 tabular-nums">
                      {tr(locale, 'estAtc')}: {estAtcB}%
                    </span>
                  </div>
                  {renderStorefrontFrame(docB, 'desktop', true, false)}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-start justify-center gap-4 mx-auto">
              <div className="space-y-1.5 flex-1 min-w-0 max-w-[520px]">
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>Desktop Frame (Fluid)</span>
                  <span className="text-emerald-400 tabular-nums">
                    {tr(locale, 'estAtc')}: {estAtcLive}%
                  </span>
                </div>
                {renderStorefrontFrame(doc, 'desktop', false, true)}
              </div>
              <div className="space-y-1.5 w-[312px] shrink-0 overflow-hidden">
                <div className="flex items-center justify-between text-[11px] font-mono text-blue-400">
                  <span>Mobile Frame (390px)</span>
                  <span className="text-emerald-400 tabular-nums">
                    {tr(locale, 'estAtc')}: {estAtcLive}%
                  </span>
                </div>
                {renderStorefrontFrame(doc, 'mobile', true, false)}
              </div>
            </div>
          )
        ) : (
          renderStorefrontFrame(doc, breakpoint, false, true)
        )}
      </div>

      {/* Bottom Floating Figma-Style Canvas Dock */}
      <div
        role="toolbar"
        aria-label="Canvas controls"
        className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#161A22]/95 border border-white/12 rounded-full px-3 py-1.5 shadow-2xl flex items-center gap-1.5 z-30"
      >
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Cmd+Z)"
          aria-label="Undo"
          className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Cmd+Shift+Z)"
          aria-label="Redo"
          className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-4 bg-white/12 mx-1" />

        <button
          type="button"
          onClick={() => onZoomChange(Math.max(0.6, Number((zoom - 0.1).toFixed(2))))}
          aria-label="Zoom out"
          className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/10"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(1)}
          title="Reset zoom to 100%"
          className="px-2 py-0.5 rounded text-[11px] font-mono tabular-nums text-zinc-200 hover:bg-white/10"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(Math.min(1.4, Number((zoom + 0.1).toFixed(2))))}
          aria-label="Zoom in"
          className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/10"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-4 bg-white/12 mx-1" />

        <button
          type="button"
          onClick={onToggleGuides}
          aria-pressed={showGuides}
          title="Toggle spacing rulers & guides"
          aria-label="Toggle spacing guides"
          className={`px-2 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 transition-colors ${
            showGuides
              ? 'bg-blue-600/30 text-blue-300 border border-blue-500/40'
              : 'text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
        >
          <Ruler className="w-3 h-3" />
          <span>{tr(locale, 'guides')}</span>
        </button>
      </div>
    </main>
  );
};
