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
                          0 left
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
                          {isBoundToSelected ? 'Bound' : 'Bind'}
                        </button>
                      ) : (
                        <span className="text-zinc-500 font-mono">{sku.stock} left</span>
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
            {UI_BLOCK_TEMPLATES.map((blk) => (
              <button
                key={blk.id}
                type="button"
                onClick={() => onApplyBlockTemplate(blk.id)}
                className="w-full text-left p-2 rounded-md bg-[#0F1217] border border-white/[0.08] hover:border-blue-500/50 hover:bg-blue-500/5 transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-100">{blk.name}</div>
                  <div className="text-[11px] text-zinc-400 truncate">{blk.subtitle}</div>
                </div>
                <span className="text-[10px] font-mono text-zinc-400 shrink-0 px-1.5 py-0.5 rounded bg-white/[0.04]">
                  Add
                </span>
              </button>
            ))}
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
                Vector Studio
              </button>
              <button
                type="button"
                onClick={() => setMediaSubTab('uploads')}
                className={`py-1 rounded font-medium ${
                  mediaSubTab === 'uploads' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                }`}
              >
                Custom ({customMedia.length})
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
                    Drop image or click to upload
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
                    placeholder="Paste image URL..."
                    className="flex-1 bg-[#0E1014] border border-white/10 rounded px-2 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded bg-blue-600 text-white text-[11px] font-medium"
                  >
                    Add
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
