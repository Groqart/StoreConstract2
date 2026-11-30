import { StorePlugin } from './types';

export const SYSTEM_PROMO_TICKER_PLUGIN: StorePlugin = {
  id: 'sys-promo-ticker',
  name: 'Promo Ticker',
  version: '1.0.0',
  author: 'Store Engine Core',
  description: 'Global announcement marquee strip synced with store promotions.',
  category: 'Marketing',
  targetKind: 'promo-ticker',
  basePluginId: null,
  isSystem: true,
  isPublic: true,
  downloadsCount: 1420,
  propsSchema: [
    {
      key: 'text',
      label: 'Announcement Text',
      labelRu: 'Текст объявления',
      type: 'text',
      defaultValue: 'FREE EXPRESS SHIPPING OVER $150 · CODE KINETIC15 FOR 15% OFF STUDIO FLEECE',
    },
    {
      key: 'bgColor',
      label: 'Background Color',
      labelRu: 'Цвет фона',
      type: 'color',
      defaultValue: '#18181B',
    },
    {
      key: 'textColor',
      label: 'Text Color',
      labelRu: 'Цвет текста',
      type: 'color',
      defaultValue: '#FAFAFA',
    },
    {
      key: 'speedSeconds',
      label: 'Speed (sec)',
      labelRu: 'Скорость (сек)',
      type: 'number',
      defaultValue: 22,
      min: 6,
      max: 60,
      step: 2,
    },
    {
      key: 'uppercase',
      label: 'Uppercase Tracking',
      labelRu: 'Верхний регистр',
      type: 'boolean',
      defaultValue: true,
    },
    {
      key: 'badgeText',
      label: 'Promo Tag',
      labelRu: 'Промо-метка',
      type: 'text',
      defaultValue: '',
    },
  ],
  defaultStyles: {
    padding: '6px 16px',
    fontSize: '10px',
  },
  sourceCode: `export default function PromoTickerPlugin({ props }) {
  const tokens = useThemeTokens();
  return (
    <div
      style={{
        backgroundColor: props.bgColor || tokens.primaryAction,
        color: props.textColor || '#FAFAFA',
      }}
      className={\`px-4 py-1.5 text-[10px] font-semibold tracking-wider text-center flex items-center justify-center gap-2 \${
        props.uppercase !== false ? 'uppercase' : ''
      }\`}
    >
      {props.badgeText ? (
        <span className="px-1.5 py-0.5 rounded bg-white/15 text-[9px] font-mono">
          {props.badgeText}
        </span>
      ) : null}
      <span>{props.text}</span>
    </div>
  );
}`,
};

export const SYSTEM_TRUST_BADGES_PLUGIN: StorePlugin = {
  id: 'sys-trust-badges',
  name: 'Trust Badges',
  version: '1.0.0',
  author: 'Store Engine Core',
  description: '3-column shipping, guarantee, and craftsmanship trust bar.',
  category: 'Marketing',
  targetKind: 'trust-badges',
  basePluginId: null,
  isSystem: true,
  isPublic: true,
  downloadsCount: 1180,
  propsSchema: [
    {
      key: 'columns',
      label: 'Columns',
      labelRu: 'Колонки',
      type: 'select',
      defaultValue: '3',
      options: [
        { label: '3 Columns', value: '3' },
        { label: '2 Columns', value: '2' },
        { label: '1 Column', value: '1' },
      ],
    },
    {
      key: 'bgColor',
      label: 'Surface Color',
      labelRu: 'Цвет фона',
      type: 'color',
      defaultValue: '#FAFAFA',
    },
    {
      key: 'accentColor',
      label: 'Icon Accent',
      labelRu: 'Акцент иконок',
      type: 'color',
      defaultValue: '#18181B',
    },
    {
      key: 'showIcons',
      label: 'Show Shield Icons',
      labelRu: 'Показывать иконки',
      type: 'boolean',
      defaultValue: true,
    },
    {
      key: 'badge1Title',
      label: 'Badge 1 Title',
      labelRu: 'Бейдж 1 · Заголовок',
      type: 'text',
      defaultValue: 'Express Dispatch',
    },
    {
      key: 'badge1Subtitle',
      label: 'Badge 1 Subtitle',
      labelRu: 'Бейдж 1 · Описание',
      type: 'text',
      defaultValue: 'Ships within 24 hours worldwide',
    },
    {
      key: 'badge2Title',
      label: 'Badge 2 Title',
      labelRu: 'Бейдж 2 · Заголовок',
      type: 'text',
      defaultValue: '30-Day Fit Guarantee',
    },
    {
      key: 'badge2Subtitle',
      label: 'Badge 2 Subtitle',
      labelRu: 'Бейдж 2 · Описание',
      type: 'text',
      defaultValue: 'Free size exchanges & returns',
    },
    {
      key: 'badge3Title',
      label: 'Badge 3 Title',
      labelRu: 'Бейдж 3 · Заголовок',
      type: 'text',
      defaultValue: 'Verified Craftsmanship',
    },
    {
      key: 'badge3Subtitle',
      label: 'Badge 3 Subtitle',
      labelRu: 'Бейдж 3 · Описание',
      type: 'text',
      defaultValue: '480gsm organic ring-spun cotton',
    },
  ],
  defaultStyles: {
    borderRadius: '8px',
  },
  sourceCode: `export default function TrustBadgesPlugin({ props }) {
  const items = [
    { title: props.badge1Title, subtitle: props.badge1Subtitle, icon: '⚡' },
    { title: props.badge2Title, subtitle: props.badge2Subtitle, icon: '↺' },
    { title: props.badge3Title, subtitle: props.badge3Subtitle, icon: '✓' },
  ];
  const cols = Number(props.columns || 3);
  return (
    <div
      style={{
        backgroundColor: props.bgColor || '#FAFAFA',
        gridTemplateColumns: \`repeat(\${cols}, minmax(0, 1fr))\`,
      }}
      className="rounded-lg border border-zinc-200 px-4 py-3 grid gap-3"
    >
      {items.map((item, idx) => (
        <div key={idx} className="flex items-center gap-2.5">
          {props.showIcons !== false && (
            <div
              style={{ color: props.accentColor || '#18181B' }}
              className="w-7 h-7 rounded-md bg-white border border-zinc-200 flex items-center justify-center text-xs font-bold shrink-0"
            >
              {item.icon}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-900 truncate">{item.title}</div>
            <div className="text-[11px] text-zinc-500 truncate">{item.subtitle}</div>
          </div>
        </div>
      ))}
    </div>
  );
}`,
};

export const SYSTEM_PRODUCT_CARD_PLUGIN: StorePlugin = {
  id: 'sys-product-card',
  name: 'Standard Product Card',
  version: '1.0.0',
  author: 'Store Engine Core',
  description: 'Modular SKU-bound product card ready to fork for custom timers, ratings, or badges.',
  category: 'Catalog',
  targetKind: 'card',
  basePluginId: null,
  isSystem: true,
  isPublic: true,
  downloadsCount: 2340,
  propsSchema: [
    {
      key: 'skuId',
      label: 'Bound SKU',
      labelRu: 'Привязанный SKU',
      type: 'sku-binding',
      defaultValue: 'sku-01',
    },
    {
      key: 'buttonLabel',
      label: 'CTA Label',
      labelRu: 'Текст кнопки',
      type: 'text',
      defaultValue: 'Add to Cart',
    },
    {
      key: 'accentColor',
      label: 'Accent Color',
      labelRu: 'Акцентный цвет',
      type: 'color',
      defaultValue: '#18181B',
    },
    {
      key: 'showBadge',
      label: 'Show Promo Badge',
      labelRu: 'Показывать бейдж',
      type: 'boolean',
      defaultValue: true,
    },
    {
      key: 'showRating',
      label: 'Show Star Rating',
      labelRu: 'Показывать рейтинг',
      type: 'boolean',
      defaultValue: false,
    },
    {
      key: 'customNote',
      label: 'Micro Copy',
      labelRu: 'Подпись под ценой',
      type: 'text',
      defaultValue: 'In stock · Ready to ship',
    },
  ],
  defaultStyles: {
    borderRadius: '10px',
  },
  sourceCode: `export default function ProductCardPlugin({ props, sku: boundSku }) {
  const { getSkuById } = useCatalog();
  const { addToCart } = useCart();
  const tokens = useThemeTokens();
  const item = boundSku || getSkuById(props.skuId);
  const [selectedSize, setSelectedSize] = useState(item?.sizes?.[0] || 'One Size');

  if (!item) return null;

  return (
    <div
      style={{
        borderRadius: \`\${tokens.radiusScale || 10}px\`,
        borderColor: tokens.border || '#E4E4E7',
        backgroundColor: tokens.surface || '#FFFFFF',
      }}
      className="border p-3 flex flex-col gap-2 h-full"
    >
      <div className="relative h-32 rounded-md bg-zinc-100 flex items-center justify-center overflow-hidden p-2">
        <ProductArtwork sku={item} className="max-h-full w-auto object-contain" />
        {props.showBadge && item.badge ? (
          <span
            style={{ backgroundColor: props.accentColor || tokens.primaryAction }}
            className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white"
          >
            {item.badge}
          </span>
        ) : null}
      </div>

      <div className="flex-1 min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-zinc-400">{item.category}</div>
        <h3 className="text-xs font-semibold text-zinc-900 truncate mt-0.5">{item.title}</h3>

        {props.showRating ? (
          <div className="flex items-center gap-1 mt-1 text-[10px] text-amber-600 font-medium">
            <span>★★★★★</span>
            <span className="text-zinc-500 font-mono">4.9 (42)</span>
          </div>
        ) : null}

        <div className="flex items-baseline gap-1.5 mt-1">
          <span className="text-sm font-bold text-zinc-950 font-mono tabular-nums">
            \${item.price.toFixed(2)}
          </span>
          {item.compareAtPrice ? (
            <span className="text-xs text-zinc-400 line-through font-mono tabular-nums">
              \${item.compareAtPrice.toFixed(2)}
            </span>
          ) : null}
        </div>
        {props.customNote ? (
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">{props.customNote}</div>
        ) : null}
      </div>

      {item.sizes?.length ? (
        <div className="flex flex-wrap gap-1">
          {item.sizes.slice(0, 4).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedSize(sz);
              }}
              className={\`px-1.5 py-0.5 rounded text-[10px] font-mono border \${
                selectedSize === sz
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-zinc-50 text-zinc-700 border-zinc-200'
              }\`}
            >
              {sz}
            </button>
          ))}
        </div>
      ) : null}

      <button
        type="button"
        disabled={item.stock === 0}
        onClick={(e) => {
          e.stopPropagation();
          addToCart(item, selectedSize);
        }}
        style={{
          backgroundColor: props.accentColor || tokens.primaryAction,
          color: tokens.primaryActionText || '#FFFFFF',
        }}
        className="w-full py-1.5 rounded-md text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        {item.stock === 0 ? 'Sold Out' : props.buttonLabel || 'Add to Cart'}
      </button>
    </div>
  );
}`,
};

export const SYSTEM_TESTIMONIALS_GRID_PLUGIN: StorePlugin = {
  id: 'sys-testimonials-grid',
  name: 'Testimonials Grid',
  version: '1.0.0',
  author: 'Store Engine Core',
  description: 'Verified buyer review cards with star ratings, photos, and product tags.',
  category: 'Social Proof',
  targetKind: 'section',
  basePluginId: null,
  isSystem: true,
  isPublic: true,
  downloadsCount: 940,
  propsSchema: [
    { key: 'title', label: 'Section Title', labelRu: 'Заголовок', type: 'text', defaultValue: 'Verified Client Reviews' },
    { key: 'subtitle', label: 'Subtitle', labelRu: 'Подзаголовок', type: 'text', defaultValue: 'Rated 4.9/5 across 1,400+ studio orders' },
    { key: 'columns', label: 'Columns', labelRu: 'Колонки', type: 'select', defaultValue: '3', options: [{ label: '3 Columns', value: '3' }, { label: '2 Columns', value: '2' }] },
    { key: 'review1Author', label: 'Review 1 Author', labelRu: 'Автор 1', type: 'text', defaultValue: 'Anna K. · Berlin' },
    { key: 'review1Quote', label: 'Review 1 Quote', labelRu: 'Отзыв 1', type: 'text', defaultValue: 'Architectural fit and remarkable material weight. Arrived in 48 hours.' },
    { key: 'review2Author', label: 'Review 2 Author', labelRu: 'Автор 2', type: 'text', defaultValue: 'Marcus T. · Tokyo' },
    { key: 'review2Quote', label: 'Review 2 Quote', labelRu: 'Отзыв 2', type: 'text', defaultValue: 'Clean silhouette and zero compromise on daily comfort.' },
    { key: 'review3Author', label: 'Review 3 Author', labelRu: 'Автор 3', type: 'text', defaultValue: 'Sofia M. · Milan' },
    { key: 'review3Quote', label: 'Review 3 Quote', labelRu: 'Отзыв 3', type: 'text', defaultValue: 'Packaging feels like an art gallery edition. Already ordered a second piece.' },
  ],
  defaultStyles: {},
  sourceCode: `export default function TestimonialsGrid({ props }) {
  const tokens = useThemeTokens();
  const reviews = [
    { author: props.review1Author || 'Anna K. · Berlin', quote: props.review1Quote || 'Remarkable craft.', tag: 'Verified Buyer', initials: 'AK' },
    { author: props.review2Author || 'Marcus T. · Tokyo', quote: props.review2Quote || 'Clean silhouette.', tag: 'Verified Buyer', initials: 'MT' },
    { author: props.review3Author || 'Sofia M. · Milan', quote: props.review3Quote || 'Gallery packaging.', tag: 'Verified Buyer', initials: 'SM' },
  ];
  const cols = Number(props.columns || 3);
  return (
    <div style={{ backgroundColor: tokens.surface || '#FFFFFF', borderColor: tokens.border || '#E4E4E7', borderRadius: (tokens.radiusScale ?? 10) + 'px', color: tokens.textPrimary || '#09090B' }} className="border p-5 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 style={{ color: tokens.textPrimary || '#09090B' }} className="text-sm font-bold tracking-tight">{props.title || 'Verified Client Reviews'}</h2>
        <span style={{ color: tokens.textMuted || '#71717A' }} className="text-[11px]">{props.subtitle || 'Rated 4.9/5'}</span>
      </div>
      <div style={{ gridTemplateColumns: 'repeat(' + cols + ', minmax(0, 1fr))' }} className="grid gap-3">
        {reviews.map((r, i) => (
          <div key={i} style={{ borderColor: tokens.border || '#E4E4E7', borderRadius: Math.max(4, (tokens.radiusScale ?? 10) - 2) + 'px' }} className="border p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-amber-500 text-xs">★★★★★</span>
              <span style={{ color: tokens.textMuted || '#71717A' }} className="text-[10px] font-mono">{r.tag}</span>
            </div>
            <p style={{ color: tokens.textPrimary || '#18181B' }} className="text-xs leading-relaxed">"{r.quote}"</p>
            <div className="flex items-center gap-2 mt-auto pt-1">
              <span style={{ backgroundColor: tokens.primaryAction || '#18181B', color: tokens.primaryActionText || '#FFFFFF' }} className="w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0">{r.initials}</span>
              <span style={{ color: tokens.textMuted || '#52525B' }} className="text-[11px] font-medium truncate">{r.author}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}`,
};

export const SYSTEM_FAQ_ACCORDION_PLUGIN: StorePlugin = {
  id: 'sys-faq-accordion',
  name: 'FAQ Accordion',
  version: '1.0.0',
  author: 'Store Engine Core',
  description: 'Interactive expandable Q&A section for sizing, shipping, and care details.',
  category: 'Merchandising',
  targetKind: 'section',
  basePluginId: null,
  isSystem: true,
  isPublic: true,
  downloadsCount: 860,
  propsSchema: [
    { key: 'heading', label: 'FAQ Heading', labelRu: 'Заголовок FAQ', type: 'text', defaultValue: 'Frequently Asked Questions' },
    { key: 'q1', label: 'Question 1', labelRu: 'Вопрос 1', type: 'text', defaultValue: 'How fast is worldwide dispatch?' },
    { key: 'a1', label: 'Answer 1', labelRu: 'Ответ 1', type: 'text', defaultValue: 'Orders placed before 15:00 CET ship the same business day with tracked express courier.' },
    { key: 'q2', label: 'Question 2', labelRu: 'Вопрос 2', type: 'text', defaultValue: 'What is the return & exchange policy?' },
    { key: 'a2', label: 'Answer 2', labelRu: 'Ответ 2', type: 'text', defaultValue: 'Complimentary 30-day size exchanges and returns in unworn studio packaging.' },
    { key: 'q3', label: 'Question 3', labelRu: 'Вопрос 3', type: 'text', defaultValue: 'How do studio sizes fit?' },
    { key: 'a3', label: 'Answer 3', labelRu: 'Ответ 3', type: 'text', defaultValue: 'True to EU/US architectural grading. Check the size guide inside each product view.' },
  ],
  defaultStyles: {},
  sourceCode: `export default function FaqAccordion({ props }) {
  const tokens = useThemeTokens();
  const [openIdx, setOpenIdx] = useState(0);
  const items = [
    { q: props.q1 || 'How fast is dispatch?', a: props.a1 || 'Same-day dispatch.' },
    { q: props.q2 || 'Return policy?', a: props.a2 || '30-day complimentary returns.' },
    { q: props.q3 || 'How do sizes fit?', a: props.a3 || 'True to size.' },
  ];
  return (
    <div style={{ backgroundColor: tokens.surface || '#FFFFFF', borderColor: tokens.border || '#E4E4E7', borderRadius: (tokens.radiusScale ?? 10) + 'px', color: tokens.textPrimary || '#09090B' }} className="border p-5 space-y-3">
      <h2 style={{ color: tokens.textPrimary || '#09090B' }} className="text-sm font-bold tracking-tight">{props.heading || 'Frequently Asked Questions'}</h2>
      <div className="space-y-2">
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={idx} style={{ borderColor: tokens.border || '#E4E4E7', borderRadius: Math.max(4, (tokens.radiusScale ?? 10) - 2) + 'px' }} className="border overflow-hidden">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenIdx(isOpen ? -1 : idx);
                }}
                style={{ color: tokens.textPrimary || '#09090B' }}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-xs font-semibold"
              >
                <span>{item.q}</span>
                <span className="font-mono text-sm ml-2">{isOpen ? '−' : '+'}</span>
              </button>
              {isOpen ? (
                <div style={{ color: tokens.textMuted || '#52525B', borderColor: tokens.border || '#E4E4E7' }} className="px-3.5 pb-3 pt-1 text-xs leading-relaxed border-t">
                  {item.a}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}`,
};

export const SYSTEM_FLASH_BANNER_PLUGIN: StorePlugin = {
  id: 'sys-flash-banner',
  name: 'Flash Sale Timer',
  version: '1.0.0',
  author: 'Store Engine Core',
  description: 'High-contrast promo banner with live countdown timer and CTA action.',
  category: 'Marketing',
  targetKind: 'section',
  basePluginId: null,
  isSystem: true,
  isPublic: true,
  downloadsCount: 1090,
  propsSchema: [
    { key: 'badgeText', label: 'Badge Label', labelRu: 'Бейдж акции', type: 'text', defaultValue: 'FLASH DROP' },
    { key: 'headline', label: 'Headline', labelRu: 'Заголовок', type: 'text', defaultValue: 'Archive Capsule · 15% Off Ends Soon' },
    { key: 'promoCode', label: 'Promo Code', labelRu: 'Промокод', type: 'text', defaultValue: 'KINETIC15' },
    { key: 'minutesRemaining', label: 'Timer Minutes', labelRu: 'Минут на таймере', type: 'number', defaultValue: 90, min: 5, max: 720, step: 5 },
    { key: 'ctaLabel', label: 'Button Text', labelRu: 'Текст кнопки', type: 'text', defaultValue: 'Shop Offer' },
    { key: 'accentColor', label: 'Banner Accent', labelRu: 'Цвет акцента', type: 'color', defaultValue: '#DC2626' },
  ],
  defaultStyles: {},
  sourceCode: `export default function FlashBanner({ props }) {
  const tokens = useThemeTokens();
  const { catalog } = useCatalog();
  const initialSec = Math.max(60, Number(props.minutesRemaining || 90) * 60);
  const [secLeft, setSecLeft] = useState(initialSec);

  useEffect(() => {
    setSecLeft(Math.max(60, Number(props.minutesRemaining || 90) * 60));
  }, [props.minutesRemaining]);

  useEffect(() => {
    const t = setInterval(() => setSecLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  const h = String(Math.floor(secLeft / 3600)).padStart(2, '0');
  const m = String(Math.floor((secLeft % 3600) / 60)).padStart(2, '0');
  const s = String(secLeft % 60).padStart(2, '0');
  const accent = props.accentColor || tokens.primaryAction || '#DC2626';

  return (
    <div style={{ borderRadius: (tokens.radiusScale ?? 10) + 'px', borderColor: accent }} className="border-2 bg-zinc-950 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span style={{ backgroundColor: accent }} className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider text-white">
            {props.badgeText || 'FLASH DROP'}
          </span>
          <span className="text-xs sm:text-sm font-bold">{props.headline || 'Archive Offer'}</span>
        </div>
        <div className="text-[11px] text-zinc-400">
          Code: <span className="font-mono font-semibold text-white">{props.promoCode || 'KINETIC15'}</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 font-mono text-sm font-bold tabular-nums">
          <span className="px-2 py-1 rounded bg-white/10">{h}</span>:
          <span className="px-2 py-1 rounded bg-white/10">{m}</span>:
          <span className="px-2 py-1 rounded bg-white/10 text-rose-400">{s}</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (catalog[0]) navigate('pdp', catalog[0].id);
          }}
          style={{ backgroundColor: accent }}
          className="px-3.5 py-2 rounded-md text-xs font-semibold text-white hover:opacity-90"
        >
          {props.ctaLabel || 'Shop Offer'}
        </button>
      </div>
    </div>
  );
}`,
};

export const SYSTEM_LOOKBOOK_BANNER_PLUGIN: StorePlugin = {
  id: 'sys-lookbook-banner',
  name: 'Lookbook Banner',
  version: '1.0.0',
  author: 'Store Engine Core',
  description: 'Editorial full-bleed campaign banner with image backdrop and typography overlay.',
  category: 'Merchandising',
  targetKind: 'section',
  basePluginId: null,
  isSystem: true,
  isPublic: true,
  downloadsCount: 920,
  propsSchema: [
    { key: 'eyebrow', label: 'Eyebrow Tag', labelRu: 'Надзаголовок', type: 'text', defaultValue: 'SEASONAL LOOKBOOK · 04' },
    { key: 'headline', label: 'Headline', labelRu: 'Заголовок', type: 'text', defaultValue: 'Tactile Form & Daylight Surfaces' },
    { key: 'caption', label: 'Caption', labelRu: 'Описание', type: 'text', defaultValue: 'Explore limited sculptural editions crafted for everyday spaces.' },
    { key: 'imageUrl', label: 'Image URL', labelRu: 'URL изображения', type: 'text', defaultValue: '/assets/stock/lookbook-editorial.jpg' },
    { key: 'ctaLabel', label: 'CTA Label', labelRu: 'Текст кнопки', type: 'text', defaultValue: 'Explore Editorial' },
  ],
  defaultStyles: {},
  sourceCode: `export default function LookbookBanner({ props }) {
  const tokens = useThemeTokens();
  const { catalog } = useCatalog();
  const imgSrc = props.imageUrl || '/assets/stock/lookbook-editorial.jpg';
  return (
    <div style={{ borderRadius: (tokens.radiusScale ?? 10) + 'px', borderColor: tokens.border || '#E4E4E7' }} className="relative border overflow-hidden min-h-[210px] flex items-end">
      <img src={imgSrc} alt={props.headline || 'Lookbook'} className="absolute inset-0 w-full h-full object-cover" />
      <div style={{ background: 'linear-gradient(90deg, rgba(9,9,11,0.82) 0%, rgba(9,9,11,0.35) 60%, rgba(9,9,11,0.12) 100%)' }} className="absolute inset-0" />
      <div className="relative z-10 p-6 max-w-md space-y-2 text-white">
        <div className="text-[10px] font-mono uppercase tracking-widest text-zinc-300">{props.eyebrow || 'LOOKBOOK'}</div>
        <h2 className="text-lg sm:text-xl font-bold leading-tight">{props.headline || 'Editorial Capsule'}</h2>
        <p className="text-xs text-zinc-200 leading-relaxed">{props.caption}</p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (catalog[0]) navigate('pdp', catalog[0].id);
          }}
          style={{ backgroundColor: tokens.primaryAction || '#18181B', color: tokens.primaryActionText || '#FFFFFF' }}
          className="mt-1 px-4 py-2 rounded-md text-xs font-semibold hover:opacity-90"
        >
          {props.ctaLabel || 'Explore Editorial'}
        </button>
      </div>
    </div>
  );
}`,
};

export const SYSTEM_PLUGINS: StorePlugin[] = [
  SYSTEM_PROMO_TICKER_PLUGIN,
  SYSTEM_TRUST_BADGES_PLUGIN,
  SYSTEM_PRODUCT_CARD_PLUGIN,
  SYSTEM_TESTIMONIALS_GRID_PLUGIN,
  SYSTEM_FAQ_ACCORDION_PLUGIN,
  SYSTEM_FLASH_BANNER_PLUGIN,
  SYSTEM_LOOKBOOK_BANNER_PLUGIN,
];

export const COMMUNITY_SEED_PLUGINS: StorePlugin[] = [
  {
    id: 'mkt-flash-countdown',
    name: 'Flash Drop Countdown',
    version: '1.2.0',
    latestVersion: '1.2.0',
    author: 'Elena Volkova',
    authorUid: 'seed-elena',
    description: 'High-urgency live countdown banner with promo code & featured SKU jump.',
    category: 'Marketing',
    targetKind: 'section',
    basePluginId: null,
    isSystem: false,
    isPublic: true,
    downloadsCount: 486,
    propsSchema: [
      {
        key: 'headline',
        label: 'Drop Headline',
        labelRu: 'Заголовок дропа',
        type: 'text',
        defaultValue: 'CAPSULE 05 FLASH DROP ENDS IN',
      },
      {
        key: 'promoCode',
        label: 'Promo Code',
        labelRu: 'Промокод',
        type: 'text',
        defaultValue: 'KINETIC15',
      },
      {
        key: 'minutesRemaining',
        label: 'Countdown Minutes',
        labelRu: 'Минут на таймере',
        type: 'number',
        defaultValue: 45,
        min: 5,
        max: 360,
        step: 5,
      },
      {
        key: 'accentColor',
        label: 'Accent Color',
        labelRu: 'Акцентный цвет',
        type: 'color',
        defaultValue: '#DC2626',
      },
      {
        key: 'featuredSkuId',
        label: 'Spotlight SKU',
        labelRu: 'Товар дропа',
        type: 'sku-binding',
        defaultValue: 'sku-03',
      },
      {
        key: 'showCta',
        label: 'Show Shop Button',
        labelRu: 'Кнопка перехода',
        type: 'boolean',
        defaultValue: true,
      },
    ],
    defaultStyles: {
      borderRadius: '10px',
    },
    sourceCode: `export default function FlashDropCountdown({ props }) {
  const { getSkuById } = useCatalog();
  const sku = getSkuById(props.featuredSkuId);
  const initialSec = Math.max(60, Number(props.minutesRemaining || 45) * 60);
  const [secondsLeft, setSecondsLeft] = useState(initialSec);

  useEffect(() => {
    setSecondsLeft(Math.max(60, Number(props.minutesRemaining || 45) * 60));
  }, [props.minutesRemaining]);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      style={{ borderColor: props.accentColor || '#DC2626' }}
      className="rounded-lg border-2 bg-zinc-950 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span
            style={{ backgroundColor: props.accentColor || '#DC2626' }}
            className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider text-white"
          >
            LIVE DROP
          </span>
          <span className="text-xs font-bold tracking-wide">{props.headline}</span>
        </div>
        <div className="text-[11px] text-zinc-400">
          Use code <span className="font-mono text-white font-semibold">{props.promoCode}</span>
          {sku ? \` · Spotlight: \${sku.title} ($\${sku.price.toFixed(2)})\` : ''}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1 font-mono text-base font-bold tabular-nums">
          <span className="px-2 py-1 rounded bg-white/10">{hrs}</span>
          <span className="text-zinc-500">:</span>
          <span className="px-2 py-1 rounded bg-white/10">{mins}</span>
          <span className="text-zinc-500">:</span>
          <span className="px-2 py-1 rounded bg-white/10 text-rose-400">{secs}</span>
        </div>
        {props.showCta !== false && sku ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate('pdp', sku.id);
            }}
            style={{ backgroundColor: props.accentColor || '#DC2626' }}
            className="px-3.5 py-2 rounded-md text-xs font-semibold text-white hover:opacity-90"
          >
            Shop Drop
          </button>
        ) : null}
      </div>
    </div>
  );
}`,
  },
  {
    id: 'mkt-social-proof-strip',
    name: 'Live Social Proof Bar',
    version: '1.1.0',
    latestVersion: '1.1.0',
    author: 'Marcus Chen',
    authorUid: 'seed-marcus',
    description: 'Verified buyer rating, live active viewer count, and dispatch velocity indicator.',
    category: 'Social Proof',
    targetKind: 'section',
    basePluginId: null,
    isSystem: false,
    isPublic: true,
    downloadsCount: 342,
    propsSchema: [
      {
        key: 'ratingScore',
        label: 'Rating Score',
        labelRu: 'Рейтинг',
        type: 'text',
        defaultValue: '4.9 / 5.0',
      },
      {
        key: 'reviewCount',
        label: 'Verified Reviews',
        labelRu: 'Число отзывов',
        type: 'number',
        defaultValue: 1840,
        min: 10,
        max: 50000,
      },
      {
        key: 'activeViewers',
        label: 'Active Shoppers',
        labelRu: 'Активных покупателей',
        type: 'number',
        defaultValue: 38,
        min: 1,
        max: 999,
      },
      {
        key: 'highlightColor',
        label: 'Badge Color',
        labelRu: 'Цвет акцента',
        type: 'color',
        defaultValue: '#059669',
      },
      {
        key: 'showLivePulse',
        label: 'Show Live Dot',
        labelRu: 'Индикатор Live',
        type: 'boolean',
        defaultValue: true,
      },
    ],
    defaultStyles: {},
    sourceCode: `export default function SocialProofBar({ props }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="text-amber-500 text-sm tracking-tight">★★★★★</span>
        <span className="text-xs font-bold text-zinc-900 font-mono tabular-nums">
          {props.ratingScore}
        </span>
        <span className="text-xs text-zinc-500">
          from {Number(props.reviewCount || 1840).toLocaleString()} verified orders
        </span>
      </div>

      <div className="flex items-center gap-2 text-xs">
        {props.showLivePulse !== false && (
          <span
            style={{ backgroundColor: props.highlightColor || '#059669' }}
            className="w-2 h-2 rounded-full inline-block"
          />
        )}
        <span className="font-mono font-semibold text-zinc-800 tabular-nums">
          {props.activeViewers} shoppers
        </span>
        <span className="text-zinc-500">viewing this capsule right now</span>
      </div>
    </div>
  );
}`,
  },
  {
    id: 'mkt-rated-product-card',
    name: 'Rated Bestseller Card (★ 4.9)',
    version: '1.0.0',
    latestVersion: '1.1.0',
    author: 'Studio Labs',
    authorUid: 'seed-labs',
    description: 'Drop-in SKU card plugin with buyer rating, stock meter, and urgency badge.',
    category: 'Catalog',
    targetKind: 'card',
    basePluginId: 'sys-product-card',
    isSystem: false,
    isPublic: true,
    downloadsCount: 615,
    propsSchema: [
      {
        key: 'skuId',
        label: 'Bound SKU',
        labelRu: 'Привязанный SKU',
        type: 'sku-binding',
        defaultValue: 'sku-03',
      },
      {
        key: 'rating',
        label: 'Star Rating',
        labelRu: 'Рейтинг (звёзды)',
        type: 'number',
        defaultValue: 4.9,
        min: 3,
        max: 5,
        step: 0.1,
      },
      {
        key: 'reviewsCount',
        label: 'Review Count',
        labelRu: 'Отзывы',
        type: 'number',
        defaultValue: 128,
        min: 1,
        max: 9999,
      },
      {
        key: 'accentColor',
        label: 'Accent Color',
        labelRu: 'Акцент',
        type: 'color',
        defaultValue: '#2563EB',
      },
      {
        key: 'buttonLabel',
        label: 'Button Label',
        labelRu: 'Текст кнопки',
        type: 'text',
        defaultValue: 'Instant Add',
      },
    ],
    defaultStyles: {},
    sourceCode: `export default function RatedBestsellerCard({ props, sku: boundSku }) {
  const { getSkuById } = useCatalog();
  const { addToCart } = useCart();
  const tokens = useThemeTokens();
  const item = boundSku || getSkuById(props.skuId);
  if (!item) return null;

  const stockPct = Math.min(100, Math.max(12, Math.round((item.stock / 40) * 100)));

  return (
    <div
      style={{ borderRadius: \`\${tokens.radiusScale || 10}px\` }}
      className="border border-zinc-200 bg-white p-3 flex flex-col gap-2 h-full"
    >
      <div className="relative h-32 rounded-md bg-zinc-100 flex items-center justify-center p-2">
        <ProductArtwork sku={item} className="max-h-full w-auto object-contain" />
        <span
          style={{ backgroundColor: props.accentColor || '#2563EB' }}
          className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-semibold text-white"
        >
          ★ {Number(props.rating || 4.9).toFixed(1)}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between text-[10px] text-zinc-500">
          <span>{item.category}</span>
          <span className="font-mono">{props.reviewsCount || 128} reviews</span>
        </div>
        <h3 className="text-xs font-semibold text-zinc-900 truncate mt-0.5">{item.title}</h3>
        <div className="text-sm font-bold text-zinc-950 font-mono tabular-nums mt-1">
          \${item.price.toFixed(2)}
        </div>
        <div className="mt-1.5">
          <div className="flex justify-between text-[9px] font-mono text-zinc-500 mb-0.5">
            <span>Stock</span>
            <span>{item.stock} left</span>
          </div>
          <div className="h-1 rounded-full bg-zinc-100 overflow-hidden">
            <div
              style={{ width: \`\${stockPct}%\`, backgroundColor: props.accentColor || '#2563EB' }}
              className="h-full rounded-full"
            />
          </div>
        </div>
      </div>

      <button
        type="button"
        disabled={item.stock === 0}
        onClick={(e) => {
          e.stopPropagation();
          addToCart(item, item.sizes?.[0] || 'One Size');
        }}
        style={{ backgroundColor: props.accentColor || '#2563EB' }}
        className="w-full py-1.5 rounded-md text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40"
      >
        {item.stock === 0 ? 'Sold Out' : props.buttonLabel || 'Instant Add'}
      </button>
    </div>
  );
}`,
  },
  {
    id: 'mkt-editorial-lookbook',
    name: 'Editorial Lookbook Duo',
    version: '1.0.0',
    latestVersion: '1.0.0',
    author: 'Nordic Commerce',
    authorUid: 'seed-nordic',
    description: '2-card editorial capsule spotlight bound directly to catalog SKUs.',
    category: 'Merchandising',
    targetKind: 'section',
    basePluginId: null,
    isSystem: false,
    isPublic: true,
    downloadsCount: 279,
    propsSchema: [
      {
        key: 'sectionTitle',
        label: 'Lookbook Heading',
        labelRu: 'Заголовок лукбука',
        type: 'text',
        defaultValue: 'CURATED CAPSULE DUO',
      },
      {
        key: 'primarySkuId',
        label: 'Left Spotlight SKU',
        labelRu: 'Левый товар',
        type: 'sku-binding',
        defaultValue: 'sku-01',
      },
      {
        key: 'secondarySkuId',
        label: 'Right Spotlight SKU',
        labelRu: 'Правый товар',
        type: 'sku-binding',
        defaultValue: 'sku-02',
      },
      {
        key: 'surfaceColor',
        label: 'Backdrop Color',
        labelRu: 'Цвет фона',
        type: 'color',
        defaultValue: '#F4F4F5',
      },
    ],
    defaultStyles: {},
    sourceCode: `export default function EditorialLookbookDuo({ props }) {
  const { getSkuById } = useCatalog();
  const { addToCart } = useCart();
  const leftSku = getSkuById(props.primarySkuId);
  const rightSku = getSkuById(props.secondarySkuId);
  const pair = [leftSku, rightSku].filter(Boolean);

  return (
    <div
      style={{ backgroundColor: props.surfaceColor || '#F4F4F5' }}
      className="rounded-xl border border-zinc-200 p-5 space-y-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold tracking-tight text-zinc-950">{props.sectionTitle}</h2>
        <span className="text-[10px] font-mono uppercase text-zinc-500">LOOKBOOK PLUGIN</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {pair.map((sku) => (
          <div key={sku.id} className="bg-white rounded-lg border border-zinc-200 p-3 flex items-center gap-3">
            <div className="w-20 h-20 rounded bg-zinc-100 p-2 flex items-center justify-center shrink-0">
              <ProductArtwork sku={sku} className="max-h-full w-auto object-contain" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] text-zinc-400 uppercase">{sku.category}</div>
              <div className="text-xs font-semibold text-zinc-900 truncate">{sku.title}</div>
              <div className="text-xs font-mono font-bold text-zinc-800 mt-0.5">\${sku.price.toFixed(2)}</div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  addToCart(sku, sku.sizes?.[0] || 'One Size');
                }}
                className="mt-2 px-2.5 py-1 rounded bg-zinc-900 text-white text-[10px] font-semibold hover:bg-zinc-800"
              >
                Quick Add
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}`,
  },
];

export function createBlankPluginTemplate(
  authorName = 'Creator',
  authorUid?: string,
): StorePlugin {
  const id = `user-plugin-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`;
  return {
    id,
    name: 'Custom Store Block',
    version: '1.0.0',
    author: authorName,
    authorUid,
    description: 'Custom JSX storefront component powered by Store Engine SDK.',
    category: 'Custom',
    targetKind: 'section',
    basePluginId: null,
    isSystem: false,
    isPublic: false,
    downloadsCount: 0,
    propsSchema: [
      {
        key: 'title',
        label: 'Banner Title',
        labelRu: 'Заголовок блока',
        type: 'text',
        defaultValue: 'New Seasonal Drop',
      },
      {
        key: 'subtitle',
        label: 'Subtitle',
        labelRu: 'Подзаголовок',
        type: 'text',
        defaultValue: 'Built with Store Engine Plugin IDE',
      },
      {
        key: 'accentColor',
        label: 'Accent Color',
        labelRu: 'Акцентный цвет',
        type: 'color',
        defaultValue: '#2563EB',
      },
      {
        key: 'skuId',
        label: 'Featured SKU',
        labelRu: 'Товар',
        type: 'sku-binding',
        defaultValue: 'sku-01',
      },
      {
        key: 'showCta',
        label: 'Show Action Button',
        labelRu: 'Показывать кнопку',
        type: 'boolean',
        defaultValue: true,
      },
    ],
    defaultStyles: {},
    sourceCode: `export default function CustomStoreBlock({ props }) {
  const { getSkuById } = useCatalog();
  const { addToCart } = useCart();
  const sku = getSkuById(props.skuId);

  return (
    <div
      style={{ borderColor: props.accentColor || '#2563EB' }}
      className="rounded-xl border bg-white p-5 flex flex-wrap items-center justify-between gap-4"
    >
      <div>
        <div
          style={{ color: props.accentColor || '#2563EB' }}
          className="text-[10px] font-mono font-semibold uppercase tracking-wider"
        >
          Custom Plugin
        </div>
        <h3 className="text-base font-bold text-zinc-950 mt-0.5">{props.title}</h3>
        <p className="text-xs text-zinc-500 mt-0.5">{props.subtitle}</p>
      </div>

      {props.showCta !== false && sku ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            addToCart(sku, sku.sizes?.[0] || 'One Size');
          }}
          style={{ backgroundColor: props.accentColor || '#2563EB' }}
          className="px-4 py-2 rounded-md text-xs font-semibold text-white hover:opacity-90"
        >
          Add {sku.title} (\${sku.price.toFixed(0)})
        </button>
      ) : null}
    </div>
  );
}`,
  };
}
