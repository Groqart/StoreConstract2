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
  ZoomIn,
  ZoomOut,
  Zap,
} from 'lucide-react';
import {
  Breakpoint,
  CanvasMode,
  CartItem,
  InteractionState,
  ProductSku,
  SmartCardPreset,
  StoreDocument,
} from '../engine/types';
import {
  calculateCartSummary,
  classifyConversionTier,
  computeOpportunityScore,
  getCrossSellSuggestions,
  getSkuById,
  resolveCardEffectiveStyles,
  resolveCardRenderState,
  resolveGridForBreakpoint,
  resolveHeroForBreakpoint,
} from '../engine/storeEngine';
import { HeroVisualArtwork, ProductIllustration } from './ProductIllustration';

interface StorefrontViewportProps {
  doc: StoreDocument;
  catalog: ProductSku[];
  selectedId: string;
  breakpoint: Breakpoint;
  splitView: boolean;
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
  onMoveCard: (cardId: string, dir: 'prev' | 'next' | 'top') => void;
  onReorderCards: (sourceCardId: string, targetCardId: string) => void;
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
}

export const StorefrontViewport: React.FC<StorefrontViewportProps> = ({
  doc,
  catalog,
  selectedId,
  breakpoint,
  splitView,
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
  onReorderCards,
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
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Sneakers' | 'Hoodies' | 'Sale'>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'atc'>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | undefined>(undefined);
  const [checkoutDone, setCheckoutDone] = useState(false);

  const isPreview = canvasMode === 'preview';
  const isHeatmap = canvasMode === 'heatmap';

  const cartSummary = calculateCartSummary(
    cart,
    doc.cartDrawer.freeShippingThreshold,
    catalog,
    appliedPromo,
  );
  const crossSells = getCrossSellSuggestions(cart, catalog);

  const rawCardIds = doc.nodes['page-grid']?.childrenIds ?? [];
  const filteredCardIds = rawCardIds.filter((cid) => {
    const node = doc.nodes[cid];
    const card = doc.cards[cid];
    if (!node || !card || !node.visible) return false;
    const sku = getSkuById(card.skuId, catalog);
    if (categoryFilter === 'Sneakers' && sku.category !== 'Sneakers') return false;
    if (categoryFilter === 'Hoodies' && sku.category !== 'Hoodies') return false;
    if (categoryFilter === 'Sale' && !sku.compareAtPrice) return false;
    if (
      searchQuery.trim() &&
      !sku.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !sku.sku.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const sortedCardIds = [...filteredCardIds].sort((a, b) => {
    if (sortBy === 'featured') return 0;
    const skuA = getSkuById(doc.cards[a].skuId, catalog);
    const skuB = getSkuById(doc.cards[b].skuId, catalog);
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

  const renderStorefrontFrame = (bp: Breakpoint, isSecondaryMobile = false) => {
    const resolvedGrid = resolveGridForBreakpoint(doc.grid, bp);
    const resolvedHero = resolveHeroForBreakpoint(doc.hero, bp);

    const gridCols =
      resolvedGrid.columns === 'auto-fit'
        ? 'repeat(auto-fit, minmax(195px, 1fr))'
        : `repeat(${resolvedGrid.columns}, minmax(0, 1fr))`;

    const tickerNode = doc.nodes['global-promo-ticker'];
    const headerNode = doc.nodes['global-header'];
    const heroNode = doc.nodes['page-hero'];
    const trustNode = doc.nodes['page-trust-badges'];
    const featuredNode = doc.nodes['page-featured-collection'];
    const catalogNode = doc.nodes['page-catalog'];
    const filtersNode = doc.nodes['page-filters'];
    const gridNode = doc.nodes['page-grid'];
    const footerNode = doc.nodes['global-footer'];
    const cartDrawerNode = doc.nodes['global-cart-drawer'];

    const showCartDrawerOverlay =
      !isSecondaryMobile &&
      (cartOpen || (!isPreview && selectedId === 'global-cart-drawer' && cartDrawerNode?.visible));

    return (
      <div
        data-testid={isSecondaryMobile ? 'storefront-frame-mobile' : 'storefront-frame'}
        style={{
          width:
            bp === 'desktop'
              ? '100%'
              : bp === 'tablet'
                ? '768px'
                : '390px',
          maxWidth: bp === 'desktop' ? (splitView ? '520px' : '920px') : undefined,
          transform: isSecondaryMobile
            ? 'scale(0.8)'
            : !splitView && zoom !== 1
              ? `scale(${zoom})`
              : undefined,
          transformOrigin: isSecondaryMobile ? 'top left' : 'top center',
          fontFamily:
            doc.themeTokens.fontBody === 'JetBrains Mono'
              ? 'var(--font-mono)'
              : 'var(--font-sans)',
        }}
        className={`${
          splitView ? 'shrink-0' : 'mx-auto'
        } bg-white text-zinc-900 rounded-lg shadow-[0_24px_80px_rgba(0,0,0,0.65)] border border-white/10 transition-all duration-200 relative overflow-hidden`}
      >
        {/* 0. GLOBAL PROMO TICKER */}
        {tickerNode?.visible && (
          <div
            onClick={(e) => handleSelectableClick('global-promo-ticker', e)}
            style={{
              backgroundColor: doc.promoTicker.bgColor,
              color: doc.promoTicker.textColor,
            }}
            className={`px-4 py-1.5 text-[10px] font-semibold tracking-wider text-center uppercase cursor-pointer ${
              !isPreview && selectedId === 'global-promo-ticker'
                ? 'ring-2 ring-inset ring-violet-400'
                : ''
            }`}
          >
            {doc.promoTicker.text}
          </div>
        )}

        {/* 1. STOREFRONT HEADER (Global) */}
        {headerNode?.visible && (
          <div
            onClick={(e) => handleSelectableClick('global-header', e)}
            className={`relative border-b border-zinc-200 px-5 py-3.5 flex items-center justify-between gap-4 bg-white ${
              doc.header.sticky ? 'sticky top-0 z-20' : ''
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

            <div className="font-display font-bold text-lg tracking-tight text-zinc-950 whitespace-nowrap shrink-0">
              {doc.header.brandName}
            </div>

            {bp !== 'mobile' && (
              <nav aria-label="Store navigation" className="flex items-center gap-5 text-xs font-medium text-zinc-600">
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

            <div className="flex items-center gap-2 shrink-0">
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
            className={`relative px-5 pt-5 pb-4 ${
              !isPreview && selectedId === 'page-hero'
                ? 'ring-2 ring-inset ring-blue-500'
                : !isPreview
                  ? 'hover:ring-1 hover:ring-inset hover:ring-blue-400/50 cursor-pointer'
                  : ''
            }`}
          >
            {!isPreview && selectedId === 'page-hero' && (
              <span className="absolute top-2 left-5 px-1.5 py-0.5 bg-blue-600 text-white text-[10px] font-medium rounded z-20">
                Hero Banner ({bp})
              </span>
            )}

            <div className={`grid gap-4 ${bp === 'mobile' ? 'grid-cols-1' : 'grid-cols-12'}`}>
              <div
                style={{
                  paddingTop: `${resolvedHero.paddingY}px`,
                  paddingBottom: `${resolvedHero.paddingY}px`,
                }}
                className={`${
                  bp === 'mobile' ? 'col-span-1' : 'col-span-8'
                } rounded-xl bg-gradient-to-br from-zinc-100 via-zinc-50 to-slate-100 border border-zinc-200/80 px-6 flex overflow-hidden ${
                  bp === 'mobile' ? 'flex-col gap-4' : 'items-center justify-between gap-4'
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
                  <h1
                    style={{
                      fontSize: `${resolvedHero.headlineSize}px`,
                      fontFamily:
                        doc.themeTokens.fontHeading === 'Outfit'
                          ? 'var(--font-display)'
                          : 'var(--font-sans)',
                    }}
                    className="font-bold leading-[1.15] tracking-tight text-zinc-950 text-balance"
                  >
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

                <div className="w-full sm:w-44 shrink-0">
                  <HeroVisualArtwork />
                </div>
              </div>

              {bp !== 'mobile' && (
                <div
                  style={{ backgroundColor: doc.hero.accentCardBg }}
                  className="col-span-4 rounded-xl border border-zinc-200/80 p-4 flex flex-col justify-between overflow-hidden"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
                    <span>Capsule 04</span>
                    <span className="font-mono tabular-nums">480 GSM</span>
                  </div>
                  <div className="flex items-center justify-center gap-1 my-2">
                    <div className="w-20 h-20">
                      <ProductIllustration artworkId="hoodie-obsidian" />
                    </div>
                    <div className="w-20 h-20 -ml-5">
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

        {/* 2B. TRUST BADGES STRIP */}
        {trustNode?.visible && (
          <section
            onClick={(e) => handleSelectableClick('page-trust-badges', e)}
            className={`mx-5 mb-4 rounded-lg border border-zinc-200 bg-zinc-50/80 px-4 py-3 grid gap-3 ${
              bp === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'
            } ${
              !isPreview && selectedId === 'page-trust-badges'
                ? 'ring-2 ring-blue-500'
                : !isPreview
                  ? 'hover:border-blue-300 cursor-pointer'
                  : ''
            }`}
          >
            {doc.trustBadges.items.map((item, idx) => (
              <div key={item.id} className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-md bg-white border border-zinc-200 flex items-center justify-center text-zinc-700 shrink-0">
                  {idx === 0 ? (
                    <Truck className="w-3.5 h-3.5" />
                  ) : idx === 1 ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900 truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    {item.subtitle}
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* 2C. FEATURED COLLECTION */}
        {featuredNode?.visible && (
          <section
            onClick={(e) => handleSelectableClick('page-featured-collection', e)}
            className={`mx-5 mb-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 ${
              !isPreview && selectedId === 'page-featured-collection'
                ? 'ring-2 ring-blue-500'
                : !isPreview
                  ? 'hover:border-blue-300 cursor-pointer'
                  : ''
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-display text-sm font-bold text-zinc-950">
                  {doc.featuredCollection.title}
                </h2>
                <p className="text-[11px] text-zinc-500">
                  {doc.featuredCollection.subtitle}
                </p>
              </div>
              <span className="text-[10px] font-mono text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                Pinned Capsule
              </span>
            </div>
            <div className={`grid gap-3 ${bp === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'}`}>
              {doc.featuredCollection.pinnedSkuIds.map((sid) => {
                const sku = getSkuById(sid, catalog);
                return (
                  <div
                    key={sid}
                    className="bg-white border border-zinc-200 rounded-md p-2.5 flex items-center gap-3"
                  >
                    <div className="w-12 h-12 rounded bg-zinc-100 flex items-center justify-center p-1 shrink-0">
                      <ProductIllustration artworkId={sku.artworkId} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-900 truncate">
                        {sku.title}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-zinc-600">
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
                        Add
                      </button>
                    )}
                  </div>
                );
              })}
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
                className={`px-5 py-3 border-y border-zinc-100 flex flex-wrap items-center justify-between gap-3 bg-white ${
                  !isPreview && selectedId === 'page-filters'
                    ? 'ring-2 ring-inset ring-blue-500'
                    : !isPreview
                      ? 'hover:bg-zinc-50/70 cursor-pointer'
                      : ''
                }`}
              >
                <div
                  className={
                    doc.filters.styleVariant === 'underline'
                      ? 'flex items-center gap-4 border-b border-zinc-200'
                      : 'flex items-center gap-1 bg-zinc-100 p-1 rounded-lg'
                  }
                >
                  {(['All', 'Sneakers', 'Hoodies', 'Sale'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCategoryFilter(cat);
                      }}
                      className={
                        doc.filters.styleVariant === 'underline'
                          ? `pb-1.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                              categoryFilter === cat
                                ? 'border-zinc-950 text-zinc-950'
                                : 'border-transparent text-zinc-500 hover:text-zinc-900'
                            }`
                          : `px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                              categoryFilter === cat
                                ? 'bg-white text-zinc-950 shadow-sm'
                                : 'text-zinc-600 hover:text-zinc-900'
                            }`
                      }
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
                        className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-zinc-200 bg-zinc-50 text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 w-36"
                      />
                    </div>
                  )}
                  {doc.filters.showSortSelect && (
                    <select
                      value={sortBy}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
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
                {!isPreview && selectedId === 'page-grid' && (
                  <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-blue-600">
                    <span>
                      Item Grid ({bp}) · {resolvedGrid.columns} cols · gap {resolvedGrid.rowGap}×{resolvedGrid.colGap}px
                    </span>
                    <span>pad {resolvedGrid.paddingY}×{resolvedGrid.paddingX}px</span>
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
                    data-testid={isSecondaryMobile ? 'item-grid-mobile' : 'item-grid'}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: gridCols,
                      rowGap: `${resolvedGrid.rowGap}px`,
                      columnGap: `${resolvedGrid.colGap}px`,
                    }}
                  >
                    {sortedCardIds.map((cardId, idx) => {
                      const card = doc.cards[cardId];
                      const node = doc.nodes[cardId];
                      if (!card || !node) return null;
                      const sku = getSkuById(card.skuId, catalog);
                      const isSelected = !isPreview && !isSecondaryMobile && selectedId === cardId;
                      const isHovered = hoveredCardId === cardId;

                      const previewState: InteractionState = isSelected
                        ? activeInspectorState
                        : isHovered
                          ? 'hover'
                          : 'normal';

                      const { stateStyle, cardRadius, buttonRadius } =
                        resolveCardEffectiveStyles(doc, card, previewState);

                      const renderState = resolveCardRenderState(card, sku);
                      const activeVariant =
                        sku.variants?.find((v) => v.id === selectedVariants[cardId]) ??
                        sku.variants?.[0];
                      const effectiveArtwork = activeVariant?.artworkId ?? sku.artworkId;
                      const effectivePrice = sku.price + (activeVariant?.priceDelta ?? 0);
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

                      return (
                        <div
                          key={cardId}
                          data-testid={`product-card-${cardId}`}
                          draggable={!isPreview && !node.locked && !isSecondaryMobile}
                          onDragStart={(e) => {
                            if (isPreview) return;
                            setDraggedCardId(cardId);
                            e.dataTransfer.setData('application/store-card-id', cardId);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragOver={(e) => {
                            if (isPreview) return;
                            e.preventDefault();
                            if (dragOverCardId !== cardId) setDragOverCardId(cardId);
                          }}
                          onDragLeave={() => {
                            if (dragOverCardId === cardId) setDragOverCardId(null);
                          }}
                          onDrop={(e) => {
                            if (isPreview) return;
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
                          onClick={(e) => handleSelectableClick(cardId, e)}
                          style={{
                            backgroundColor: stateStyle.cardBg,
                            borderColor:
                              dragOverCardId === cardId
                                ? '#8B5CF6'
                                : isSelected
                                  ? '#3B82F6'
                                  : stateStyle.borderColor,
                            borderRadius: cardRadius,
                            padding: `${card.cardPadding}px`,
                            transform: `translateY(${stateStyle.cardLiftY}px)`,
                          }}
                          className={`group/card relative border transition-all duration-150 flex flex-col ${shadowClass} ${
                            dragOverCardId === cardId
                              ? 'ring-2 ring-violet-500'
                              : isSelected
                                ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white z-10'
                                : !isPreview
                                  ? 'hover:border-blue-300 cursor-pointer'
                                  : ''
                          }`}
                        >
                          {/* Active State Badge Indicator on Selected Card */}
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

                          {/* Spacing Rulers & Guides around Selected Card */}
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
                          {isSelected && (
                            <div
                              role="toolbar"
                              aria-label="Selected card actions"
                              onClick={(e) => e.stopPropagation()}
                              className="absolute -top-10 left-0 bg-[#14171D] text-zinc-100 border border-white/15 rounded-md shadow-xl px-1.5 py-1 flex items-center gap-0.5 z-30 whitespace-nowrap"
                            >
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
                                title="Delete card (Del)"
                                aria-label="Delete card"
                                onClick={() => onDeleteCard(cardId)}
                                className="p-1 rounded hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {/* Product Image Container */}
                          <div
                            className={`relative rounded-md bg-zinc-100 flex items-center justify-center p-2 overflow-hidden mb-2.5 ${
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

                            {/* Actionable Heatmap Conversion Layer */}
                            {isHeatmap && (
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

                                {/* 1-click Actionable CRO buttons */}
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

                                <div className="flex items-center justify-between text-[9px] font-mono tabular-nums bg-zinc-950/80 text-zinc-100 px-1.5 py-0.5 rounded">
                                  <span>{sku.analytics.addToCartRate}% ATC</span>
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
                              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 font-medium">
                                <span>{sku.category}</span>
                                {renderState.sizesCountLabel && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{renderState.sizesCountLabel}</span>
                                  </>
                                )}
                              </div>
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
                                ${effectivePrice.toFixed(2)}
                              </span>
                              {card.showOriginalPrice && sku.compareAtPrice && (
                                <span className="text-xs text-zinc-400 line-through tabular-nums">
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
                                      onClick={() =>
                                        setSelectedVariants((prev) => ({
                                          ...prev,
                                          [cardId]: variant.id,
                                        }))
                                      }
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

                          {/* Action Button (Editorial preset reveals on hover / selection) */}
                          <button
                            type="button"
                            disabled={renderState.isSoldOut}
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
            className={`border-t border-zinc-200 bg-zinc-50 px-5 py-5 text-xs text-zinc-600 flex flex-wrap items-center justify-between gap-4 ${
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
                  className="px-3 py-1.5 rounded-md border border-zinc-300 bg-white text-zinc-900 text-xs w-40"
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
            className="absolute top-0 right-0 w-80 max-w-full h-[580px] max-h-full bg-white border-l border-b border-zinc-200 rounded-bl-xl shadow-2xl z-40 flex flex-col"
          >
            <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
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

            <div className="px-4 py-2 bg-zinc-50 border-b border-zinc-100 text-xs">
              <div className="flex items-center justify-between text-zinc-700 mb-1">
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
                <div className="py-8 text-center text-xs text-zinc-500">
                  Your bag is empty. Click Add to Cart on any product card in Preview mode.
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
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {/* Cross-Sell / Upsell Recommendations */}
              {doc.cartDrawer.showCrossSell && !checkoutDone && crossSells.length > 0 && (
                <div className="pt-2 border-t border-zinc-100">
                  <div className="text-[11px] font-semibold text-zinc-800 mb-2 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-blue-600" />
                    <span>Complete Your Look</span>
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
                          + Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {cart.length > 0 && !checkoutDone && (
              <div className="p-3.5 border-t border-zinc-200 bg-zinc-50 space-y-2.5">
                {doc.cartDrawer.enablePromoCode && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setAppliedPromo(promoCodeInput.trim().toUpperCase());
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value)}
                      placeholder="Promo (try KINETIC15)"
                      aria-label="Promo code"
                      className="flex-1 px-2.5 py-1 rounded border border-zinc-300 bg-white text-xs text-zinc-900 placeholder:text-zinc-400"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded bg-zinc-200 hover:bg-zinc-300 text-zinc-900 text-xs font-medium"
                    >
                      Apply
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
                  <span className="text-zinc-600">Total</span>
                  <span className="font-bold font-mono tabular-nums text-zinc-950">
                    ${cartSummary.finalTotal.toFixed(2)}
                  </span>
                </div>
                <button
                  type="button"
                  style={{ backgroundColor: doc.cartDrawer.accentColor }}
                  onClick={() => {
                    setCheckoutDone(true);
                    setAppliedPromo(undefined);
                    setPromoCodeInput('');
                    onClearCart();
                  }}
                  className="w-full py-2 rounded-md text-xs font-semibold text-white hover:opacity-95"
                >
                  {doc.cartDrawer.checkoutLabel}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const frameWidthLabel = splitView
    ? 'Split · Desktop + 390px'
    : breakpoint === 'desktop'
      ? 'Fluid · 100%'
      : breakpoint === 'tablet'
        ? '768px'
        : '390px';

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
              <span>Actionable Heatmap</span>
              <span className="text-zinc-400">·</span>
              <span className="text-emerald-300">High ≥14%</span>
              <span className="text-amber-300">Warm 9–13%</span>
              <span className="text-rose-300">Low &lt;9%</span>
            </div>
          )}
          {isPreview && (
            <div className="px-2.5 py-0.5 rounded bg-blue-500/15 border border-blue-500/30 text-[11px] text-blue-300 font-medium">
              Live Preview — Test Swatches, Sizes & Cart Promo (KINETIC15)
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
        {splitView ? (
          <div className="flex items-start justify-center gap-4 mx-auto">
            <div className="space-y-1.5 flex-1 min-w-0 max-w-[520px]">
              <div className="text-[11px] font-mono text-zinc-400">Desktop Frame (Fluid)</div>
              {renderStorefrontFrame('desktop', false)}
            </div>
            <div className="space-y-1.5 w-[312px] shrink-0 overflow-hidden">
              <div className="text-[11px] font-mono text-blue-400">Mobile Frame (390px)</div>
              {renderStorefrontFrame('mobile', true)}
            </div>
          </div>
        ) : (
          renderStorefrontFrame(breakpoint, false)
        )}
      </div>

      {/* Bottom Floating Figma-Style Canvas Dock */}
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
