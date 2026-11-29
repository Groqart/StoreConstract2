import React, { useState } from 'react';
import {
  Box,
  Check,
  Database,
  Image as ImageIcon,
  Palette,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import {
  AssetTab,
  ColorSwatch,
  CustomMediaAsset,
  Locale,
  ProductSku,
  ThemeTokens,
  TokenHighlightType,
} from '../engine/types';
import { COLOR_SWATCHES, UI_BLOCK_TEMPLATES } from '../engine/initialData';
import { ProductIllustration } from './ProductIllustration';
import { tr } from '../i18n/translations';

interface AssetsPanelProps {
  catalog: ProductSku[];
  selectedCardSkuId?: string;
  themeTokens: ThemeTokens;
  customMedia: CustomMediaAsset[];
  locale: Locale;
  onInsertSkuCard: (sku: ProductSku) => void;
  onBindSkuToSelected: (sku: ProductSku) => void;
  onApplyBlockTemplate: (templateId: string) => void;
  onApplyGlobalTokenColor: (swatch: ColorSwatch) => void;
  onUpdateThemeTokens: (patch: Partial<ThemeTokens>) => void;
  onAddCustomMedia: (asset: CustomMediaAsset) => void;
  onApplyMediaToSelectedSku: (imageUrl: string) => void;
  onOpenCsvImport: () => void;
  onHoverToken: (type: TokenHighlightType) => void;
}

export const AssetsPanel: React.FC<AssetsPanelProps> = ({
  catalog,
  selectedCardSkuId,
  themeTokens,
  customMedia,
  locale,
  onInsertSkuCard,
  onBindSkuToSelected,
  onApplyBlockTemplate,
  onApplyGlobalTokenColor,
  onUpdateThemeTokens,
  onAddCustomMedia,
  onApplyMediaToSelectedSku,
  onOpenCsvImport,
  onHoverToken,
}) => {
  const [activeTab, setActiveTab] = useState<AssetTab>('catalog');
  const [search, setSearch] = useState('');
  const [mediaSubTab, setMediaSubTab] = useState<'presets' | 'uploads'>('presets');
  const [customUrlInput, setCustomUrlInput] = useState('');

  const tabs: { id: AssetTab; label: string; icon: React.ReactNode }[] = [
    { id: 'blocks', label: tr(locale, 'blocks'), icon: <Box className="w-3 h-3 shrink-0" /> },
    { id: 'catalog', label: tr(locale, 'catalog'), icon: <Database className="w-3 h-3 shrink-0" /> },
    { id: 'media', label: tr(locale, 'media'), icon: <ImageIcon className="w-3 h-3 shrink-0" /> },
    { id: 'styles', label: tr(locale, 'styles'), icon: <Palette className="w-3 h-3 shrink-0" /> },
  ];

  const filteredSkus = catalog.filter(
    (s) =>
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.sku.toLowerCase().includes(search.toLowerCase()) ||
      s.category.toLowerCase().includes(search.toLowerCase()),
  );

  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onAddCustomMedia({
            id: `media-${Date.now().toString(36)}`,
            name: file.name,
            url: reader.result,
          });
          setMediaSubTab('uploads');
        }
      };
      reader.readAsDataURL(file);
    });
  };

  return (
    <section
      aria-label="Store assets and catalog library"
      className="flex flex-col bg-[#161920] h-[340px] shrink-0"
    >
      <div className="px-3 py-2 border-b border-white/[0.07] flex items-center justify-between">
        <h2 className="text-xs font-semibold text-zinc-200 tracking-wide">
          {tr(locale, 'storeLibrary')}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenCsvImport}
            title="Import catalog CSV"
            className="text-[10px] font-medium text-blue-400 hover:text-blue-300 flex items-center gap-1"
          >
            <Upload className="w-3 h-3" />
            <span>CSV</span>
          </button>
          <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
            {catalog.length} SKUs
          </span>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Store library categories"
        className="grid grid-cols-4 border-b border-white/[0.07] bg-[#12151B]"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id !== 'styles') onHoverToken(null);
              }}
              className={`py-2 px-1 text-[11px] font-medium flex items-center justify-center gap-1 border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-blue-500 text-white bg-white/[0.03]'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5">
        {activeTab === 'catalog' && (
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr(locale, 'searchCatalogPlaceholder')}
                aria-label="Search SKU or product"
                className="w-full bg-[#0E1014] border border-white/[0.08] rounded-md pl-8 pr-2.5 py-1 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-blue-500/60"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {filteredSkus.map((sku) => {
                const isBoundToSelected = selectedCardSkuId === sku.id;
                return (
                  <div
                    key={sku.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/store-sku-id', sku.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className={`group rounded-md border p-1.5 bg-[#0F1217] transition-colors cursor-grab active:cursor-grabbing ${
                      isBoundToSelected
                        ? 'border-violet-500/60 bg-violet-500/5'
                        : 'border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div className="h-14 rounded bg-zinc-100 flex items-center justify-center p-1 mb-1.5 relative overflow-hidden">
                      {sku.customImageUrl ? (
                        <img
                          src={sku.customImageUrl}
                          alt={sku.title}
                          referrerPolicy="no-referrer"
                          className="max-h-full w-auto object-contain"
                        />
                      ) : (
                        <ProductIllustration artworkId={sku.artworkId} className="h-12 w-auto" />
                      )}
                      <button
                        type="button"
                        onClick={() => onInsertSkuCard(sku)}
                        title={`Add ${sku.title} card to grid`}
                        aria-label={`Add ${sku.title} to grid`}
                        className="absolute top-1 right-1 w-5 h-5 rounded bg-zinc-900/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-blue-600 transition-opacity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      {sku.stock === 0 && (
                        <span className="absolute bottom-1 left-1 px-1 py-0.2 bg-rose-600 text-white text-[8px] font-semibold rounded">
                          {locale === 'ru' ? '0 шт.' : '0 left'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-medium text-zinc-200 truncate">
                      {sku.title}
                    </div>
                    <div className="flex items-center justify-between mt-0.5 text-[10px]">
                      <span className="font-mono tabular-nums text-zinc-400">
                        ${sku.price.toFixed(2)}
                      </span>
                      {selectedCardSkuId ? (
                        <button
                          type="button"
                          onClick={() => onBindSkuToSelected(sku)}
                          className={`text-[10px] font-medium transition-colors ${
                            isBoundToSelected
                              ? 'text-violet-400'
                              : 'text-blue-400 hover:text-blue-300'
                          }`}
                        >
                          {isBoundToSelected ? tr(locale, 'boundBtn') : tr(locale, 'bindBtn')}
                        </button>
                      ) : (
                        <span className="text-zinc-500 font-mono">
                          {sku.stock} {tr(locale, 'leftLabel')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'blocks' && (
          <div className="space-y-1.5">
            <div className="px-1 pb-0.5 text-[10px] text-zinc-500">
              {tr(locale, 'dragBlockHint')}
            </div>
            {UI_BLOCK_TEMPLATES.map((blk) => {
              const blockNameRu: Record<string, { name: string; sub: string }> = {
                'blk-card': { name: 'Карточка товара', sub: 'SKU с кнопкой корзины' },
                'blk-quick-order': { name: 'Быстрый заказ', sub: 'Выбор размера на карточке' },
                'blk-editorial-card': { name: 'Эдиториал 3:4', sub: 'Портретное фото + hover CTA' },
                'blk-promo-ticker': { name: 'Промо-строка', sub: 'Бегущая строка акций' },
                'blk-trust-badges': { name: 'Преимущества', sub: 'Доставка и гарантия (3 кол.)' },
                'blk-featured-collection': { name: 'Избранная капсула', sub: 'Закрепленные хиты продаж' },
              };
              const displayName = locale === 'ru' ? blockNameRu[blk.id]?.name ?? blk.name : blk.name;
              const displaySub = locale === 'ru' ? blockNameRu[blk.id]?.sub ?? blk.subtitle : blk.subtitle;

              const renderWireframe = (id: string) => {
                if (id === 'blk-promo-ticker') {
                  return (
                    <svg viewBox="0 0 48 32" className="w-11 h-7 shrink-0" aria-hidden="true">
                      <rect x="2" y="10" width="44" height="12" rx="2" fill="#2563EB" fillOpacity="0.28" stroke="#3B82F6" strokeWidth="1" />
                      <line x1="7" y1="16" x2="26" y2="16" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" />
                      <line x1="31" y1="16" x2="41" y2="16" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  );
                }
                if (id === 'blk-trust-badges') {
                  return (
                    <svg viewBox="0 0 48 32" className="w-11 h-7 shrink-0" aria-hidden="true">
                      <rect x="2" y="6" width="13" height="20" rx="2" fill="#10B981" fillOpacity="0.16" stroke="#10B981" strokeWidth="0.9" />
                      <rect x="17.5" y="6" width="13" height="20" rx="2" fill="#10B981" fillOpacity="0.16" stroke="#10B981" strokeWidth="0.9" />
                      <rect x="33" y="6" width="13" height="20" rx="2" fill="#10B981" fillOpacity="0.16" stroke="#10B981" strokeWidth="0.9" />
                      <circle cx="8.5" cy="13" r="2.2" fill="#34D399" />
                      <circle cx="24" cy="13" r="2.2" fill="#34D399" />
                      <circle cx="39.5" cy="13" r="2.2" fill="#34D399" />
                    </svg>
                  );
                }
                if (id === 'blk-featured-collection') {
                  return (
                    <svg viewBox="0 0 48 32" className="w-11 h-7 shrink-0" aria-hidden="true">
                      <line x1="4" y1="6" x2="24" y2="6" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
                      <rect x="3" y="10" width="12" height="16" rx="2" fill="#F59E0B" fillOpacity="0.2" stroke="#F59E0B" strokeWidth="0.9" />
                      <rect x="18" y="10" width="12" height="16" rx="2" fill="#F59E0B" fillOpacity="0.2" stroke="#F59E0B" strokeWidth="0.9" />
                      <rect x="33" y="10" width="12" height="16" rx="2" fill="#F59E0B" fillOpacity="0.2" stroke="#F59E0B" strokeWidth="0.9" />
                    </svg>
                  );
                }
                if (id === 'blk-quick-order') {
                  return (
                    <svg viewBox="0 0 48 32" className="w-11 h-7 shrink-0" aria-hidden="true">
                      <rect x="10" y="2" width="28" height="28" rx="3" fill="#1E293B" stroke="#38BDF8" strokeWidth="1" />
                      <rect x="14" y="5" width="20" height="10" rx="1.5" fill="#334155" />
                      <rect x="14" y="17" width="5" height="4" rx="1" fill="#38BDF8" />
                      <rect x="21.5" y="17" width="5" height="4" rx="1" fill="#475569" />
                      <rect x="29" y="17" width="5" height="4" rx="1" fill="#475569" />
                      <rect x="14" y="23" width="20" height="4" rx="1" fill="#3B82F6" />
                    </svg>
                  );
                }
                if (id === 'blk-editorial-card') {
                  return (
                    <svg viewBox="0 0 48 32" className="w-11 h-7 shrink-0" aria-hidden="true">
                      <rect x="12" y="2" width="24" height="28" rx="3" fill="#1E293B" stroke="#A78BFA" strokeWidth="1" />
                      <rect x="15" y="5" width="18" height="17" rx="1.5" fill="#4C1D95" fillOpacity="0.45" />
                      <line x1="16" y1="25" x2="31" y2="25" stroke="#C4B5FD" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  );
                }
                return (
                  <svg viewBox="0 0 48 32" className="w-11 h-7 shrink-0" aria-hidden="true">
                    <rect x="11" y="2" width="26" height="28" rx="3" fill="#1E293B" stroke="#64748B" strokeWidth="1" />
                    <rect x="14" y="5" width="20" height="12" rx="1.5" fill="#334155" />
                    <line x1="14" y1="20" x2="28" y2="20" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" />
                    <rect x="14" y="23" width="20" height="4" rx="1" fill="#475569" />
                  </svg>
                );
              };

              return (
                <div
                  key={blk.id}
                  draggable
                  data-testid={`library-block-${blk.id}`}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/x-store-block', blk.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => onApplyBlockTemplate(blk.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onApplyBlockTemplate(blk.id);
                    }
                  }}
                  className="w-full text-left p-2 rounded-md bg-[#0F1217] border border-white/[0.08] hover:border-blue-500/50 hover:bg-blue-500/5 transition-colors flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {renderWireframe(blk.id)}
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-100 truncate">
                        {displayName}
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {displaySub}
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400 shrink-0 px-1.5 py-0.5 rounded bg-white/[0.04]">
                    {tr(locale, 'addBtn')}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'media' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 bg-[#0E1014] border border-white/[0.08] rounded p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setMediaSubTab('presets')}
                className={`py-1 rounded font-medium ${
                  mediaSubTab === 'presets' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                }`}
              >
                {tr(locale, 'vectorStudio')}
              </button>
              <button
                type="button"
                onClick={() => setMediaSubTab('uploads')}
                className={`py-1 rounded font-medium ${
                  mediaSubTab === 'uploads' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                }`}
              >
                {tr(locale, 'customMediaTab')} ({customMedia.length})
              </button>
            </div>

            {mediaSubTab === 'presets' ? (
              <div className="grid grid-cols-2 gap-2">
                {catalog.slice(0, 6).map((sku) => (
                  <button
                    key={sku.id}
                    type="button"
                    onClick={() =>
                      selectedCardSkuId ? onBindSkuToSelected(sku) : onInsertSkuCard(sku)
                    }
                    className="rounded-md border border-white/[0.08] hover:border-blue-500/50 bg-[#0F1217] p-1.5 text-left transition-colors"
                  >
                    <div className="h-14 rounded bg-zinc-100 flex items-center justify-center p-1 mb-1">
                      <ProductIllustration artworkId={sku.artworkId} className="h-12 w-auto" />
                    </div>
                    <div className="text-[10px] text-zinc-300 truncate">{sku.artworkId}.svg</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileUpload(e.dataTransfer.files);
                  }}
                  className="block border border-dashed border-white/15 hover:border-blue-500/50 rounded-md p-2.5 text-center cursor-pointer bg-[#0E1014]"
                >
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handleFileUpload(e.target.files)}
                    className="hidden"
                  />
                  <Upload className="w-4 h-4 text-zinc-400 mx-auto mb-1" />
                  <span className="text-[11px] text-zinc-300 block">
                    {tr(locale, 'dropImageHint')}
                  </span>
                </label>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customUrlInput.trim()) return;
                    onAddCustomMedia({
                      id: `media-${Date.now().toString(36)}`,
                      name: 'External Asset',
                      url: customUrlInput.trim(),
                    });
                    setCustomUrlInput('');
                  }}
                  className="flex gap-1"
                >
                  <input
                    type="url"
                    value={customUrlInput}
                    onChange={(e) => setCustomUrlInput(e.target.value)}
                    placeholder={tr(locale, 'pasteImageUrl')}
                    className="min-w-0 flex-1 bg-[#0E1014] border border-white/10 rounded px-2 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-medium shrink-0"
                  >
                    {tr(locale, 'addBtn')}
                  </button>
                </form>

                {customMedia.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {customMedia.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onApplyMediaToSelectedSku(m.url)}
                        className="rounded border border-white/10 hover:border-blue-500/50 p-1 bg-[#0F1217] text-left"
                      >
                        <img
                          src={m.url}
                          alt={m.name}
                          referrerPolicy="no-referrer"
                          className="h-12 w-full object-cover rounded bg-zinc-900 mb-1"
                        />
                        <div className="text-[10px] text-zinc-300 truncate">{m.name}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'styles' && (
          <div className="space-y-3">
            <div className="px-2 py-1 rounded bg-blue-500/10 border border-blue-500/20 text-[10px] text-blue-300">
              {tr(locale, 'tokenHoverHint')}
            </div>

            <div
              onMouseEnter={() => onHoverToken('color')}
              onMouseLeave={() => onHoverToken(null)}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-zinc-300">
                  {tr(locale, 'globalPrimaryToken')}
                </span>
                <span className="text-[10px] text-blue-400">
                  {tr(locale, 'allLinkedCards')}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {COLOR_SWATCHES.map((swatch) => {
                  const isActive =
                    themeTokens.primaryAction.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => onApplyGlobalTokenColor(swatch)}
                      title={`${swatch.name} (${swatch.hex})`}
                      aria-label={`Apply global token ${swatch.name}`}
                      className="group flex flex-col items-center gap-1 text-center"
                    >
                      <span
                        className={`w-full h-8 rounded-md border flex items-center justify-center transition-transform group-hover:scale-105 ${
                          isActive
                            ? 'border-blue-400 ring-2 ring-blue-500/30'
                            : 'border-white/15'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {isActive && (
                          <Check
                            className={`w-3.5 h-3.5 ${
                              swatch.hex === '#F4F4F5' || swatch.hex === '#C6B9A6'
                                ? 'text-zinc-900'
                                : 'text-white'
                            }`}
                          />
                        )}
                      </span>
                      <span className="text-[10px] text-zinc-400 truncate w-full">
                        {swatch.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              onMouseEnter={() => onHoverToken('radius')}
              onMouseLeave={() => onHoverToken(null)}
              className="pt-2 border-t border-white/[0.06] space-y-2"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-300">{tr(locale, 'globalRadius')}</span>
                <span className="font-mono tabular-nums text-zinc-400">
                  {themeTokens.radiusScale}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                step={2}
                value={themeTokens.radiusScale}
                onChange={(e) =>
                  onUpdateThemeTokens({ radiusScale: Number(e.target.value) })
                }
                aria-label="Global radius scale"
                className="w-full accent-blue-500"
              />
            </div>

            <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
              <div className="text-[11px] font-medium text-zinc-300">
                {tr(locale, 'typographyTokens')}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                {(['Outfit', 'Plus Jakarta Sans'] as const).map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => onUpdateThemeTokens({ fontHeading: font })}
                    className={`px-2 py-1.5 rounded border text-left truncate ${
                      themeTokens.fontHeading === font
                        ? 'bg-blue-600/20 border-blue-500/50 text-white'
                        : 'bg-[#0E1014] border-white/[0.08] text-zinc-400'
                    }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
