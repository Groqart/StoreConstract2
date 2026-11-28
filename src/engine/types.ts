export type Breakpoint = 'desktop' | 'tablet' | 'mobile';
export type EditorComplexity = 'lite' | 'pro';
export type CanvasMode = 'design' | 'heatmap' | 'preview';
export type InteractionState = 'normal' | 'hover' | 'active';
export type CssUnit = 'px' | '%' | 'rem';
export type SmartCardPreset = 'minimal' | 'marketplace' | 'quick-order' | 'editorial';
export type TextAlign = 'left' | 'center' | 'right';
export type ImageFit = 'cover' | 'contain';
export type AssetTab = 'blocks' | 'catalog' | 'media' | 'styles';

export type NodeKind =
  | 'promo-ticker'
  | 'header'
  | 'hero'
  | 'trust-badges'
  | 'featured-collection'
  | 'catalog'
  | 'filters'
  | 'grid'
  | 'card'
  | 'cart-drawer'
  | 'footer';

export type NodeScope = 'global' | 'page';

export type ArtworkId =
  | 'sneaker-air-grey'
  | 'sneaker-dunk-blue'
  | 'hoodie-sage'
  | 'hoodie-obsidian'
  | 'hoodie-slate'
  | 'hoodie-heather'
  | 'sneaker-carbon'
  | 'hoodie-sand';

export interface ProductVariant {
  id: string;
  name: string;
  colorHex: string;
  artworkId: ArtworkId;
  priceDelta?: number;
}

export interface ProductSku {
  id: string;
  sku: string;
  title: string;
  category: 'Sneakers' | 'Hoodies';
  price: number;
  compareAtPrice?: number;
  badge?: string;
  sizes: string[];
  artworkId: ArtworkId;
  customImageUrl?: string;
  variants?: ProductVariant[];
  stock: number;
  analytics: {
    views: number;
    addToCartRate: number;
    revenue: number;
  };
}

export interface CustomMediaAsset {
  id: string;
  name: string;
  url: string;
}

export interface UnitValue {
  value: number;
  unit: CssUnit;
}

export interface CardStateStyle {
  buttonBg: string;
  buttonText: string;
  cardBg: string;
  imageScale: number;
  cardLiftY: number;
  shadowLevel: 'none' | 'sm' | 'md' | 'lg';
  borderColor: string;
}

export type CardBindingField =
  | 'product.title'
  | 'product.sku'
  | 'product.price'
  | 'product.compareAtPrice'
  | 'product.badge'
  | 'product.category'
  | 'product.stock'
  | 'product.discountPercent'
  | 'product.sizesCount';

export interface CardBindings {
  titleField: 'product.title' | 'product.sku';
  priceField: 'product.price';
  compareField: 'product.compareAtPrice';
  badgeField: 'product.badge' | 'product.discountPercent' | 'product.stock' | 'product.category';
}

export interface CardConditionalRules {
  hideBadgeWhenNoDiscount: boolean;
  disableWhenOutOfStock: boolean;
  showLowStockIndicator: boolean;
  showSizesCount: boolean;
}

export interface StoreNode {
  id: string;
  name: string;
  kind: NodeKind;
  scope: NodeScope;
  visible: boolean;
  locked: boolean;
  parentId: string | null;
  childrenIds: string[];
}

export interface ThemeTokens {
  primaryAction: string;
  primaryActionText: string;
  surface: string;
  border: string;
  radiusScale: number; // base px radius
  fontHeading: 'Outfit' | 'Plus Jakarta Sans';
  fontBody: 'Plus Jakarta Sans' | 'JetBrains Mono';
}

export interface PromoTickerConfig {
  text: string;
  bgColor: string;
  textColor: string;
  speedSeconds: number;
}

export interface HeaderConfig {
  brandName: string;
  sticky: boolean;
  showSearch: boolean;
  showWishlist: boolean;
  navLinks: string[];
}

export interface HeroBreakpointOverride {
  paddingY?: number;
  headlineSize?: number;
}

export interface HeroConfig {
  headline: string;
  subtitle: string;
  ctaLabel: string;
  ctaBg: string;
  accentCardBg: string;
  alignment: TextAlign;
  paddingY: number;
  headlineSize: number;
  breakpoints: Partial<Record<Breakpoint, HeroBreakpointOverride>>;
}

export interface TrustBadgeItem {
  id: string;
  title: string;
  subtitle: string;
}

export interface TrustBadgesConfig {
  items: TrustBadgeItem[];
}

export interface FeaturedCollectionConfig {
  title: string;
  subtitle: string;
  pinnedSkuIds: string[];
}

export interface FiltersConfig {
  showSearchInput: boolean;
  showSortSelect: boolean;
  styleVariant: 'underline' | 'segmented';
}

export interface GridBreakpointOverride {
  columns?: number | 'auto-fit';
  paddingX?: number;
  rowGap?: number;
  colGap?: number;
}

export interface GridConfig {
  columns: number | 'auto-fit';
  rowGap: number;
  colGap: number;
  gapLinked: boolean;
  paddingX: number;
  paddingY: number;
  breakpoints: Partial<Record<Breakpoint, GridBreakpointOverride>>;
}

export interface CardConfig {
  id: string;
  skuId: string;
  preset: SmartCardPreset;
  useGlobalTokens: boolean;
  imageFit: ImageFit;
  textAlign: TextAlign;
  showOriginalPrice: boolean;
  showSaleBadge: boolean;
  priceTypography: 'bold' | 'medium' | 'mono';
  buttonLabel: string;
  buttonRadius: UnitValue;
  cardRadius: UnitValue;
  cardPadding: number;
  bindings: CardBindings;
  conditionalRules: CardConditionalRules;
  states: {
    normal: CardStateStyle;
    hover: CardStateStyle;
    active: CardStateStyle;
  };
}

export interface CartDrawerConfig {
  title: string;
  freeShippingThreshold: number;
  accentColor: string;
  checkoutLabel: string;
  showCrossSell: boolean;
  enablePromoCode: boolean;
}

export interface FooterConfig {
  copyright: string;
  showNewsletter: boolean;
  columns: number;
}

export interface StoreDocument {
  storeName: string;
  themeTokens: ThemeTokens;
  nodes: Record<string, StoreNode>;
  globalOrder: string[];
  pageOrder: string[];
  promoTicker: PromoTickerConfig;
  header: HeaderConfig;
  hero: HeroConfig;
  trustBadges: TrustBadgesConfig;
  featuredCollection: FeaturedCollectionConfig;
  filters: FiltersConfig;
  grid: GridConfig;
  cards: Record<string, CardConfig>;
  cartDrawer: CartDrawerConfig;
  footer: FooterConfig;
}

export interface CartItem {
  skuId: string;
  variantId?: string;
  size: string;
  quantity: number;
}

export interface ColorSwatch {
  id: string;
  name: string;
  hex: string;
  role: string;
}

export interface CampaignSnapshot {
  id: string;
  name: string;
  updatedAt: string;
  doc: StoreDocument;
}

export interface AiAuditRecommendation {
  cardId: string;
  skuTitle: string;
  recommendedPreset: SmartCardPreset;
  enableBadge: boolean;
  moveToTop: boolean;
  reason: string;
}

export interface AiMerchandisingAuditResult {
  summary: string;
  heroSuggestion: {
    headline: string;
    subtitle: string;
    ctaLabel: string;
  };
  cardRecommendations: AiAuditRecommendation[];
}

export interface HistoryState {
  past: StoreDocument[];
  present: StoreDocument;
  future: StoreDocument[];
}
