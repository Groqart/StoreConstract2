import React, { useState } from 'react';
import {
  Box,
  Database,
  Image as ImageIcon,
  Palette,
  Plus,
  Search,
  Check,
} from 'lucide-react';
import { AssetTab, ColorSwatch, ProductSku } from '../engine/types';
import {
  COLOR_SWATCHES,
  PRODUCT_CATALOG,
  UI_BLOCK_TEMPLATES,
} from '../engine/initialData';
import { ProductIllustration } from './ProductIllustration';

interface AssetsPanelProps {
  selectedCardSkuId?: string;
  onInsertSkuCard: (sku: ProductSku) => void;
  onBindSkuToSelected: (sku: ProductSku) => void;
  onApplyBlockTemplate: (templateId: string) => void;
  onApplySwatch: (swatch: ColorSwatch) => void;
  activeSwatchHex?: string;
}

export const AssetsPanel: React.FC<AssetsPanelProps> = ({
  selectedCardSkuId,
  onInsertSkuCard,
  onBindSkuToSelected,
  onApplyBlockTemplate,
  onApplySwatch,
  activeSwatchHex,
}) => {
  const [activeTab, setActiveTab] = useState<AssetTab>('catalog');
  const [search, setSearch] = useState('');

  const tabs: { id: AssetTab; label: string; icon: React.ReactNode }[] = [
    { id: 'blocks', label: 'Blocks', icon: <Box className="w-3 h-3 shrink-0" /> },
    { id: 'catalog', label: 'Catalog', icon: <Database className="w-3 h-3 shrink-0" /> },
    { id: 'media', label: 'Media', icon: <ImageIcon className="w-3 h-3 shrink-0" /> },
    { id: 'styles', label: 'Styles', icon: <Palette className="w-3 h-3 shrink-0" /> },
  ];

  const filteredSkus = PRODUCT_CATALOG.filter(
    (s) =>
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.sku.toLowerCase().includes(search.toLowerCase()) ||
      s.category.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <section
      aria-label="Store assets and catalog library"
      className="flex flex-col bg-[#161920] h-[340px] shrink-0"
    >
      <div className="px-3 py-2 border-b border-white/[0.07] flex items-center justify-between">
        <h2 className="text-xs font-semibold text-zinc-200 tracking-wide">
          Store Library
        </h2>
        <span className="text-[11px] text-zinc-500 font-mono tabular-nums">
          {PRODUCT_CATALOG.length} SKUs
        </span>
      </div>

      {/* E-Commerce Tabs */}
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
              onClick={() => setActiveTab(tab.id)}
              className={`py-2 px-1.5 text-[11px] font-medium flex items-center justify-center gap-1 border-b-2 transition-colors whitespace-nowrap ${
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

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-2.5">
        {activeTab === 'catalog' && (
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU or product..."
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
                    className={`group rounded-md border p-1.5 bg-[#0F1217] transition-colors ${
                      isBoundToSelected
                        ? 'border-violet-500/60 bg-violet-500/5'
                        : 'border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div className="h-14 rounded bg-zinc-100 flex items-center justify-center p-1 mb-1.5 relative overflow-hidden">
                      <ProductIllustration artworkId={sku.artworkId} className="h-12 w-auto" />
                      <button
                        type="button"
                        onClick={() => onInsertSkuCard(sku)}
                        title={`Add ${sku.title} card to grid`}
                        aria-label={`Add ${sku.title} to grid`}
                        className="absolute top-1 right-1 w-5 h-5 rounded bg-zinc-900/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-blue-600 transition-opacity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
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
          <div className="grid grid-cols-2 gap-2">
            {PRODUCT_CATALOG.slice(0, 6).map((sku) => (
              <button
                key={sku.id}
                type="button"
                onClick={() =>
                  selectedCardSkuId ? onBindSkuToSelected(sku) : onInsertSkuCard(sku)
                }
                className="rounded-md border border-white/[0.08] hover:border-blue-500/50 bg-[#0F1217] p-1.5 text-left transition-colors"
              >
                <div className="h-16 rounded bg-zinc-100 flex items-center justify-center p-1 mb-1">
                  <ProductIllustration artworkId={sku.artworkId} className="h-14 w-auto" />
                </div>
                <div className="text-[10px] text-zinc-300 truncate">{sku.artworkId}.svg</div>
              </button>
            ))}
          </div>
        )}

        {activeTab === 'styles' && (
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-zinc-300">
                  Color Palette / Swatches
                </span>
                <span className="text-[10px] text-zinc-500">Click to apply</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {COLOR_SWATCHES.map((swatch) => {
                  const isActive =
                    activeSwatchHex?.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      onClick={() => onApplySwatch(swatch)}
                      title={`${swatch.name} (${swatch.hex})`}
                      aria-label={`Apply color swatch ${swatch.name}`}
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

            <div className="pt-2 border-t border-white/[0.06]">
              <div className="text-[11px] font-medium text-zinc-300 mb-1.5">
                Typography Tokens
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between px-2 py-1 rounded bg-[#0E1014] border border-white/[0.06]">
                  <span className="font-display text-zinc-200">Display</span>
                  <span className="font-mono text-[10px] text-zinc-400">Outfit 600</span>
                </div>
                <div className="flex items-center justify-between px-2 py-1 rounded bg-[#0E1014] border border-white/[0.06]">
                  <span className="text-zinc-200">UI & Body</span>
                  <span className="font-mono text-[10px] text-zinc-400">Plus Jakarta 500</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
