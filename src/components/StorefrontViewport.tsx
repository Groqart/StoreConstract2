import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Copy,
  EyeOff,
  Flame,
  Heart,
  Minus,
  Plus,
  Redo2,
  Ruler,
  Search,
  ShoppingBag,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Breakpoint,
  CanvasMode,
  CartItem,
  InteractionState,
  ProductSku,
  StoreDocument,
} from '../engine/types';
import {
  calculateCartSummary,
  classifyConversionTier,
  formatUnitValue,
  getSkuById,
} from '../engine/storeEngine';
import { PRODUCT_CATALOG } from '../engine/initialData';
import { HeroVisualArtwork, ProductIllustration } from './ProductIllustration';

interface StorefrontViewportProps {
  doc: StoreDocument;
  selectedId: string;
  breakpoint: Breakpoint;
  canvasMode: CanvasMode;
  activeInspectorState: InteractionState;
  zoom: number;
  showGuides: boolean;
  canUndo: boolean;
  canRedo: boolean;
  cart: CartItem[];
  cartOpen: boolean;
  onSelect: (id: string) => void;
  onDuplicateCard: (cardId: string) => void;
  onHideNode: (nodeId: string) => void;
  onMoveCard: (cardId: string, dir: 'prev' | 'next') => void;
  onDeleteCard: (cardId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomChange: (zoom: number) => void;
  onToggleGuides: () => void;
  onAddToCart: (sku: ProductSku, size?: string) => void;
  onUpdateCartQty: (skuId: string, size: string, delta: number) => void;
  onRemoveCartItem: (skuId: string, size: string) => void;
  onSetCartOpen: (open: boolean) => void;
  onClearCart: () => void;
}

export const StorefrontViewport: React.FC<StorefrontViewportProps> = ({
  doc,
  selectedId,
  breakpoint,
  canvasMode,
  activeInspectorState,
  zoom,
  showGuides,
  canUndo,
  canRedo,
  cart,
  cartOpen,
  onSelect,
  onDuplicateCard,
  onHideNode,
  onMoveCard,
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
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Sneakers' | 'Hoodies' | 'Sale'>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'atc'>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [checkoutDone, setCheckoutDone] = useState(false);

  const isPreview = canvasMode === 'preview';
  const isHeatmap = canvasMode === 'heatmap';

  const frameWidthLabel =
    breakpoint === 'desktop' ? 'Fluid · 100%' : breakpoint === 'tablet' ? '768px' : '390px';

  const gridCols =
    breakpoint === 'mobile'
      ? 1
      : breakpoint === 'tablet'
        ? Math.min(2, typeof doc.grid.columns === 'number' ? doc.grid.columns : 2)
        : doc.grid.columns === 'auto-fit'
          ? 'repeat(auto-fit, minmax(210px, 1fr))'
          : `repeat(${doc.grid.columns}, minmax(0, 1fr))`;

  const cartSummary = calculateCartSummary(cart, doc.cartDrawer.freeShippingThreshold);

  const headerNode = doc.nodes['global-header'];
  const heroNode = doc.nodes['page-hero'];
  const catalogNode = doc.nodes['page-catalog'];
  const filtersNode = doc.nodes['page-filters'];
  const gridNode = doc.nodes['page-grid'];
  const footerNode = doc.nodes['global-footer'];
  const cartDrawerNode = doc.nodes['global-cart-drawer'];

  const showCartDrawerOverlay =
    cartOpen || (!isPreview && selectedId === 'global-cart-drawer' && cartDrawerNode?.visible);

  const rawCardIds = gridNode?.childrenIds ?? [];
  const filteredCardIds = rawCardIds.filter((cid) => {
    const node = doc.nodes[cid];
    const card = doc.cards[cid];
    if (!node || !card || !node.visible) return false;
    const sku = getSkuById(card.skuId, PRODUCT_CATALOG);
    if (categoryFilter === 'Sneakers' && sku.category !== 'Sneakers') return false;
    if (categoryFilter === 'Hoodies' && sku.category !== 'Hoodies') return false;
    if (categoryFilter === 'Sale' && !sku.compareAtPrice) return false;
    if (
      searchQuery.trim() &&
      !sku.title.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const sortedCardIds = [...filteredCardIds].sort((a, b) => {
    if (sortBy === 'featured') return 0;
    const skuA = getSkuById(doc.cards[a].skuId, PRODUCT_CATALOG);
    const skuB = getSkuById(doc.cards[b].skuId, PRODUCT_CATALOG);
    if (sortBy === 'price-asc') return skuA.price - skuB.price;
    if (sortBy === 'price-desc') return skuB.price - skuA.price;
    return skuB.analytics.addToCartRate - skuA.analytics.addToCartRate;
  });

  const handleSelectableClick = (id: string, e: React.MouseEvent) => {
    if (isPreview) return;
    e.stopPropagation();
    const node = doc.nodes[id];
    if (node?.locked) return;
    onSelect(id);
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-[#0D0F13] relative overflow-hidden">
      {/* Top Document Tab Strip */}
      <div className="h-9 bg-[#14171D] border-b border-white/[0.08] px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 bg-[#0D0F13] border-t-2 border-t-blue-500 border-x border-white/[0.08] rounded-t text-xs font-medium text-zinc-100 flex items-center gap-2">
            <span>Home Page</span>
            <span className="font-mono text-[10px] text-zinc-500 tabular-nums">
              {frameWidthLabel}
            </span>
          </div>
          {isHeatmap && (
            <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Conversion Heatmap</span>
              <span className="text-zinc-400">·</span>
              <span className="text-emerald-300">High ≥14%</span>
              <span className="text-amber-300">Warm 9–13%</span>
              <span className="text-rose-300">Low &lt;9%</span>
            </div>
          )}
          {isPreview && (
            <div className="px-2.5 py-0.5 rounded bg-blue-500/15 border border-blue-500/30 text-[11px] text-blue-300 font-medium">
              Live Interactive Preview — Click Add to Cart or Filters
            </div>
          )}
        </div>

        <div className="text-[11px] text-zinc-500 font-mono tabular-nums hidden sm:block">
          {Math.round(zoom * 100)}%
        </div>
      </div>

      {/* Scrollable Dark Workspace Canvas */}
      <div
        className="flex-1 overflow-auto ide-canvas-bg p-5 pb-24"
        onClick={() => {
          if (!isPreview) onSelect('page-grid');
        }}
      >
        {/* Scaled Storefront Frame */}
        <div
          data-testid="storefront-frame"
          style={{
            width:
              breakpoint === 'desktop'
                ? '100%'
                : breakpoint === 'tablet'
                  ? '768px'
                  : '390px',
            maxWidth: breakpoint === 'desktop' ? '920px' : undefined,
            transform: zoom === 1 ? undefined : `scale(${zoom})`,
            transformOrigin: 'top center',
          }}
          className="mx-auto bg-white text-zinc-900 rounded-lg shadow-[0_24px_80px_rgba(0,0,0,0.65)] border border-white/10 transition-all duration-200 relative overflow-hidden"
        >
          {/* 1. STOREFRONT HEADER (Global) */}
          {headerNode?.visible && (
            <div
              onClick={(e) => handleSelectableClick('global-header', e)}
              className={`relative border-b border-zinc-200 px-6 py-3.5 flex items-center justify-between gap-4 bg-white ${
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

              <div className="font-display font-bold text-lg tracking-tight text-zinc-950 whitespace-nowrap shrink-0">
                {doc.header.brandName}
              </div>

              {breakpoint !== 'mobile' && (
                <nav aria-label="Store navigation" className="flex items-center gap-6 text-xs font-medium text-zinc-600">
                  {doc.header.navLinks.map((link) => (
                    <button
                      key={link}
                      type="button"
                      onClick={(e) => {
                        if (isPreview) {
                          e.stopPropagation();
                          if (link === 'Sneakers' || link === 'Hoodies') {
                            setCategoryFilter(link);
                          } else {
                            setCategoryFilter('All');
                          }
                        }
                      }}
                      className="hover:text-zinc-950 transition-colors whitespace-nowrap"
                    >
                      {link}
                    </button>
                  ))}
                </nav>
              )}

              <div className="flex items-center gap-2.5 shrink-0">
                {doc.header.showSearch && (
                  <button
                    type="button"
                    aria-label="Search store"
                    onClick={(e) => {
                      if (isPreview) e.stopPropagation();
                    }}
                    className="p-1.5 rounded-md text-zinc-700 hover:bg-zinc-100"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                )}
                {doc.header.showWishlist && (
                  <button
                    type="button"
                    aria-label="Wishlist"
                    onClick={(e) => {
                      if (isPreview) e.stopPropagation();
                    }}
                    className="p-1.5 rounded-md text-zinc-700 hover:bg-zinc-100"
                  >
                    <Heart className="w-4 h-4" />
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
                  className="relative p-1.5 rounded-md text-zinc-900 hover:bg-zinc-100 flex items-center gap-1"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {cartSummary.itemCount > 0 && (
                    <span className="min-w-[16px] h-4 px-1 rounded-full bg-zinc-950 text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                      {cartSummary.itemCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* 2. HERO BANNER */}
          {heroNode?.visible && (
            <section
              onClick={(e) => handleSelectableClick('page-hero', e)}
              className={`relative px-6 pt-5 pb-4 ${
                !isPreview && selectedId === 'page-hero'
                  ? 'ring-2 ring-inset ring-blue-500'
                  : !isPreview
                    ? 'hover:ring-1 hover:ring-inset hover:ring-blue-400/50 cursor-pointer'
                    : ''
              }`}
            >
              {!isPreview && selectedId === 'page-hero' && (
                <span className="absolute top-2 left-6 px-1.5 py-0.5 bg-blue-600 text-white text-[10px] font-medium rounded z-20">
                  Hero Banner
                </span>
              )}

              <div
                className={`grid gap-4 ${
                  breakpoint === 'mobile' ? 'grid-cols-1' : 'grid-cols-12'
                }`}
              >
                {/* Main Hero Card */}
                <div
                  style={{
                    paddingTop: `${doc.hero.paddingY}px`,
                    paddingBottom: `${doc.hero.paddingY}px`,
                  }}
                  className={`${
                    breakpoint === 'mobile' ? 'col-span-1' : 'col-span-8'
                  } rounded-xl bg-gradient-to-br from-zinc-100 via-zinc-50 to-slate-100 border border-zinc-200/80 px-6 flex ${
                    breakpoint === 'mobile' ? 'flex-col gap-4' : 'items-center justify-between gap-6'
                  }`}
                >
                  <div
                    className={`max-w-sm ${
                      doc.hero.alignment === 'center'
                        ? 'text-center mx-auto'
                        : doc.hero.alignment === 'right'
                          ? 'text-right ml-auto'
                          : 'text-left'
                    }`}
                  >
                    <h1 className="font-display font-bold text-2xl sm:text-[26px] leading-[1.15] tracking-tight text-zinc-950 text-balance">
                      {doc.hero.headline}
                    </h1>
                    <p className="mt-2.5 text-xs sm:text-[13px] leading-relaxed text-zinc-600">
                      {doc.hero.subtitle}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        if (isPreview) {
                          e.stopPropagation();
                          setCategoryFilter('All');
                        }
                      }}
                      style={{ backgroundColor: doc.hero.ctaBg }}
                      className="mt-4 px-4 py-2 rounded-md text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                    >
                      {doc.hero.ctaLabel}
                    </button>
                  </div>

                  <div className="w-full sm:w-52 shrink-0">
                    <HeroVisualArtwork />
                  </div>
                </div>

                {/* Secondary Feature Card */}
                {breakpoint !== 'mobile' && (
                  <div
                    style={{ backgroundColor: doc.hero.accentCardBg }}
                    className="col-span-4 rounded-xl border border-zinc-200/80 p-4 flex flex-col justify-between overflow-hidden"
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
                      <span>Capsule 04</span>
                      <span className="font-mono tabular-nums">480 GSM</span>
                    </div>
                    <div className="flex items-center justify-center gap-1 my-2">
                      <div className="w-24 h-24">
                        <ProductIllustration artworkId="hoodie-obsidian" />
                      </div>
                      <div className="w-24 h-24 -ml-6">
                        <ProductIllustration artworkId="hoodie-sand" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-900">
                        Heavyweight Fleece
                      </span>
                      <span className="text-xs font-mono tabular-nums text-zinc-600">
                        From $74
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 3. PRODUCT CATALOG */}
          {catalogNode?.visible && (
            <section
              onClick={(e) => handleSelectableClick('page-catalog', e)}
              className={`relative ${
                !isPreview && selectedId === 'page-catalog'
                  ? 'ring-2 ring-inset ring-emerald-500'
                  : ''
              }`}
            >
              {/* Filters Bar */}
              {filtersNode?.visible && (
                <div
                  onClick={(e) => handleSelectableClick('page-filters', e)}
                  className={`px-6 py-3 border-y border-zinc-100 flex flex-wrap items-center justify-between gap-3 bg-white ${
                    !isPreview && selectedId === 'page-filters'
                      ? 'ring-2 ring-inset ring-blue-500'
                      : !isPreview
                        ? 'hover:bg-zinc-50/70 cursor-pointer'
                        : ''
                  }`}
                >
                  <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg">
                    {(['All', 'Sneakers', 'Hoodies', 'Sale'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCategoryFilter(cat);
                        }}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          categoryFilter === cat
                            ? 'bg-white text-zinc-950 shadow-sm'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {cat === 'Sale' ? 'On Sale' : cat}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {doc.filters.showSearchInput && (
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          placeholder="Search catalog..."
                          aria-label="Search catalog products"
                          className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-zinc-200 bg-zinc-50 text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 w-36 sm:w-44"
                        />
                      </div>
                    )}
                    {doc.filters.showSortSelect && (
                      <select
                        value={sortBy}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setSortBy(e.target.value as typeof sortBy)
                        }
                        aria-label="Sort catalog"
                        className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-200 bg-white text-zinc-700 focus:outline-none focus:border-zinc-400"
                      >
                        <option value="featured">Featured</option>
                        <option value="price-asc">Price: Low to High</option>
                        <option value="price-desc">Price: High to Low</option>
                        <option value="atc">Top Converting</option>
                      </select>
                    )}
                  </div>
                </div>
              )}

              {/* ITEM GRID */}
              {gridNode?.visible && (
                <div
                  onClick={(e) => handleSelectableClick('page-grid', e)}
                  style={{
                    paddingLeft: `${doc.grid.paddingX}px`,
                    paddingRight: `${doc.grid.paddingX}px`,
                    paddingTop: `${doc.grid.paddingY}px`,
                    paddingBottom: `${doc.grid.paddingY}px`,
                  }}
                  className={`relative ${
                    !isPreview && selectedId === 'page-grid'
                      ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/20'
                      : ''
                  }`}
                >
                  {!isPreview && selectedId === 'page-grid' && (
                    <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-blue-600">
                      <span>
                        Item Grid · {doc.grid.columns} cols · gap {doc.grid.rowGap}×{doc.grid.colGap}px
                      </span>
                      <span>pad {doc.grid.paddingY}×{doc.grid.paddingX}px</span>
                    </div>
                  )}

                  {sortedCardIds.length === 0 ? (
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
                      data-testid="item-grid"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: gridCols,
                        rowGap: `${doc.grid.rowGap}px`,
                        columnGap: `${doc.grid.colGap}px`,
                      }}
                    >
                      {sortedCardIds.map((cardId, idx) => {
                        const card = doc.cards[cardId];
                        const node = doc.nodes[cardId];
                        if (!card || !node) return null;
                        const sku = getSkuById(card.skuId, PRODUCT_CATALOG);
                        const isSelected = !isPreview && selectedId === cardId;
                        const isHovered = hoveredCardId === cardId;

                        const previewState: InteractionState = isSelected
                          ? activeInspectorState
                          : isHovered
                            ? 'hover'
                            : 'normal';

                        const stateStyle = card.states[previewState];
                        const activeSize =
                          selectedSizes[cardId] ?? sku.sizes[Math.min(1, sku.sizes.length - 1)];

                        const tier = classifyConversionTier(sku.analytics.addToCartRate);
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

                        return (
                          <div
                            key={cardId}
                            data-testid={`product-card-${cardId}`}
                            onMouseEnter={() => setHoveredCardId(cardId)}
                            onMouseLeave={() => setHoveredCardId(null)}
                            onClick={(e) => handleSelectableClick(cardId, e)}
                            style={{
                              backgroundColor: stateStyle.cardBg,
                              borderColor: isSelected ? '#3B82F6' : stateStyle.borderColor,
                              borderRadius: formatUnitValue(card.cardRadius),
                              padding: `${card.cardPadding}px`,
                              transform: `translateY(${stateStyle.cardLiftY}px)`,
                            }}
                            className={`relative border transition-all duration-150 flex flex-col ${shadowClass} ${
                              isSelected
                                ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white z-10'
                                : !isPreview
                                  ? 'hover:border-blue-300 cursor-pointer'
                                  : ''
                            }`}
                          >
                            {/* Spacing Rulers & Guides around Selected Card */}
                            {isSelected && showGuides && (
                              <>
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-blue-600 text-white font-mono text-[9px] rounded shadow-sm whitespace-nowrap z-20"
                                >
                                  gap {doc.grid.rowGap}px
                                </div>
                                <div
                                  aria-hidden="true"
                                  className="pointer-events-none absolute top-1/2 -left-1 -translate-x-full -translate-y-1/2 px-1 py-0.5 bg-indigo-600 text-white font-mono text-[9px] rounded shadow-sm whitespace-nowrap z-20"
                                >
                                  {doc.grid.colGap}px
                                </div>
                              </>
                            )}

                            {/* Context Mini-Bar directly above Selected Card */}
                            {isSelected && (
                              <div
                                role="toolbar"
                                aria-label="Selected card actions"
                                onClick={(e) => e.stopPropagation()}
                                className="absolute -top-10 left-0 bg-[#14171D] text-zinc-100 border border-white/15 rounded-md shadow-xl px-1.5 py-1 flex items-center gap-0.5 z-30 whitespace-nowrap"
                              >
                                <button
                                  type="button"
                                  title="Duplicate card"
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
                                  disabled={idx === sortedCardIds.length - 1}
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
                                <button
                                  type="button"
                                  title="Delete card"
                                  aria-label="Delete card"
                                  onClick={() => onDeleteCard(cardId)}
                                  className="p-1 rounded hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}

                            {/* Product Image Container */}
                            <div className="relative h-36 rounded-md bg-zinc-100 flex items-center justify-center p-2 overflow-hidden mb-2.5">
                              <div
                                style={{
                                  transform: `scale(${stateStyle.imageScale})`,
                                }}
                                className="w-full h-full flex items-center justify-center transition-transform duration-150"
                              >
                                <ProductIllustration
                                  artworkId={sku.artworkId}
                                  className={`max-h-full ${
                                    card.imageFit === 'cover' ? 'w-full scale-110' : 'w-auto'
                                  }`}
                                />
                              </div>

                              {/* Optional Sale Badge (marketplace & quick-order) */}
                              {card.showSaleBadge && sku.badge && card.preset !== 'minimal' && (
                                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-zinc-900/85 text-white text-[10px] font-medium">
                                  {sku.badge}
                                </span>
                              )}

                              {/* Heatmap Conversion Layer */}
                              {isHeatmap && (
                                <div
                                  className={`absolute inset-0 bg-gradient-to-t ${heatmapBg} border rounded-md p-2 flex flex-col justify-between pointer-events-none`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                        tier === 'high'
                                          ? 'bg-emerald-600 text-white'
                                          : tier === 'medium'
                                            ? 'bg-amber-500 text-zinc-950'
                                            : 'bg-rose-600 text-white'
                                      }`}
                                    >
                                      {tier === 'high'
                                        ? 'High Conv.'
                                        : tier === 'medium'
                                          ? 'Warm'
                                          : 'Low ATC'}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-zinc-950/80 text-white font-mono text-[10px] tabular-nums">
                                      {sku.analytics.addToCartRate}% ATC
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] font-mono tabular-nums bg-zinc-950/75 text-zinc-100 px-2 py-1 rounded">
                                    <span>{sku.analytics.views.toLocaleString()} views</span>
                                    <span>${sku.analytics.revenue.toLocaleString()}</span>
                                  </div>
                                </div>
                              )}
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
                                <span className="text-[11px] text-zinc-500 font-medium">
                                  {sku.category}
                                </span>
                              )}

                              <h3 className="text-[13px] font-semibold text-zinc-900 leading-snug mt-0.5">
                                {card.bindings.titleField === 'product.sku'
                                  ? sku.sku
                                  : sku.title}
                              </h3>

                              <div className="flex items-baseline gap-2 mt-1">
                                <span
                                  className={`text-sm text-zinc-950 tabular-nums ${
                                    card.priceTypography === 'mono'
                                      ? 'font-mono font-semibold'
                                      : card.priceTypography === 'medium'
                                        ? 'font-medium'
                                        : 'font-bold'
                                  }`}
                                >
                                  ${sku.price.toFixed(2)}
                                </span>
                                {card.showOriginalPrice && sku.compareAtPrice && (
                                  <span className="text-xs text-zinc-400 line-through tabular-nums">
                                    ${sku.compareAtPrice.toFixed(2)}
                                  </span>
                                )}
                              </div>

                              {/* Smart Card Preset: Quick-Order inline size selector */}
                              {card.preset === 'quick-order' && (
                                <div
                                  className="mt-2.5 w-full flex flex-wrap gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {sku.sizes.slice(0, 4).map((sz) => (
                                    <button
                                      key={sz}
                                      type="button"
                                      onClick={() =>
                                        setSelectedSizes((prev) => ({
                                          ...prev,
                                          [cardId]: sz,
                                        }))
                                      }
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

                            {/* Action Button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                if (isPreview) {
                                  e.stopPropagation();
                                  onAddToCart(sku, activeSize);
                                  onSetCartOpen(true);
                                }
                              }}
                              style={{
                                backgroundColor: stateStyle.buttonBg,
                                color: stateStyle.buttonText,
                                borderRadius: formatUnitValue(card.buttonRadius),
                              }}
                              className="mt-3 w-full py-2 px-3 text-xs font-semibold transition-colors"
                            >
                              {card.buttonLabel}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* 4. GLOBAL FOOTER */}
          {footerNode?.visible && (
            <footer
              onClick={(e) => handleSelectableClick('global-footer', e)}
              className={`border-t border-zinc-200 bg-zinc-50 px-6 py-5 text-xs text-zinc-600 flex flex-wrap items-center justify-between gap-4 ${
                !isPreview && selectedId === 'global-footer'
                  ? 'ring-2 ring-inset ring-violet-500'
                  : !isPreview
                    ? 'hover:ring-1 hover:ring-inset hover:ring-violet-400/50 cursor-pointer'
                    : ''
              }`}
            >
              <div>
                <div className="font-display font-bold text-zinc-900 text-sm">
                  {doc.header.brandName}
                </div>
                <p className="mt-1 text-zinc-500">{doc.footer.copyright}</p>
              </div>
              {doc.footer.showNewsletter && (
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="email"
                    placeholder="Drop alerts email..."
                    aria-label="Newsletter email"
                    className="px-3 py-1.5 rounded-md border border-zinc-300 bg-white text-zinc-900 text-xs w-44"
                  />
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-md bg-zinc-900 text-white font-medium text-xs"
                  >
                    Join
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
              className="absolute top-0 right-0 w-80 max-w-full h-[560px] max-h-full bg-white border-l border-b border-zinc-200 rounded-bl-xl shadow-2xl z-40 flex flex-col"
            >
              <div className="px-4 py-3.5 border-b border-zinc-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-zinc-900" />
                  <span className="font-semibold text-sm text-zinc-950">
                    {doc.cartDrawer.title} ({cartSummary.itemCount})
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

              {/* Free shipping bar */}
              <div className="px-4 py-2.5 bg-zinc-50 border-b border-zinc-100 text-xs">
                <div className="flex items-center justify-between text-zinc-700 mb-1.5">
                  <span>
                    {cartSummary.remainingForFreeShipping === 0
                      ? 'Free express shipping unlocked'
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
                      Order #1048 Confirmed
                    </div>
                    <p className="text-xs text-zinc-500">
                      Simulated checkout flow succeeded inside Store Engine Preview.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCheckoutDone(false)}
                      className="mt-2 px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-md"
                    >
                      Continue Testing
                    </button>
                  </div>
                ) : cart.length === 0 ? (
                  <div className="py-12 text-center text-xs text-zinc-500">
                    Your bag is empty. Click Add to Cart on any product card in Preview mode.
                  </div>
                ) : (
                  cart.map((item) => {
                    const sku = getSkuById(item.skuId, PRODUCT_CATALOG);
                    return (
                      <div
                        key={`${item.skuId}-${item.size}`}
                        className="flex gap-3 pb-3 border-b border-zinc-100"
                      >
                        <div className="w-16 h-16 rounded bg-zinc-100 flex items-center justify-center p-1 shrink-0">
                          <ProductIllustration artworkId={sku.artworkId} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-zinc-900 truncate">
                            {sku.title}
                          </div>
                          <div className="text-[11px] text-zinc-500 font-mono">
                            Size {item.size} · ${sku.price.toFixed(2)}
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <div className="inline-flex items-center border border-zinc-200 rounded">
                              <button
                                type="button"
                                aria-label={`Decrease quantity for ${sku.title}`}
                                onClick={() => onUpdateCartQty(item.skuId, item.size, -1)}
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
                                onClick={() => onUpdateCartQty(item.skuId, item.size, 1)}
                                className="p-1 text-zinc-600 hover:bg-zinc-100"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveCartItem(item.skuId, item.size)}
                              className="text-[11px] text-zinc-400 hover:text-rose-600"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {cart.length > 0 && !checkoutDone && (
                <div className="p-4 border-t border-zinc-200 bg-zinc-50 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-zinc-600">Subtotal</span>
                    <span className="font-bold font-mono tabular-nums text-zinc-950">
                      ${cartSummary.subtotal.toFixed(2)}
                    </span>
                  </div>
                  <button
                    type="button"
                    style={{ backgroundColor: doc.cartDrawer.accentColor }}
                    onClick={() => {
                      setCheckoutDone(true);
                      onClearCart();
                    }}
                    className="w-full py-2.5 rounded-md text-xs font-semibold text-white hover:opacity-95"
                  >
                    {doc.cartDrawer.checkoutLabel}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Floating Figma-Style Canvas Dock (Never overlaps site navigation) */}
      <div
        role="toolbar"
        aria-label="Canvas controls"
        className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#161A22]/95 backdrop-blur-md border border-white/12 rounded-full px-3 py-1.5 shadow-2xl flex items-center gap-1.5 z-30"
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
          <span>Guides</span>
        </button>
      </div>
    </main>
  );
};
