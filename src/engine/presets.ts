import { createInitialStoreDocument, makeDefaultCard, PRODUCT_CATALOG } from './initialData.ts';
import type {
  Locale,
  NichePresetId,
  ProductSku,
  SmartCardPreset,
  StoreDocument,
  StorePlugin,
  ThemePresetId,
  ThemeTokens,
} from './types.ts';

export interface ThemePresetDefinition {
  id: ThemePresetId;
  name: string;
  nameRu: string;
  description: string;
  descriptionRu: string;
  tokens: ThemeTokens;
  heroAccentBg: string;
  previewSwatches: [string, string, string];
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'swiss-minimal',
    name: 'Swiss Minimal',
    nameRu: 'Swiss Minimal',
    description: 'White canvas, #18181B accents, 4px radius, crisp typography',
    descriptionRu: 'Белый фон, акценты #18181B, радиус 4px, строгая сетка',
    tokens: {
      canvasBg: '#FFFFFF',
      surface: '#FFFFFF',
      border: '#E4E4E7',
      primaryAction: '#18181B',
      primaryActionText: '#FFFFFF',
      textPrimary: '#09090B',
      textMuted: '#52525B',
      radiusScale: 4,
      fontHeading: 'Outfit',
      fontBody: 'Plus Jakarta Sans',
      cardStyle: 'clean',
      motionPreset: 'subtle',
      themePresetId: 'swiss-minimal',
    },
    heroAccentBg: '#F4F4F5',
    previewSwatches: ['#FFFFFF', '#18181B', '#E4E4E7'],
  },
  {
    id: 'dark-tech',
    name: 'Dark Tech',
    nameRu: 'Dark Tech',
    description: '#09090B canvas, #141417 cards, #3B82F6 neon accent, JetBrains Mono',
    descriptionRu: 'Тёмный фон #09090B, карточки #141417, синий неон #3B82F6, Mono',
    tokens: {
      canvasBg: '#09090B',
      surface: '#141417',
      border: '#27272A',
      primaryAction: '#3B82F6',
      primaryActionText: '#FFFFFF',
      textPrimary: '#F4F4F5',
      textMuted: '#A1A1AA',
      radiusScale: 8,
      fontHeading: 'Outfit',
      fontBody: 'JetBrains Mono',
      cardStyle: 'dark-tech',
      motionPreset: 'subtle',
      themePresetId: 'dark-tech',
    },
    heroAccentBg: '#18181B',
    previewSwatches: ['#09090B', '#141417', '#3B82F6'],
  },
  {
    id: 'soft-luxury',
    name: 'Soft Luxury',
    nameRu: 'Soft Luxury',
    description: 'Warm cream #FAF7F2, #78350F earth accents, 16px soft radius',
    descriptionRu: 'Кремовый фон #FAF7F2, тёплые акценты #78350F, радиус 16px',
    tokens: {
      canvasBg: '#FAF7F2',
      surface: '#FFFDF9',
      border: '#E7DDD0',
      primaryAction: '#78350F',
      primaryActionText: '#FFFBEB',
      textPrimary: '#292018',
      textMuted: '#78685A',
      radiusScale: 16,
      fontHeading: 'Outfit',
      fontBody: 'Plus Jakarta Sans',
      cardStyle: 'soft-luxury',
      motionPreset: 'editorial',
      themePresetId: 'soft-luxury',
    },
    heroAccentBg: '#F3ECE2',
    previewSwatches: ['#FAF7F2', '#78350F', '#E7DDD0'],
  },
  {
    id: 'high-contrast-brutalism',
    name: 'High-Contrast Brutalism',
    nameRu: 'Brutalism',
    description: 'Sharp 0px corners, 2px #000 borders, high-signal accents',
    descriptionRu: 'Контрастные рамки 2px #000, яркие акценты, радиус 0px',
    tokens: {
      canvasBg: '#F4F4F0',
      surface: '#FFFFFF',
      border: '#000000',
      primaryAction: '#FF3E00',
      primaryActionText: '#FFFFFF',
      textPrimary: '#000000',
      textMuted: '#27272A',
      radiusScale: 0,
      fontHeading: 'Outfit',
      fontBody: 'JetBrains Mono',
      cardStyle: 'brutalism',
      motionPreset: 'none',
      themePresetId: 'high-contrast-brutalism',
    },
    heroAccentBg: '#FFE600',
    previewSwatches: ['#F4F4F0', '#000000', '#FF3E00'],
  },
];

export function getThemePresetById(id: ThemePresetId): ThemePresetDefinition {
  return THEME_PRESETS.find((p) => p.id === id) ?? THEME_PRESETS[0];
}

export function applyThemePresetToDocument(
  doc: StoreDocument,
  presetId: ThemePresetId,
): StoreDocument {
  const preset = getThemePresetById(presetId);
  const t = preset.tokens;
  const isDark = presetId === 'dark-tech';

  const nextCards: StoreDocument['cards'] = {};
  for (const [cardId, card] of Object.entries(doc.cards)) {
    if (!card.useGlobalTokens) {
      nextCards[cardId] = card;
      continue;
    }
    nextCards[cardId] = {
      ...card,
      cardRadius: { value: t.radiusScale, unit: 'px' },
      buttonRadius: { value: presetId === 'high-contrast-brutalism' ? 0 : Math.min(t.radiusScale, 10), unit: 'px' },
      states: {
        normal: {
          ...card.states.normal,
          cardBg: t.surface,
          borderColor: t.border,
          buttonBg: t.primaryAction,
          buttonText: t.primaryActionText,
          shadowLevel: presetId === 'soft-luxury' ? 'sm' : 'none',
        },
        hover: {
          ...card.states.hover,
          cardBg: isDark ? '#1B1C22' : presetId === 'soft-luxury' ? '#FFFBF4' : '#FAFAFA',
          borderColor: t.primaryAction,
          buttonBg: t.primaryAction,
          buttonText: t.primaryActionText,
        },
        active: {
          ...card.states.active,
          cardBg: isDark ? '#181A20' : t.surface,
          borderColor: t.primaryAction,
          buttonBg: t.primaryAction,
          buttonText: t.primaryActionText,
        },
      },
    };
  }

  return {
    ...doc,
    themeTokens: {
      ...doc.themeTokens,
      ...t,
      motionPreset: t.motionPreset ?? doc.themeTokens.motionPreset ?? 'subtle',
    },
    hero: {
      ...doc.hero,
      ctaBg: t.primaryAction,
      accentCardBg: preset.heroAccentBg,
    },
    cartDrawer: {
      ...doc.cartDrawer,
      accentColor: t.primaryAction,
    },
    promoTicker: {
      ...doc.promoTicker,
      bgColor: isDark ? '#141417' : t.primaryAction,
      textColor: isDark ? '#F4F4F5' : t.primaryActionText,
    },
    cards: nextCards,
  };
}

export type StockMediaTag = 'Minimalist' | 'Sneakers' | 'Interior' | 'Tech' | 'Cosmetics';

export interface StockMediaItem {
  id: string;
  title: string;
  titleRu: string;
  url: string;
  tags: StockMediaTag[];
  aspect: 'square' | 'wide';
}

export const STOCK_MEDIA_TAGS: StockMediaTag[] = [
  'Minimalist',
  'Sneakers',
  'Interior',
  'Tech',
  'Cosmetics',
];

export const STOCK_MEDIA_LIBRARY: StockMediaItem[] = [
  {
    id: 'stk-sneaker-1',
    title: 'Aero Knit Sneaker Studio',
    titleRu: 'Кроссовки Aero Knit в студии',
    url: '/assets/stock/sneaker-studio.jpg',
    tags: ['Sneakers', 'Minimalist'],
    aspect: 'square',
  },
  {
    id: 'stk-interior-1',
    title: 'Travertine Lamp & Ceramic Vessel',
    titleRu: 'Лампа из дуба и ваза на травертине',
    url: '/assets/stock/interior-lamp.jpg',
    tags: ['Interior', 'Minimalist'],
    aspect: 'square',
  },
  {
    id: 'stk-tech-1',
    title: 'Anodized Planar Headphones & DAC',
    titleRu: 'Студийные наушники и ЦАП',
    url: '/assets/stock/tech-headphones.jpg',
    tags: ['Tech', 'Minimalist'],
    aspect: 'square',
  },
  {
    id: 'stk-cosmetics-1',
    title: 'Frosted Glass Hyaluronic Serum',
    titleRu: 'Матовый флакон сыворотки с пипеткой',
    url: '/assets/stock/cosmetics-serum.jpg',
    tags: ['Cosmetics', 'Minimalist'],
    aspect: 'square',
  },
  {
    id: 'stk-lookbook-1',
    title: 'Architectural Showroom Lookbook',
    titleRu: 'Архитектурный шоурум и лукбук',
    url: '/assets/stock/lookbook-editorial.jpg',
    tags: ['Minimalist', 'Interior'],
    aspect: 'wide',
  },
  {
    id: 'stk-studio-01',
    title: 'Capsule Footwear Campaign Still',
    titleRu: 'Студийный кадр коллекции обуви',
    url: '/assets/aistudio/image_abf9172b_1d47fc28.jpg',
    tags: ['Sneakers', 'Tech'],
    aspect: 'square',
  },
];

export interface NicheStarterKitInfo {
  id: NichePresetId;
  title: string;
  titleRu: string;
  subtitle: string;
  subtitleRu: string;
  brandName: string;
  themePresetId: ThemePresetId;
  cardPreset: SmartCardPreset;
  previewImageUrl: string;
  accentHex: string;
}

export const NICHE_STARTER_KITS: NicheStarterKitInfo[] = [
  {
    id: 'streetwear',
    title: 'Streetwear & Footwear',
    titleRu: 'Streetwear и Обувь',
    subtitle: 'Kinetic Studio drop grid, colorway swatches & quick-add sizing',
    subtitleRu: 'Текущий Kinetic Studio с палитрой цветов и размерами',
    brandName: 'KINETIC',
    themePresetId: 'swiss-minimal',
    cardPreset: 'marketplace',
    previewImageUrl: '/assets/stock/sneaker-studio.jpg',
    accentHex: '#18181B',
  },
  {
    id: 'minimalist-home',
    title: 'Minimalist Home & Decor',
    titleRu: 'Мебель и Декор',
    subtitle: 'Calm sand palette, 3:4 editorial cards & gallery lookbook feel',
    subtitleRu: 'Спокойные песочные тона, карточка Editorial 3:4 и лукбук',
    brandName: 'NORDIC ATELIER',
    themePresetId: 'soft-luxury',
    cardPreset: 'editorial',
    previewImageUrl: '/assets/stock/interior-lamp.jpg',
    accentHex: '#78350F',
  },
  {
    id: 'tech-gadgets',
    title: 'Tech & Gadgets',
    titleRu: 'Гаджеты и Аудио',
    subtitle: 'Dark Tech canvas, monospace specs & quick-order conversion cards',
    subtitleRu: 'Тёмная витрина, моноширинный шрифт и карточки Quick-Order',
    brandName: 'AETHER LABS',
    themePresetId: 'dark-tech',
    cardPreset: 'quick-order',
    previewImageUrl: '/assets/stock/tech-headphones.jpg',
    accentHex: '#3B82F6',
  },
  {
    id: 'beauty-skincare',
    title: 'Beauty & Skincare',
    titleRu: 'Косметика и Уход',
    subtitle: 'Soft rounded surfaces, formula badges & clean ritual merchandising',
    subtitleRu: 'Мягкие скругления, фокус на бейджах и составе средств',
    brandName: 'VELA SKIN',
    themePresetId: 'soft-luxury',
    cardPreset: 'marketplace',
    previewImageUrl: '/assets/stock/cosmetics-serum.jpg',
    accentHex: '#854D0E',
  },
];

function buildDocumentFromCustomCatalog(params: {
  storeName: string;
  brandName: string;
  headline: string;
  subtitle: string;
  ctaLabel: string;
  heroImageUrl?: string;
  navLinks: string[];
  themePresetId: ThemePresetId;
  cardPreset: SmartCardPreset;
  catalog: ProductSku[];
  copyright: string;
  promoText: string;
}): { doc: StoreDocument; catalog: ProductSku[] } {
  const base = createInitialStoreDocument();
  const cards: StoreDocument['cards'] = {};
  const cardIds: string[] = [];

  params.catalog.forEach((sku, idx) => {
    const cid = `card-${idx + 1}`;
    cardIds.push(cid);
    const card = makeDefaultCard(cid, sku.id, params.cardPreset);
    card.buttonLabel =
      params.cardPreset === 'editorial'
        ? 'Shop Piece'
        : params.cardPreset === 'quick-order'
          ? 'Quick Add'
          : 'Add to Cart';
    cards[cid] = card;
  });

  // Reset card nodes cleanly
  const nextNodes: StoreDocument['nodes'] = {};
  for (const [nid, node] of Object.entries(base.nodes)) {
    if (node.kind !== 'card') {
      nextNodes[nid] = structuredClone(node);
    }
  }
  cardIds.forEach((cid, idx) => {
    const sku = params.catalog[idx];
    nextNodes[cid] = {
      id: cid,
      name: sku.title,
      kind: 'card',
      scope: 'page',
      visible: true,
      locked: false,
      parentId: 'page-grid',
      childrenIds: [],
      pluginId: 'sys-product-card',
    };
  });
  nextNodes['page-grid'].childrenIds = cardIds;

  const rawDoc: StoreDocument = {
    ...base,
    storeName: params.storeName,
    ogTitle: `${params.storeName} — ${params.headline}`,
    ogDescription: params.subtitle,
    nodes: nextNodes,
    cards,
    promoTicker: {
      ...base.promoTicker,
      text: params.promoText,
    },
    header: {
      ...base.header,
      brandName: params.brandName,
      navLinks: params.navLinks,
    },
    hero: {
      ...base.hero,
      headline: params.headline,
      subtitle: params.subtitle,
      ctaLabel: params.ctaLabel,
      heroImageUrl: params.heroImageUrl,
    },
    featuredCollection: {
      ...base.featuredCollection,
      pinnedSkuIds: params.catalog.slice(0, 3).map((s) => s.id),
    },
    footer: {
      ...base.footer,
      copyright: params.copyright,
    },
  };

  return {
    doc: applyThemePresetToDocument(rawDoc, params.themePresetId),
    catalog: params.catalog,
  };
}

export function createNicheStarterWorkspace(
  nicheId: NichePresetId,
  locale: Locale = 'en',
): { doc: StoreDocument; catalog: ProductSku[] } {
  if (nicheId === 'streetwear') {
    const doc = createInitialStoreDocument();
    return { doc, catalog: structuredClone(PRODUCT_CATALOG) };
  }

  if (nicheId === 'minimalist-home') {
    const catalog: ProductSku[] = [
      {
        id: 'sku-home-1',
        sku: 'NRD-LMP-01',
        title: locale === 'ru' ? 'Настольная лампа из дуба' : 'Brushed Oak Linen Lamp',
        category: 'Lighting',
        price: 240,
        compareAtPrice: 285,
        badge: 'Bestseller',
        sizes: ['S', 'M', 'L'],
        artworkId: 'hoodie-sand',
        customImageUrl: '/assets/stock/interior-lamp.jpg',
        stock: 14,
        analytics: { views: 2680, addToCartRate: 15.8, revenue: 5040 },
      },
      {
        id: 'sku-home-2',
        sku: 'NRD-CRM-02',
        title: locale === 'ru' ? 'Керамическая ваза Travertine' : 'Sculpted Matte Stone Vessel',
        category: 'Ceramics',
        price: 118,
        badge: 'Handcrafted',
        sizes: ['18cm', '26cm'],
        artworkId: 'hoodie-sand',
        customImageUrl: '/assets/stock/interior-lamp.jpg',
        stock: 22,
        analytics: { views: 2140, addToCartRate: 14.1, revenue: 3186 },
      },
      {
        id: 'sku-home-3',
        sku: 'NRD-SHW-03',
        title: locale === 'ru' ? 'Консоль из массива ясеня' : 'Raw Ash Gallery Bench',
        category: 'Furniture',
        price: 590,
        compareAtPrice: 680,
        badge: 'Limited Batch',
        sizes: ['120cm', '160cm'],
        artworkId: 'hoodie-sand',
        customImageUrl: '/assets/stock/lookbook-editorial.jpg',
        stock: 6,
        analytics: { views: 1920, addToCartRate: 12.4, revenue: 4720 },
      },
      {
        id: 'sku-home-4',
        sku: 'NRD-TXT-04',
        title: locale === 'ru' ? 'Льняной плед Raw Sand' : 'Belgian Linen Throw',
        category: 'Ceramics',
        price: 145,
        sizes: ['140×200', '180×220'],
        artworkId: 'hoodie-heather',
        customImageUrl: '/assets/stock/lookbook-editorial.jpg',
        stock: 19,
        analytics: { views: 1640, addToCartRate: 11.2, revenue: 2175 },
      },
      {
        id: 'sku-home-5',
        sku: 'NRD-LMP-05',
        title: locale === 'ru' ? 'Алебастровый бра-светильник' : 'Alabaster Wall Sconce',
        category: 'Lighting',
        price: 310,
        badge: 'Studio Pick',
        sizes: ['One Size'],
        artworkId: 'hoodie-sand',
        customImageUrl: '/assets/stock/interior-lamp.jpg',
        stock: 9,
        analytics: { views: 2340, addToCartRate: 16.3, revenue: 5890 },
      },
      {
        id: 'sku-home-6',
        sku: 'NRD-CRM-06',
        title: locale === 'ru' ? 'Набор каменной посуды (4 предм.)' : 'Honed Stoneware Set',
        category: 'Ceramics',
        price: 96,
        compareAtPrice: 120,
        badge: '20% Off',
        sizes: ['4 pcs', '8 pcs'],
        artworkId: 'hoodie-sage',
        customImageUrl: '/assets/stock/interior-lamp.jpg',
        stock: 31,
        analytics: { views: 2890, addToCartRate: 17.5, revenue: 4320 },
      },
    ];

    return buildDocumentFromCustomCatalog({
      storeName: 'NORDIC ATELIER',
      brandName: 'NORDIC',
      headline:
        locale === 'ru'
          ? 'Спокойный скандинавский декор и объекты для дома'
          : 'Tactile Objects & Warm Architectural Living',
      subtitle:
        locale === 'ru'
          ? 'Натуральный травертин, выбеленный дуб и авторская керамика малыми тиражами.'
          : 'Honed travertine, brushed oak, and small-batch stoneware curated for calm interiors.',
      ctaLabel: locale === 'ru' ? 'Смотреть коллекцию' : 'Explore Objects',
      heroImageUrl: '/assets/stock/interior-lamp.jpg',
      navLinks: locale === 'ru' ? ['Главная', 'Свет', 'Керамика', 'Мебель'] : ['Home', 'Lighting', 'Ceramics', 'Furniture'],
      themePresetId: 'soft-luxury',
      cardPreset: 'editorial',
      catalog,
      copyright: '© 2026 Nordic Atelier. Tactile Living.',
      promoText: 'COMPLIMENTARY WHITE-GLOVE DELIVERY OVER $300 · NORDIC ATELIER',
    });
  }

  if (nicheId === 'tech-gadgets') {
    const catalog: ProductSku[] = [
      {
        id: 'sku-tech-1',
        sku: 'AET-HDP-01',
        title: locale === 'ru' ? 'Планарные наушники Aether Studio' : 'Aether Planar Studio Headphones',
        category: 'Audio',
        price: 449,
        compareAtPrice: 520,
        badge: 'Flagship',
        sizes: ['USB-C', '4.4mm Bal'],
        artworkId: 'sneaker-carbon',
        customImageUrl: '/assets/stock/tech-headphones.jpg',
        stock: 11,
        analytics: { views: 4120, addToCartRate: 18.4, revenue: 9429 },
      },
      {
        id: 'sku-tech-2',
        sku: 'AET-DAC-02',
        title: locale === 'ru' ? 'Портативный ЦАП Mojo Reference' : 'Reference Pocket Audio DAC',
        category: 'Audio',
        price: 295,
        badge: 'Hi-Res 32bit',
        sizes: ['Matte Black', 'Titanium'],
        artworkId: 'sneaker-carbon',
        customImageUrl: '/assets/stock/tech-headphones.jpg',
        stock: 16,
        analytics: { views: 3240, addToCartRate: 15.9, revenue: 6490 },
      },
      {
        id: 'sku-tech-3',
        sku: 'AET-KEY-03',
        title: locale === 'ru' ? 'Алюминиевый макропад CNC-04' : 'CNC Aluminum Studio Macropad',
        category: 'Hardware',
        price: 139,
        compareAtPrice: 165,
        badge: 'Hot Drop',
        sizes: ['Linear', 'Tactile'],
        artworkId: 'hoodie-obsidian',
        customImageUrl: '/assets/stock/tech-headphones.jpg',
        stock: 8,
        analytics: { views: 2790, addToCartRate: 19.1, revenue: 4170 },
      },
      {
        id: 'sku-tech-4',
        sku: 'AET-DCK-04',
        title: locale === 'ru' ? 'Док-станция Thunderbolt 5' : 'Obsidian Thunderbolt 5 Hub',
        category: 'Hardware',
        price: 219,
        sizes: ['140W', '240W'],
        artworkId: 'hoodie-slate',
        customImageUrl: '/assets/stock/tech-headphones.jpg',
        stock: 25,
        analytics: { views: 1980, addToCartRate: 10.6, revenue: 3066 },
      },
      {
        id: 'sku-tech-5',
        sku: 'AET-CBL-05',
        title: locale === 'ru' ? 'Плетёный кабель OCC Copper' : 'Braided Studio OCC Cable',
        category: 'Accessories',
        price: 68,
        sizes: ['1.5m', '3.0m'],
        artworkId: 'sneaker-carbon',
        customImageUrl: '/assets/stock/tech-headphones.jpg',
        stock: 42,
        analytics: { views: 1540, addToCartRate: 12.2, revenue: 1632 },
      },
      {
        id: 'sku-tech-6',
        sku: 'AET-MIC-06',
        title: locale === 'ru' ? 'Конденсаторный микрофон Core' : 'Aether Broadcast Condenser',
        category: 'Audio',
        price: 189,
        compareAtPrice: 229,
        badge: 'Save $40',
        sizes: ['XLR', 'USB-C'],
        artworkId: 'hoodie-obsidian',
        customImageUrl: '/assets/stock/tech-headphones.jpg',
        stock: 15,
        analytics: { views: 2610, addToCartRate: 14.8, revenue: 4347 },
      },
    ];

    return buildDocumentFromCustomCatalog({
      storeName: 'AETHER LABS',
      brandName: 'AETHER',
      headline:
        locale === 'ru'
          ? 'Прецизионное аудио и девайсы для рабочего стола'
          : 'Precision Audio & Anodized Desk Hardware',
      subtitle:
        locale === 'ru'
          ? 'Флагманские планарные наушники, ЦАПы без потерь и фрезерованный алюминий.'
          : 'Studio-grade planar acoustics, 32-bit portable DACs, and CNC-machined desk tools.',
      ctaLabel: locale === 'ru' ? 'К каталогу' : 'Shop Hardware',
      heroImageUrl: '/assets/stock/tech-headphones.jpg',
      navLinks: locale === 'ru' ? ['Главная', 'Аудио', 'Девайсы', 'Аксессуары'] : ['Home', 'Audio', 'Hardware', 'Accessories'],
      themePresetId: 'dark-tech',
      cardPreset: 'quick-order',
      catalog,
      copyright: '© 2026 Aether Labs Inc. Precision Audio.',
      promoText: 'NEXT-DAY DISPATCH ON AETHER SERIES II · 2-YEAR HARDWARE WARRANTY',
    });
  }

  // beauty-skincare
  const catalog: ProductSku[] = [
    {
      id: 'sku-beauty-1',
      sku: 'VLA-SRM-01',
      title: locale === 'ru' ? 'Сыворотка Hyaluronic 2% + B5' : 'Hyaluronic Dew Barrier Serum',
      category: 'Serums',
      price: 54,
      compareAtPrice: 64,
      badge: 'Niacinamide 10%',
      sizes: ['30ml', '50ml'],
      artworkId: 'hoodie-sand',
      customImageUrl: '/assets/stock/cosmetics-serum.jpg',
      stock: 28,
      analytics: { views: 3690, addToCartRate: 21.3, revenue: 6156 },
    },
    {
      id: 'sku-beauty-2',
      sku: 'VLA-CRM-02',
      title: locale === 'ru' ? 'Восстанавливающий крем Ceramide' : 'Ceramide Cloud Recovery Cream',
      category: 'Moisturizers',
      price: 62,
      badge: 'Vegan · Clean',
      sizes: ['50ml', '100ml'],
      artworkId: 'hoodie-sand',
      customImageUrl: '/assets/stock/cosmetics-serum.jpg',
      stock: 19,
      analytics: { views: 2940, addToCartRate: 17.4, revenue: 4464 },
    },
    {
      id: 'sku-beauty-3',
      sku: 'VLA-CLN-03',
      title: locale === 'ru' ? 'Гидрофильное масло Botanical' : 'Botanical Lipid Cleansing Oil',
      category: 'Cleansers',
      price: 42,
      compareAtPrice: 49,
      badge: 'Fragrance-Free',
      sizes: ['150ml'],
      artworkId: 'hoodie-sage',
      customImageUrl: '/assets/stock/cosmetics-serum.jpg',
      stock: 34,
      analytics: { views: 2410, addToCartRate: 14.9, revenue: 3024 },
    },
    {
      id: 'sku-beauty-4',
      sku: 'VLA-VIT-04',
      title: locale === 'ru' ? 'Капли сияния Vitamin C 15%' : 'Vitamin C + Ferulic Glow Drops',
      category: 'Serums',
      price: 68,
      badge: 'Peptide + C',
      sizes: ['30ml'],
      artworkId: 'hoodie-sand',
      customImageUrl: '/assets/stock/cosmetics-serum.jpg',
      stock: 9,
      analytics: { views: 3120, addToCartRate: 19.2, revenue: 5168 },
    },
    {
      id: 'sku-beauty-5',
      sku: 'VLA-MST-05',
      title: locale === 'ru' ? 'Тонизирующий мист Rosewater' : 'Damask Rose Hydrating Mist',
      category: 'Cleansers',
      price: 36,
      sizes: ['100ml', '200ml'],
      artworkId: 'hoodie-heather',
      customImageUrl: '/assets/stock/cosmetics-serum.jpg',
      stock: 40,
      analytics: { views: 1850, addToCartRate: 12.8, revenue: 2160 },
    },
    {
      id: 'sku-beauty-6',
      sku: 'VLA-EYE-06',
      title: locale === 'ru' ? 'Пептидный эликсир для век' : 'Peptide Firming Eye Elixir',
      category: 'Serums',
      price: 58,
      compareAtPrice: 70,
      badge: 'Clinically Tested',
      sizes: ['15ml'],
      artworkId: 'hoodie-sand',
      customImageUrl: '/assets/stock/cosmetics-serum.jpg',
      stock: 16,
      analytics: { views: 2520, addToCartRate: 16.1, revenue: 3654 },
    },
  ];

  return buildDocumentFromCustomCatalog({
    storeName: 'VELA BOTANICALS',
    brandName: 'VELA',
    headline:
      locale === 'ru'
        ? 'Чистые формулы для сияния и барьера кожи'
        : 'Botanical Actives for Daily Barrier Rituals',
    subtitle:
      locale === 'ru'
        ? 'Сбалансированные концентрации пептидов, керамидов и гиалуроновой кислоты в матовом стекле.'
        : 'Dermatologist-tested serums crafted with bio-fermented peptides and cold-pressed botanicals.',
    ctaLabel: locale === 'ru' ? 'Выбрать уход' : 'Shop Skincare',
    heroImageUrl: '/assets/stock/cosmetics-serum.jpg',
    navLinks: locale === 'ru' ? ['Главная', 'Сыворотки', 'Кремы', 'Очищение'] : ['Home', 'Serums', 'Moisturizers', 'Cleansers'],
    themePresetId: 'soft-luxury',
    cardPreset: 'marketplace',
    catalog,
    copyright: '© 2026 Vela Botanicals. Clean Formulation.',
    promoText: 'FREE TRAVEL SERUM WITH ORDERS OVER $90 · CRUELTY FREE & VEGAN',
  });
}

export function buildPromptBasedStore(
  phrase: string,
  locale: Locale = 'en',
): { doc: StoreDocument; catalog: ProductSku[] } {
  const cleanPhrase = phrase.trim();
  const lower = cleanPhrase.toLowerCase();

  // Detect best matching niche visual language first
  if (/(керамик|посуд|дом|интерьер|мебел|декор|ceramic|pottery|home|decor|lamp|furniture|vase|сканди)/i.test(lower)) {
    const base = createNicheStarterWorkspace('minimalist-home', locale);
    const titleHint = cleanPhrase.length > 4 ? cleanPhrase.slice(0, 64) : base.doc.hero.headline;
    base.doc.hero.headline =
      locale === 'ru'
        ? `Авторская коллекция: ${titleHint}`
        : `Curated Studio: ${titleHint}`;
    base.doc.ogTitle = `${base.doc.storeName} — ${base.doc.hero.headline}`;
    return base;
  }

  if (/(техник|гаджет|аудио|наушник|клавиатур|tech|gadget|audio|headphone|keyboard|cyber|dark|электрон)/i.test(lower)) {
    const base = createNicheStarterWorkspace('tech-gadgets', locale);
    if (cleanPhrase.length > 4) {
      base.doc.hero.headline =
        locale === 'ru'
          ? `Технологии: ${cleanPhrase.slice(0, 64)}`
          : `Engineered Tech: ${cleanPhrase.slice(0, 64)}`;
      base.doc.ogTitle = `${base.doc.storeName} — ${base.doc.hero.headline}`;
    }
    return base;
  }

  if (/(космет|уход|крем|сыворот|бьюти|beauty|skin|serum|cosmetic|spa|аромат|парфюм)/i.test(lower)) {
    const base = createNicheStarterWorkspace('beauty-skincare', locale);
    if (cleanPhrase.length > 4) {
      base.doc.hero.headline =
        locale === 'ru'
          ? `Ритуал красоты: ${cleanPhrase.slice(0, 64)}`
          : `Clean Beauty: ${cleanPhrase.slice(0, 64)}`;
      base.doc.ogTitle = `${base.doc.storeName} — ${base.doc.hero.headline}`;
    }
    return base;
  }

  if (/(кроссов|одежд|худи|streetwear|sneaker|fashion|apparel|обув)/i.test(lower)) {
    const base = createNicheStarterWorkspace('streetwear', locale);
    if (cleanPhrase.length > 4) {
      base.doc.hero.headline = cleanPhrase.slice(0, 64);
      base.doc.ogTitle = `${base.doc.storeName} — ${base.doc.hero.headline}`;
    }
    return base;
  }

  // Bespoke custom storefront synthesized cleanly from user's prompt
  const words = cleanPhrase
    .replace(/[^a-zA-Zа-яА-ЯёЁ0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const brandWord = (words[0] || 'ATELIER').toUpperCase().slice(0, 14);
  const topicLabel = cleanPhrase || (locale === 'ru' ? 'Авторская витрина' : 'Curated Storefront');

  const catalog: ProductSku[] = Array.from({ length: 6 }).map((_, idx) => ({
    id: `sku-gen-${idx + 1}`,
    sku: `${brandWord.slice(0, 3)}-0${idx + 1}`,
    title:
      locale === 'ru'
        ? `${words[idx % Math.max(1, words.length)] || 'Объект'} Edition #0${idx + 1}`
        : `${words[idx % Math.max(1, words.length)] || 'Studio'} Edition #0${idx + 1}`,
    category: idx % 2 === 0 ? (locale === 'ru' ? 'Коллекция' : 'Signature') : locale === 'ru' ? 'Лимитка' : 'Limited',
    price: 48 + idx * 24,
    compareAtPrice: idx % 2 === 0 ? 64 + idx * 24 : undefined,
    badge: idx === 0 ? 'Bestseller' : idx === 2 ? 'New Drop' : idx % 2 === 0 ? '15% Off' : undefined,
    sizes: ['S', 'M', 'L'],
    artworkId: idx % 2 === 0 ? 'hoodie-sand' : 'sneaker-air-grey',
    customImageUrl: '/assets/stock/lookbook-editorial.jpg',
    stock: 14 + idx * 3,
    analytics: { views: 1900 + idx * 320, addToCartRate: 12.5 + idx * 1.1, revenue: 2800 + idx * 450 },
  }));

  return buildDocumentFromCustomCatalog({
    storeName: `${brandWord} STUDIO`,
    brandName: brandWord,
    headline: topicLabel.slice(0, 70),
    subtitle:
      locale === 'ru'
        ? 'Собрано автоматически по вашему описанию: адаптивная витрина, каталог и корзина готовы к запуску.'
        : 'Tailored storefront generated from your brief with live catalog cards, filters, and checkout.',
    ctaLabel: locale === 'ru' ? 'Смотреть каталог' : 'Shop Now',
    heroImageUrl: '/assets/stock/lookbook-editorial.jpg',
    navLinks: locale === 'ru' ? ['Главная', 'Коллекция', 'Новинки', 'О бренде'] : ['Home', 'Signature', 'Limited', 'About'],
    themePresetId: 'swiss-minimal',
    cardPreset: 'marketplace',
    catalog,
    copyright: `© 2026 ${brandWord} Studio.`,
    promoText: `NEW LAUNCH · ${brandWord} STUDIO · FREE EXPRESS SHIPPING`,
  });
}

export interface GeneratedStoreAiPayload {
  storeName: string;
  brandName: string;
  headline: string;
  subtitle: string;
  ctaLabel: string;
  themePresetId: ThemePresetId;
  nicheImageCategory?: 'Sneakers' | 'Interior' | 'Tech' | 'Cosmetics' | 'Minimalist';
  products: Array<{
    title: string;
    category: string;
    price: number;
    compareAtPrice?: number;
    badge?: string;
    sizes?: string[];
  }>;
}

export function buildDocumentFromAiJson(
  payload: GeneratedStoreAiPayload,
  locale: Locale = 'en',
): { doc: StoreDocument; catalog: ProductSku[] } {
  const imgMap: Record<string, string> = {
    Sneakers: '/assets/stock/sneaker-studio.jpg',
    Interior: '/assets/stock/interior-lamp.jpg',
    Tech: '/assets/stock/tech-headphones.jpg',
    Cosmetics: '/assets/stock/cosmetics-serum.jpg',
    Minimalist: '/assets/stock/lookbook-editorial.jpg',
  };
  const chosenImg = imgMap[payload.nicheImageCategory || 'Minimalist'] || '/assets/stock/lookbook-editorial.jpg';
  const presetId: ThemePresetId = THEME_PRESETS.some((t) => t.id === payload.themePresetId)
    ? payload.themePresetId
    : 'swiss-minimal';

  const products = (Array.isArray(payload.products) ? payload.products : []).slice(0, 8);
  const catalog: ProductSku[] = (products.length > 0 ? products : buildPromptBasedStore(payload.headline, locale).catalog).map(
    (item, idx) => ({
      id: `sku-ai-${idx + 1}`,
      sku: `AI-${String(idx + 1).padStart(2, '0')}`,
      title: String(item.title || `Studio Item ${idx + 1}`),
      category: String(item.category || 'Collection'),
      price: Math.max(1, Number(item.price) || 89),
      compareAtPrice:
        item.compareAtPrice && Number(item.compareAtPrice) > Number(item.price)
          ? Number(item.compareAtPrice)
          : undefined,
      badge: item.badge || undefined,
      sizes: Array.isArray(item.sizes) && item.sizes.length > 0 ? item.sizes : ['S', 'M', 'L'],
      artworkId: idx % 2 === 0 ? 'hoodie-sand' : 'sneaker-air-grey',
      customImageUrl: chosenImg,
      stock: 15 + idx * 4,
      analytics: {
        views: 2100 + idx * 240,
        addToCartRate: 13.5 + idx * 0.9,
        revenue: 3200 + idx * 410,
      },
    }),
  );

  const uniqueCats = Array.from(new Set(catalog.map((c) => c.category))).slice(0, 3);
  return buildDocumentFromCustomCatalog({
    storeName: payload.storeName || payload.brandName || 'STUDIO',
    brandName: (payload.brandName || payload.storeName || 'STUDIO').slice(0, 18),
    headline: payload.headline || 'Curated Seasonal Collection',
    subtitle: payload.subtitle || 'Thoughtfully crafted essentials.',
    ctaLabel: payload.ctaLabel || (locale === 'ru' ? 'В каталог' : 'Shop Collection'),
    heroImageUrl: chosenImg,
    navLinks: [locale === 'ru' ? 'Главная' : 'Home', ...uniqueCats],
    themePresetId: presetId,
    cardPreset: presetId === 'dark-tech' ? 'quick-order' : presetId === 'soft-luxury' ? 'editorial' : 'marketplace',
    catalog,
    copyright: `© 2026 ${payload.storeName || 'Studio'}.`,
    promoText: `${(payload.brandName || 'STUDIO').toUpperCase()} · EXPRESS WORLDWIDE SHIPPING`,
  });
}

export function applyAiCopyUpgradeFallback(
  doc: StoreDocument,
  locale: Locale = 'en',
): StoreDocument {
  const next = structuredClone(doc);
  next.hero = {
    ...next.hero,
    headline:
      locale === 'ru'
        ? `${next.header.brandName}: Новая капсула с быстрой доставкой`
        : `${next.header.brandName} Capsule · Limited Release Now Live`,
    subtitle:
      locale === 'ru'
        ? 'Отобранные бестселлеры с гарантией качества, премиальными материалами и бесплатной доставкой от $150.'
        : 'Curated bestsellers crafted in small batches — enjoy complimentary express shipping over $150.',
    ctaLabel: locale === 'ru' ? 'Выбрать бестселлеры' : 'Shop Bestsellers',
  };
  Object.keys(next.cards).forEach((cid, idx) => {
    next.cards[cid] = {
      ...next.cards[cid],
      showSaleBadge: true,
      buttonLabel:
        locale === 'ru'
          ? idx % 2 === 0
            ? 'В корзину'
            : 'Купить сейчас'
          : idx % 2 === 0
            ? 'Quick Add'
            : 'Add to Bag',
    };
  });
  return next;
}

export function applyAiPaletteHarmonizeFallback(doc: StoreDocument): StoreDocument {
  const currentId = doc.themeTokens.themePresetId ?? 'swiss-minimal';
  const order: ThemePresetId[] = [
    'swiss-minimal',
    'soft-luxury',
    'dark-tech',
    'high-contrast-brutalism',
  ];
  const nextIdx = (order.indexOf(currentId) + 1) % order.length;
  return applyThemePresetToDocument(doc, order[nextIdx]);
}

export function generateStyleMatchedFallbackPlugin(
  doc: StoreDocument,
  locale: Locale = 'en',
): StorePlugin {
  const id = `ai-style-block-${Date.now().toString(36)}`;
  const isRu = locale === 'ru';
  return {
    id,
    name: isRu ? 'Блок преимуществ бренда' : 'Brand Highlights Strip',
    version: '1.0.0',
    author: 'AI Designer',
    description: isRu
      ? 'Адаптивный промо-блок в стиле вашей текущей дизайн-системы.'
      : 'Theme-matched highlight banner synced to your active palette tokens.',
    category: 'Marketing',
    targetKind: 'section',
    basePluginId: null,
    isSystem: false,
    isPublic: false,
    updatedAt: new Date().toISOString().slice(0, 10),
    propsSchema: [
      {
        key: 'eyebrow',
        label: 'Badge Tag',
        labelRu: 'Бейдж',
        type: 'text',
        defaultValue: isRu ? 'ПОЧЕМУ МЫ' : 'STUDIO GUARANTEE',
      },
      {
        key: 'headline',
        label: 'Headline',
        labelRu: 'Заголовок',
        type: 'text',
        defaultValue: isRu
          ? `${doc.header.brandName}: авторское качество и доставка за 24 часа`
          : `${doc.header.brandName}: Small-Batch Craft & 24h Dispatch`,
      },
      {
        key: 'highlight1',
        label: 'Point 1',
        labelRu: 'Пункт 1',
        type: 'text',
        defaultValue: isRu ? '100% оригинальные материалы' : '100% Certified Materials',
      },
      {
        key: 'highlight2',
        label: 'Point 2',
        labelRu: 'Пункт 2',
        type: 'text',
        defaultValue: isRu ? 'Возврат без вопросов 30 дней' : '30-Day Easy Returns',
      },
      {
        key: 'highlight3',
        label: 'Point 3',
        labelRu: 'Пункт 3',
        type: 'text',
        defaultValue: isRu ? 'Персональный консьерж-сервис' : 'Dedicated Concierge Support',
      },
    ],
    defaultStyles: {},
    sourceCode: `export default function BrandHighlightsStrip({ props }) {
  const tokens = useThemeTokens();
  const points = [props.highlight1, props.highlight2, props.highlight3].filter(Boolean);
  return (
    <div
      style={{
        backgroundColor: tokens.surface || '#FFFFFF',
        borderColor: tokens.border || '#E4E4E7',
        borderRadius: (tokens.radiusScale ?? 10) + 'px',
        color: tokens.textPrimary || '#09090B',
      }}
      className="border p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          style={{
            backgroundColor: tokens.primaryAction || '#18181B',
            color: tokens.primaryActionText || '#FFFFFF',
          }}
          className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider"
        >
          {props.eyebrow || 'HIGHLIGHTS'}
        </span>
      </div>
      <h2 style={{ color: tokens.textPrimary || '#09090B' }} className="text-sm font-bold">
        {props.headline}
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {points.map((pt, i) => (
          <div
            key={i}
            style={{
              borderColor: tokens.border || '#E4E4E7',
              borderRadius: Math.max(4, (tokens.radiusScale ?? 10) - 2) + 'px',
            }}
            className="border px-3 py-2 flex items-center gap-2 text-xs font-medium"
          >
            <span style={{ color: tokens.primaryAction || '#2563EB' }} className="font-bold">✓</span>
            <span>{pt}</span>
          </div>
        ))}
      </div>
    </div>
  );
}`,
  };
}
