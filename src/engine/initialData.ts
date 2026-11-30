import type { CampaignSnapshot, ColorSwatch, ProductSku, StoreDocument } from './types.ts';

export const PRODUCT_CATALOG: ProductSku[] = [
  {
    id: 'sku-01',
    sku: 'SNK-AR90-GRY',
    title: 'Aero Runner 90',
    category: 'Sneakers',
    price: 128.0,
    compareAtPrice: 155.0,
    badge: '17% Off',
    sizes: ['40', '41', '42', '43', '44'],
    artworkId: 'sneaker-air-grey',
    variants: [
      { id: 'v-ar-grey', name: 'Pure Platinum', colorHex: '#D4D4D8', artworkId: 'sneaker-air-grey' },
      { id: 'v-ar-blue', name: 'Cobalt Trim', colorHex: '#2563EB', artworkId: 'sneaker-dunk-blue', priceDelta: 10 },
      { id: 'v-ar-carb', name: 'Triple Carbon', colorHex: '#18181B', artworkId: 'sneaker-carbon', priceDelta: 6 },
    ],
    stock: 24,
    analytics: {
      views: 2140,
      addToCartRate: 11.4,
      revenue: 3456,
    },
  },
  {
    id: 'sku-02',
    sku: 'HDY-SAG-420',
    title: 'Heavyweight Fleece Hoodie',
    category: 'Hoodies',
    price: 84.0,
    compareAtPrice: 98.0,
    badge: 'Best Seller',
    sizes: ['S', 'M', 'L', 'XL'],
    artworkId: 'hoodie-sage',
    variants: [
      { id: 'v-hd-sage', name: 'Washed Sage', colorHex: '#647973', artworkId: 'hoodie-sage' },
      { id: 'v-hd-obs', name: 'Obsidian', colorHex: '#18181B', artworkId: 'hoodie-obsidian' },
      { id: 'v-hd-sand', name: 'Warm Sand', colorHex: '#C6B9A6', artworkId: 'hoodie-sand' },
    ],
    stock: 9,
    analytics: {
      views: 2980,
      addToCartRate: 15.2,
      revenue: 4704,
    },
  },
  {
    id: 'sku-03',
    sku: 'SNK-DNK-BLU',
    title: 'Court High Cobalt',
    category: 'Sneakers',
    price: 142.0,
    compareAtPrice: 170.0,
    badge: 'Limited Drop',
    sizes: ['40', '41', '42', '43', '44'],
    artworkId: 'sneaker-dunk-blue',
    variants: [
      { id: 'v-dk-blue', name: 'Cobalt Slate', colorHex: '#334E7B', artworkId: 'sneaker-dunk-blue' },
      { id: 'v-dk-grey', name: 'Studio Chalk', colorHex: '#E4E4E7', artworkId: 'sneaker-air-grey', priceDelta: -8 },
      { id: 'v-dk-carb', name: 'Carbon Matte', colorHex: '#27272A', artworkId: 'sneaker-carbon' },
    ],
    stock: 7,
    analytics: {
      views: 3820,
      addToCartRate: 19.6,
      revenue: 7952,
    },
  },
  {
    id: 'sku-04',
    sku: 'HDY-OBS-500',
    title: 'Boxy Obsidian Hoodie',
    category: 'Hoodies',
    price: 78.0,
    sizes: ['S', 'M', 'L', 'XL'],
    artworkId: 'hoodie-obsidian',
    variants: [
      { id: 'v-ob-blk', name: 'Obsidian', colorHex: '#18181B', artworkId: 'hoodie-obsidian' },
      { id: 'v-ob-slt', name: 'Slate', colorHex: '#556578', artworkId: 'hoodie-slate' },
      { id: 'v-ob-hth', name: 'Ash Heather', colorHex: '#B4B8BF', artworkId: 'hoodie-heather' },
    ],
    stock: 56,
    analytics: {
      views: 2890,
      addToCartRate: 6.1,
      revenue: 1950,
    },
  },
  {
    id: 'sku-05',
    sku: 'HDY-SLT-460',
    title: 'Slate Tech Pullover',
    category: 'Hoodies',
    price: 92.0,
    compareAtPrice: 115.0,
    badge: '20% Off',
    sizes: ['S', 'M', 'L', 'XL'],
    artworkId: 'hoodie-slate',
    variants: [
      { id: 'v-sl-slt', name: 'Tech Slate', colorHex: '#556578', artworkId: 'hoodie-slate' },
      { id: 'v-sl-sag', name: 'Washed Sage', colorHex: '#647973', artworkId: 'hoodie-sage' },
    ],
    stock: 18,
    analytics: {
      views: 2310,
      addToCartRate: 13.5,
      revenue: 3128,
    },
  },
  {
    id: 'sku-06',
    sku: 'HDY-HTH-400',
    title: 'Ash Heather Studio Hoodie',
    category: 'Hoodies',
    price: 74.0,
    compareAtPrice: 89.0,
    sizes: ['S', 'M', 'L', 'XL'],
    artworkId: 'hoodie-heather',
    stock: 33,
    analytics: {
      views: 2640,
      addToCartRate: 5.4,
      revenue: 1110,
    },
  },
  {
    id: 'sku-07',
    sku: 'SNK-CRB-BLK',
    title: 'Carbon Low Trainer',
    category: 'Sneakers',
    price: 134.0,
    sizes: ['40', '41', '42', '43', '44'],
    artworkId: 'sneaker-carbon',
    variants: [
      { id: 'v-cb-blk', name: 'Carbon', colorHex: '#18181B', artworkId: 'sneaker-carbon' },
      { id: 'v-cb-blu', name: 'Cobalt', colorHex: '#2563EB', artworkId: 'sneaker-dunk-blue', priceDelta: 8 },
    ],
    stock: 19,
    analytics: {
      views: 2560,
      addToCartRate: 14.1,
      revenue: 4288,
    },
  },
  {
    id: 'sku-08',
    sku: 'HDY-SND-440',
    title: 'Sandstone Loopback Hoodie',
    category: 'Hoodies',
    price: 86.0,
    compareAtPrice: 105.0,
    badge: 'Sold Out Drop',
    sizes: ['S', 'M', 'L', 'XL'],
    artworkId: 'hoodie-sand',
    stock: 0,
    analytics: {
      views: 1890,
      addToCartRate: 8.7,
      revenue: 1806,
    },
  },
];

export const PROMO_CODES: Record<string, { type: 'percent' | 'fixed'; value: number; label: string }> = {
  KINETIC15: { type: 'percent', value: 15, label: '15% off studio order' },
  DROP10: { type: 'fixed', value: 10, label: '$10 off drop' },
};

export const COLOR_SWATCHES: ColorSwatch[] = [
  { id: 'sw-obsidian', name: 'Obsidian', hex: '#18181B', role: 'Primary Action' },
  { id: 'sw-cobalt', name: 'Cobalt Blue', hex: '#2563EB', role: 'Interactive Accent' },
  { id: 'sw-slate', name: 'Slate Steel', hex: '#475569', role: 'Muted UI' },
  { id: 'sw-sage', name: 'Washed Sage', hex: '#647973', role: 'Apparel Tone' },
  { id: 'sw-crimson', name: 'Signal Crimson', hex: '#DC2626', role: 'Sale Accent' },
  { id: 'sw-emerald', name: 'Studio Emerald', hex: '#059669', role: 'Conversion' },
  { id: 'sw-sand', name: 'Warm Sand', hex: '#C6B9A6', role: 'Neutral Surface' },
  { id: 'sw-chalk', name: 'Chalk White', hex: '#F4F4F5', role: 'Card Backdrop' },
];

export const UI_BLOCK_TEMPLATES = [
  {
    id: 'blk-card',
    name: 'Product Card',
    subtitle: 'Bound SKU card with ATC',
    category: 'Catalog',
  },
  {
    id: 'blk-quick-order',
    name: 'Quick-Order Card',
    subtitle: 'Inline size selector preset',
    category: 'Catalog',
  },
  {
    id: 'blk-editorial-card',
    name: 'Editorial Card',
    subtitle: '3:4 portrait & hover CTA',
    category: 'Catalog',
  },
  {
    id: 'blk-promo-ticker',
    name: 'Promo Ticker',
    subtitle: 'Announcement marquee strip',
    category: 'Marketing',
  },
  {
    id: 'blk-trust-badges',
    name: 'Trust Badges',
    subtitle: 'Shipping & warranty strip',
    category: 'Marketing',
  },
  {
    id: 'blk-featured-collection',
    name: 'Featured Collection',
    subtitle: 'Pinned top-selling capsule',
    category: 'Merchandising',
  },
  {
    id: 'blk-testimonials',
    name: 'Testimonials Grid',
    subtitle: 'Verified buyer ratings & quotes',
    category: 'Social Proof',
  },
  {
    id: 'blk-faq',
    name: 'FAQ Accordion',
    subtitle: 'Expandable questions & answers',
    category: 'Merchandising',
  },
  {
    id: 'blk-flash-banner',
    name: 'Flash Sale Timer',
    subtitle: 'Live countdown promo banner',
    category: 'Marketing',
  },
  {
    id: 'blk-lookbook',
    name: 'Lookbook Banner',
    subtitle: 'Widescreen editorial image block',
    category: 'Merchandising',
  },
  {
    id: 'blk-freeform',
    name: 'Zero Block (Freeform)',
    subtitle: 'Free positioning, layers & Auto Scale',
    category: 'Creative',
  },
  {
    id: 'blk-pricing-table',
    name: 'Pricing Table',
    subtitle: '3-tier tariff comparison block',
    category: 'Business',
  },
  {
    id: 'blk-steps-timeline',
    name: 'Steps & Roadmap',
    subtitle: '4-stage process timeline',
    category: 'Business',
  },
  {
    id: 'blk-lead-form',
    name: 'Lead Capture Form',
    subtitle: '+7/+375 mask & CRM submission',
    category: 'Business',
  },
  {
    id: 'blk-interactive-map',
    name: 'Contacts & Map',
    subtitle: 'Address, map pin & messengers',
    category: 'Business',
  },
  {
    id: 'blk-text-media-split',
    name: 'Text + Media Split',
    subtitle: '2-column editorial story & photo',
    category: 'Business',
  },
];

export function makeDefaultCard(
  id: string,
  skuId: string,
  preset: StoreDocument['cards'][string]['preset'] = 'marketplace',
): StoreDocument['cards'][string] {
  return {
    id,
    skuId,
    preset,
    useGlobalTokens: true,
    imageFit: 'contain',
    textAlign: 'left',
    showOriginalPrice: true,
    showSaleBadge: true,
    priceTypography: 'bold',
    buttonLabel: preset === 'quick-order' ? 'Quick Add' : preset === 'minimal' ? 'View' : 'Add to Cart',
    buttonRadius: { value: 6, unit: 'px' },
    cardRadius: { value: 10, unit: 'px' },
    cardPadding: 12,
    bindings: {
      titleField: 'product.title',
      priceField: 'product.price',
      compareField: 'product.compareAtPrice',
      badgeField: 'product.badge',
    },
    conditionalRules: {
      hideBadgeWhenNoDiscount: false,
      disableWhenOutOfStock: true,
      showLowStockIndicator: true,
      showSizesCount: false,
    },
    states: {
      normal: {
        buttonBg: '#18181B',
        buttonText: '#FFFFFF',
        cardBg: '#FFFFFF',
        imageScale: 1,
        cardLiftY: 0,
        shadowLevel: 'none',
        borderColor: '#E4E4E7',
      },
      hover: {
        buttonBg: '#2563EB',
        buttonText: '#FFFFFF',
        cardBg: '#FAFAFA',
        imageScale: 1.05,
        cardLiftY: -2,
        shadowLevel: 'md',
        borderColor: '#D4D4D8',
      },
      active: {
        buttonBg: '#1D4ED8',
        buttonText: '#FFFFFF',
        cardBg: '#F4F4F5',
        imageScale: 0.98,
        cardLiftY: 0,
        shadowLevel: 'sm',
        borderColor: '#2563EB',
      },
    },
  };
}

export function createInitialStoreDocument(): StoreDocument {
  const cardIds = [
    'card-1',
    'card-2',
    'card-3',
    'card-4',
    'card-5',
    'card-6',
    'card-7',
    'card-8',
  ];
  const cards: StoreDocument['cards'] = {};
  cardIds.forEach((cid, idx) => {
    cards[cid] = makeDefaultCard(cid, PRODUCT_CATALOG[idx].id, 'marketplace');
  });

  const nodes: StoreDocument['nodes'] = {
    'global-promo-ticker': {
      id: 'global-promo-ticker',
      name: 'Promo Ticker',
      kind: 'promo-ticker',
      scope: 'global',
      visible: false,
      locked: false,
      parentId: null,
      childrenIds: [],
      pluginId: 'sys-promo-ticker',
      pluginProps: {
        text: 'FREE EXPRESS SHIPPING OVER $150 · CODE KINETIC15 FOR 15% OFF STUDIO FLEECE',
        bgColor: '#18181B',
        textColor: '#FAFAFA',
        speedSeconds: 22,
        uppercase: true,
        badgeText: '',
      },
    },
    'global-header': {
      id: 'global-header',
      name: 'Header',
      kind: 'header',
      scope: 'global',
      visible: true,
      locked: false,
      parentId: null,
      childrenIds: [],
    },
    'global-cart-drawer': {
      id: 'global-cart-drawer',
      name: 'Cart Drawer',
      kind: 'cart-drawer',
      scope: 'global',
      visible: true,
      locked: false,
      parentId: null,
      childrenIds: [],
    },
    'global-footer': {
      id: 'global-footer',
      name: 'Footer',
      kind: 'footer',
      scope: 'global',
      visible: true,
      locked: false,
      parentId: null,
      childrenIds: [],
    },
    'page-hero': {
      id: 'page-hero',
      name: 'Hero Banner',
      kind: 'hero',
      scope: 'page',
      visible: true,
      locked: false,
      parentId: null,
      childrenIds: [],
    },
    'page-trust-badges': {
      id: 'page-trust-badges',
      name: 'Trust Badges',
      kind: 'trust-badges',
      scope: 'page',
      visible: false,
      locked: false,
      parentId: null,
      childrenIds: [],
      pluginId: 'sys-trust-badges',
      pluginProps: {
        columns: '3',
        bgColor: '#FAFAFA',
        accentColor: '#18181B',
        showIcons: true,
        badge1Title: 'Express Dispatch',
        badge1Subtitle: 'Ships within 24 hours worldwide',
        badge2Title: '30-Day Fit Guarantee',
        badge2Subtitle: 'Free size exchanges & returns',
        badge3Title: 'Verified Craftsmanship',
        badge3Subtitle: '480gsm organic ring-spun cotton',
      },
    },
    'page-featured-collection': {
      id: 'page-featured-collection',
      name: 'Featured Collection',
      kind: 'featured-collection',
      scope: 'page',
      visible: false,
      locked: false,
      parentId: null,
      childrenIds: [],
    },
    'page-catalog': {
      id: 'page-catalog',
      name: 'Product Catalog',
      kind: 'catalog',
      scope: 'page',
      visible: true,
      locked: false,
      parentId: null,
      childrenIds: ['page-filters', 'page-grid'],
    },
    'page-filters': {
      id: 'page-filters',
      name: 'Filters',
      kind: 'filters',
      scope: 'page',
      visible: true,
      locked: false,
      parentId: 'page-catalog',
      childrenIds: [],
    },
    'page-grid': {
      id: 'page-grid',
      name: 'Item Grid',
      kind: 'grid',
      scope: 'page',
      visible: true,
      locked: false,
      parentId: 'page-catalog',
      childrenIds: cardIds,
    },
    'pdp-template': {
      id: 'pdp-template',
      name: 'Product Detail (PDP)',
      kind: 'pdp-template',
      scope: 'page',
      visible: true,
      locked: false,
      parentId: null,
      childrenIds: [],
    },
    'checkout-template': {
      id: 'checkout-template',
      name: 'Checkout Flow',
      kind: 'checkout-template',
      scope: 'page',
      visible: true,
      locked: false,
      parentId: null,
      childrenIds: [],
    },
  };

  cardIds.forEach((cid, idx) => {
    const sku = PRODUCT_CATALOG[idx];
    nodes[cid] = {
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

  return {
    storeName: 'KINETIC STUDIO',
    ogTitle: 'KINETIC STUDIO — Engineered Footwear & Heavyweight Fleece',
    ogDescription:
      'Architectural silhouettes crafted in small seasonal batches with structured 480gsm cotton and sculpted foam soles.',
    themeTokens: {
      primaryAction: '#18181B',
      primaryActionText: '#FFFFFF',
      surface: '#FFFFFF',
      border: '#E4E4E7',
      radiusScale: 10,
      fontHeading: 'Outfit',
      fontBody: 'Plus Jakarta Sans',
      canvasBg: '#FFFFFF',
      textPrimary: '#09090B',
      textMuted: '#52525B',
      cardStyle: 'clean',
      motionPreset: 'subtle',
      themePresetId: 'swiss-minimal',
    },
    nodes,
    globalOrder: ['global-promo-ticker', 'global-header', 'global-cart-drawer', 'global-footer'],
    pageOrder: ['page-hero', 'page-trust-badges', 'page-featured-collection', 'page-catalog'],
    pages: {
      home: {
        id: 'home',
        slug: '',
        title: 'Home',
        seoMeta: {
          title: 'KINETIC STUDIO — Engineered Footwear & Heavyweight Fleece',
          description:
            'Architectural silhouettes crafted in small seasonal batches with structured 480gsm cotton and sculpted foam soles.',
        },
        pageOrder: ['page-hero', 'page-trust-badges', 'page-featured-collection', 'page-catalog'],
        isSystemTemplate: true,
      },
    },
    freeformSections: {},
    promoTicker: {
      text: 'FREE EXPRESS SHIPPING OVER $150 · CODE KINETIC15 FOR 15% OFF STUDIO FLEECE',
      bgColor: '#18181B',
      textColor: '#FAFAFA',
      speedSeconds: 22,
    },
    header: {
      brandName: 'KINETIC',
      sticky: true,
      showSearch: true,
      showWishlist: true,
      navLinks: ['Home', 'Sneakers', 'Hoodies', 'Collections'],
    },
    hero: {
      headline: 'Engineered Footwear & Heavyweight Fleece',
      subtitle:
        'Architectural silhouettes crafted in small seasonal batches with structured 480gsm cotton and sculpted foam soles.',
      ctaLabel: 'Shop Collection',
      ctaBg: '#18181B',
      accentCardBg: '#F4F4F5',
      alignment: 'left',
      paddingY: 32,
      headlineSize: 26,
      breakpoints: {
        tablet: { paddingY: 26, headlineSize: 22 },
        mobile: { paddingY: 20, headlineSize: 20 },
      },
    },
    trustBadges: {
      items: [
        { id: 'tb-1', title: 'Express Dispatch', subtitle: 'Ships within 24 hours worldwide' },
        { id: 'tb-2', title: '30-Day Fit Guarantee', subtitle: 'Free size exchanges & returns' },
        { id: 'tb-3', title: 'Verified Craftsmanship', subtitle: '480gsm organic ring-spun cotton' },
      ],
    },
    featuredCollection: {
      title: 'Top Converting Drops',
      subtitle: 'Curated bestsellers pinned from live catalog telemetry.',
      pinnedSkuIds: ['sku-03', 'sku-02', 'sku-07'],
    },
    filters: {
      showSearchInput: true,
      showSortSelect: true,
      styleVariant: 'segmented',
    },
    grid: {
      columns: 4,
      rowGap: 20,
      colGap: 20,
      gapLinked: true,
      paddingX: 24,
      paddingY: 24,
      sourceMode: 'manual',
      dynamicRules: {
        categoryFilter: 'all',
        sortBy: 'conversion',
        hideOutOfStock: false,
        limit: 8,
        pinnedCardIds: [],
      },
      conditionalRules: {
        autoQuickOrderLowStock: false,
        autoBestSellerBadge: false,
      },
      breakpoints: {
        tablet: { columns: 2, paddingX: 20, rowGap: 16, colGap: 16 },
        mobile: { columns: 1, paddingX: 16, rowGap: 14, colGap: 14 },
      },
    },
    cards,
    cartDrawer: {
      title: 'Shopping Bag',
      freeShippingThreshold: 150,
      accentColor: '#18181B',
      checkoutLabel: 'Proceed to Checkout',
      showCrossSell: true,
      enablePromoCode: true,
    },
    footer: {
      copyright: '© 2026 Kinetic Studio. All rights reserved.',
      showNewsletter: true,
      columns: 3,
      colHeadings: ['Catalog', 'Studio Care', 'Editorial Drops'],
    },
    pdp: {
      showSizeGuide: true,
      showStockStatus: true,
      showVariants: true,
      showCrossSell: true,
      ctaLabel: 'Add to Bag',
      layoutVariant: 'gallery-left',
    },
    checkout: {
      title: 'Express Checkout',
      showPromoField: true,
      showExpressPay: true,
      requirePhone: true,
      ctaLabel: 'Complete Order',
      paymentGateway: 'yookassa',
      paymentShopId: 'demo-shop-01',
      paymentTestMode: true,
      deliveryMethod: 'free-threshold',
      deliveryFixedCost: 12,
      freeDeliveryThreshold: 150,
      selectedPickupPoint: 'CDEK PVZ · Moscow, Tverskaya 14',
    },
    webhooks: {
      enabled: true,
      target: 'telegram',
      endpointUrl: 'https://api.telegram.org/bot<TOKEN>/sendMessage',
      chatOrStoreId: '@kinetic_orders',
      includeSchemaOrg: true,
    },
    automationRules: [
      {
        id: 'rule-vip-gift',
        name: 'VIP Gift Ticker over $150',
        enabled: true,
        trigger: 'onCartTotalChanged',
        operator: 'gt',
        thresholdValue: '150',
        action: 'showPromoTicker',
        actionPayload: 'VIP UNLOCKED · FREE EXPRESS SHIPPING + PRIORITY GIFT INCLUDED',
      },
      {
        id: 'rule-low-stock-fomo',
        name: 'Low Stock Quick-Buy Switch',
        enabled: false,
        trigger: 'onProductStockLow',
        operator: 'lt',
        thresholdValue: '10',
        action: 'switchCardPreset',
        actionPayload: 'quick-order',
      },
    ],
  };
}

export function createDefaultCampaignSnapshots(): CampaignSnapshot[] {
  const base = createInitialStoreDocument();
  const blackFriday = structuredClone(base);
  blackFriday.nodes['global-promo-ticker'].visible = true;
  blackFriday.promoTicker.text = 'BLACK FRIDAY STUDIO ARCHIVE · UP TO 25% OFF + CODE KINETIC15';
  blackFriday.promoTicker.bgColor = '#DC2626';
  blackFriday.themeTokens.primaryAction = '#DC2626';
  blackFriday.hero.headline = 'Archive Sale: Up to 25% Off Core Drops';
  blackFriday.hero.ctaBg = '#DC2626';
  Object.values(blackFriday.cards).forEach((card) => {
    card.preset = 'quick-order';
    card.buttonLabel = 'Quick Add';
  });

  const editorialDrop = structuredClone(base);
  editorialDrop.nodes['page-featured-collection'].visible = true;
  editorialDrop.nodes['page-trust-badges'].visible = true;
  editorialDrop.hero.headline = 'Capsule 04: Monolith Footwear & Fleece';
  editorialDrop.themeTokens.primaryAction = '#2563EB';
  Object.values(editorialDrop.cards).forEach((card) => {
    card.preset = 'editorial';
    card.buttonLabel = 'Shop Piece';
  });

  return [
    { id: 'snap-default', name: 'Core Storefront', updatedAt: '2026-11-28', doc: base },
    { id: 'snap-bf', name: 'Black Friday Promo', updatedAt: '2026-11-28', doc: blackFriday },
    { id: 'snap-drop', name: 'Capsule 04 Editorial', updatedAt: '2026-11-28', doc: editorialDrop },
  ];
}
