import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronRight,
  Database,
  Laptop,
  Link2,
  Link2Off,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
} from 'lucide-react';
import {
  Breakpoint,
  CardBindings,
  CardConfig,
  CssUnit,
  EditorComplexity,
  InteractionState,
  Locale,
  ProductSku,
  SmartCardPreset,
  StoreDocument,
} from '../engine/types';
import {
  applySmartCardPreset,
  convertUnitValue,
  getBreadcrumbPath,
  getSkuById,
  resolveGridForBreakpoint,
  resolveHeroForBreakpoint,
  updateGridGap,
} from '../engine/storeEngine';
import { tr } from '../i18n/translations';

interface InspectorPanelProps {
  doc: StoreDocument;
  catalog: ProductSku[];
  selectedId: string;
  breakpoint: Breakpoint;
  complexity: EditorComplexity;
  locale: Locale;
  activeState: InteractionState;
  onActiveStateChange: (state: InteractionState) => void;
  onSelect: (id: string) => void;
  onUpdateDoc: (updater: (prev: StoreDocument) => StoreDocument) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  doc,
  catalog,
  selectedId,
  breakpoint,
  complexity,
  locale,
  activeState,
  onActiveStateChange,
  onSelect,
  onUpdateDoc,
}) => {
  const [newNavLink, setNewNavLink] = useState('');
  const selectedNode = doc.nodes[selectedId];
  const breadcrumbs = getBreadcrumbPath(doc, selectedId);
  const isPro = complexity === 'pro';

  const BreakpointBadge = () => (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10px] font-mono">
      {breakpoint === 'desktop' ? (
        <Laptop className="w-2.5 h-2.5" />
      ) : breakpoint === 'tablet' ? (
        <Tablet className="w-2.5 h-2.5" />
      ) : (
        <Smartphone className="w-2.5 h-2.5" />
      )}
      <span>{breakpoint}</span>
    </span>
  );

  const renderSectionTitle = (title: string, badge?: React.ReactNode) => (
    <div className="flex items-center justify-between pb-2">
      <span className="text-[11px] font-semibold text-zinc-200 tracking-wide">
        {title}
      </span>
      {typeof badge === 'string' ? (
        <span className="text-[10px] font-mono text-violet-300 bg-violet-500/15 px-1.5 py-0.5 rounded">
          {badge}
        </span>
      ) : (
        badge
      )}
    </div>
  );

  const renderCardInspector = (card: CardConfig) => {
    const sku = getSkuById(card.skuId, catalog);
    const stateStyle = card.states[activeState];

    const patchCard = (patch: Partial<CardConfig>) => {
      onUpdateDoc((prev) => ({
        ...prev,
        cards: {
          ...prev.cards,
          [card.id]: {
            ...prev.cards[card.id],
            ...patch,
          },
        },
      }));
    };

    const patchStateStyle = (patch: Partial<typeof stateStyle>) => {
      onUpdateDoc((prev) => ({
        ...prev,
        cards: {
          ...prev.cards,
          [card.id]: {
            ...prev.cards[card.id],
            useGlobalTokens:
              activeState === 'normal' && patch.buttonBg !== undefined
                ? false
                : prev.cards[card.id].useGlobalTokens,
            states: {
              ...prev.cards[card.id].states,
              [activeState]: {
                ...prev.cards[card.id].states[activeState],
                ...patch,
              },
            },
          },
        },
      }));
    };

    const applyPresetToAll = () => {
      onUpdateDoc((prev) => {
        const updatedCards: StoreDocument['cards'] = {};
        for (const [cid, c] of Object.entries(prev.cards)) {
          updatedCards[cid] = {
            ...applySmartCardPreset(c, card.preset),
            buttonRadius: card.buttonRadius,
            cardRadius: card.cardRadius,
            conditionalRules: structuredClone(card.conditionalRules),
            states: structuredClone(card.states),
          };
        }
        return { ...prev, cards: updatedCards };
      });
    };

    return (
      <div className="space-y-4">
        {/* 1. Interaction State Switcher */}
        <div className="pb-3 border-b border-white/[0.07]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-medium text-zinc-400">
              Interaction State
            </span>
            <span className="text-[10px] font-mono text-zinc-500">
              Live Preview
            </span>
          </div>
          <div
            role="tablist"
            aria-label="Component interaction state"
            className="grid grid-cols-3 bg-[#0E1014] border border-white/[0.08] rounded-md p-0.5 text-xs"
          >
            {(['normal', 'hover', 'active'] as const).map((st) => (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={activeState === st}
                onClick={() => onActiveStateChange(st)}
                className={`py-1 rounded font-medium capitalize transition-colors ${
                  activeState === st
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Smart Card Preset (4 Presets: Minimal, Market, Quick Buy, Editorial) */}
        <div className="pb-3 border-b border-white/[0.07]">
          {renderSectionTitle('Smart Card Preset')}
          <div className="grid grid-cols-2 gap-1 bg-[#0E1014] border border-white/[0.08] rounded-md p-1">
            {(
              [
                { id: 'minimal', label: 'Minimal' },
                { id: 'marketplace', label: 'Market' },
                { id: 'quick-order', label: 'Quick Buy' },
                { id: 'editorial', label: 'Editorial 3:4' },
              ] as { id: SmartCardPreset; label: string }[]
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    cards: {
                      ...prev.cards,
                      [card.id]: applySmartCardPreset(prev.cards[card.id], p.id),
                    },
                  }))
                }
                className={`py-1.5 px-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  card.preset === p.id
                    ? 'bg-zinc-800 text-white border border-white/10'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5">
            <button
              type="button"
              onClick={applyPresetToAll}
              className="flex-1 py-1.5 rounded border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-[11px] font-medium text-zinc-300 transition-colors flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3 h-3 text-blue-400" />
              <span>Sync All</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateDoc((prev) => {
                  const pinned = prev.grid.dynamicRules.pinnedCardIds;
                  const exists = pinned.includes(card.id);
                  const nextPinned = exists
                    ? pinned.filter((id) => id !== card.id)
                    : [card.id, ...pinned];
                  return {
                    ...prev,
                    grid: {
                      ...prev.grid,
                      dynamicRules: {
                        ...prev.grid.dynamicRules,
                        pinnedCardIds: nextPinned,
                      },
                    },
                  };
                })
              }
              className={`px-2.5 py-1.5 rounded border text-[11px] font-medium transition-colors whitespace-nowrap ${
                doc.grid.dynamicRules.pinnedCardIds.includes(card.id)
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.07]'
              }`}
            >
              {doc.grid.dynamicRules.pinnedCardIds.includes(card.id)
                ? tr(locale, 'pinned')
                : tr(locale, 'pinToTop')}
            </button>
          </div>
        </div>

        {/* 3. Data Binding & Conditional Rules */}
        <div className="pb-3 border-b border-white/[0.07] space-y-2.5">
          {renderSectionTitle('Data Binding', 'Catalog SKU')}

          <div className="space-y-1.5">
            <label className="text-[11px] text-zinc-400 flex items-center justify-between">
              <span>Bound Product</span>
              <span className="font-mono text-[10px] text-violet-300 flex items-center gap-1">
                <Database className="w-3 h-3" />
                {sku.sku}
              </span>
            </label>
            <select
              value={card.skuId}
              onChange={(e) => {
                const nextSku = getSkuById(e.target.value, catalog);
                onUpdateDoc((prev) => ({
                  ...prev,
                  cards: {
                    ...prev.cards,
                    [card.id]: { ...prev.cards[card.id], skuId: nextSku.id },
                  },
                  nodes: {
                    ...prev.nodes,
                    [card.id]: { ...prev.nodes[card.id], name: nextSku.title },
                  },
                }));
              }}
              aria-label="Bound catalog SKU"
              className="w-full bg-[#0E1014] border border-white/[0.1] rounded-md px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
            >
              {catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} (${item.price.toFixed(2)}{item.stock === 0 ? ' · Sold Out' : ''})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">Title Source</span>
              <button
                type="button"
                onClick={() =>
                  patchCard({
                    bindings: {
                      ...card.bindings,
                      titleField:
                        card.bindings.titleField === 'product.title'
                          ? 'product.sku'
                          : 'product.title',
                    },
                  })
                }
                className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/30 text-violet-300 font-mono text-[10px] hover:bg-violet-500/25"
              >
                {`{${card.bindings.titleField}}`}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-300 whitespace-nowrap shrink-0">Badge Source</span>
              <select
                value={card.bindings.badgeField}
                onChange={(e) =>
                  patchCard({
                    bindings: {
                      ...card.bindings,
                      badgeField: e.target.value as CardBindings['badgeField'],
                    },
                  })
                }
                aria-label="Badge binding source"
                className="max-w-[138px] bg-violet-500/15 border border-violet-500/30 rounded px-1.5 py-0.5 text-[10px] font-mono text-violet-200 truncate"
              >
                <option value="product.badge">{'{product.badge}'}</option>
                <option value="product.discountPercent">{'{product.discountPercent}'}</option>
                <option value="product.stock">{'{product.stock}'}</option>
                <option value="product.category">{'{product.category}'}</option>
              </select>
            </div>
          </div>

          {/* Conditional Visibility Rules */}
          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
            <div className="text-[11px] font-medium text-zinc-400">
              Conditional Visibility
            </div>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-zinc-300">Hide badge if no discount</span>
              <input
                type="checkbox"
                checked={card.conditionalRules.hideBadgeWhenNoDiscount}
                onChange={(e) =>
                  patchCard({
                    conditionalRules: {
                      ...card.conditionalRules,
                      hideBadgeWhenNoDiscount: e.target.checked,
                    },
                  })
                }
                className="accent-blue-500 w-3.5 h-3.5"
              />
            </label>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-zinc-300">Disable buy when stock = 0</span>
              <input
                type="checkbox"
                checked={card.conditionalRules.disableWhenOutOfStock}
                onChange={(e) =>
                  patchCard({
                    conditionalRules: {
                      ...card.conditionalRules,
                      disableWhenOutOfStock: e.target.checked,
                    },
                  })
                }
                className="accent-blue-500 w-3.5 h-3.5"
              />
            </label>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-zinc-300">Show low stock alert</span>
              <input
                type="checkbox"
                checked={card.conditionalRules.showLowStockIndicator}
                onChange={(e) =>
                  patchCard({
                    conditionalRules: {
                      ...card.conditionalRules,
                      showLowStockIndicator: e.target.checked,
                    },
                  })
                }
                className="accent-blue-500 w-3.5 h-3.5"
              />
            </label>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-zinc-300">Show sizes count</span>
              <input
                type="checkbox"
                checked={card.conditionalRules.showSizesCount}
                onChange={(e) =>
                  patchCard({
                    conditionalRules: {
                      ...card.conditionalRules,
                      showSizesCount: e.target.checked,
                    },
                  })
                }
                className="accent-blue-500 w-3.5 h-3.5"
              />
            </label>
          </div>
        </div>

        {/* 4. Card Content & Display */}
        <div className="pb-3 border-b border-white/[0.07] space-y-2.5">
          {renderSectionTitle('Card Display')}

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Image Fit</span>
            <select
              value={card.imageFit}
              onChange={(e) =>
                patchCard({ imageFit: e.target.value as CardConfig['imageFit'] })
              }
              aria-label="Image fit"
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            >
              <option value="contain">Contain</option>
              <option value="cover">Cover</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Text Align</span>
            <div className="flex items-center bg-[#0E1014] border border-white/[0.08] rounded p-0.5">
              {(
                [
                  { id: 'left', icon: AlignLeft },
                  { id: 'center', icon: AlignCenter },
                  { id: 'right', icon: AlignRight },
                ] as const
              ).map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-label={`Align ${id}`}
                  onClick={() => patchCard({ textAlign: id })}
                  className={`p-1 rounded ${
                    card.textAlign === id
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Show original price</span>
            <input
              type="checkbox"
              checked={card.showOriginalPrice}
              onChange={(e) => patchCard({ showOriginalPrice: e.target.checked })}
              className="accent-blue-500 w-3.5 h-3.5"
            />
          </label>

          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Show sale badge</span>
            <input
              type="checkbox"
              checked={card.showSaleBadge}
              onChange={(e) => patchCard({ showSaleBadge: e.target.checked })}
              className="accent-blue-500 w-3.5 h-3.5"
            />
          </label>
        </div>

        {/* 5. Button & State Styling */}
        <div className="pb-3 border-b border-white/[0.07] space-y-2.5">
          {renderSectionTitle(
            `Button & Card (${activeState.charAt(0).toUpperCase() + activeState.slice(1)})`,
          )}

          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Use Global Design Tokens</span>
            <input
              type="checkbox"
              checked={card.useGlobalTokens}
              onChange={(e) => patchCard({ useGlobalTokens: e.target.checked })}
              className="accent-blue-500 w-3.5 h-3.5"
            />
          </label>

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Label</span>
            <input
              type="text"
              value={card.buttonLabel}
              onChange={(e) => patchCard({ buttonLabel: e.target.value })}
              aria-label="Button label"
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Button Fill</span>
            <div className="flex items-center gap-1.5 w-32 bg-[#0E1014] border border-white/[0.1] rounded px-1.5 py-1">
              <input
                type="color"
                value={
                  card.useGlobalTokens && activeState === 'normal'
                    ? doc.themeTokens.primaryAction
                    : stateStyle.buttonBg
                }
                onChange={(e) => patchStateStyle({ buttonBg: e.target.value })}
                aria-label="Button background color picker"
                className="w-5 h-4 rounded border-0 bg-transparent cursor-pointer p-0"
              />
              <span className="font-mono text-[11px] text-zinc-200 uppercase">
                {card.useGlobalTokens && activeState === 'normal'
                  ? doc.themeTokens.primaryAction
                  : stateStyle.buttonBg}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Radius</span>
            <div className="flex items-center w-32 bg-[#0E1014] border border-white/[0.1] rounded overflow-hidden">
              <input
                type="number"
                min={0}
                max={card.buttonRadius.unit === 'rem' ? 4 : 48}
                step={card.buttonRadius.unit === 'rem' ? 0.125 : 1}
                value={card.buttonRadius.value}
                onChange={(e) =>
                  patchCard({
                    useGlobalTokens: false,
                    buttonRadius: {
                      ...card.buttonRadius,
                      value: Number(e.target.value) || 0,
                    },
                  })
                }
                aria-label="Button radius value"
                className="w-full bg-transparent px-2 py-1 text-xs font-mono tabular-nums text-zinc-100 focus:outline-none"
              />
              <select
                value={card.buttonRadius.unit}
                onChange={(e) =>
                  patchCard({
                    useGlobalTokens: false,
                    buttonRadius: convertUnitValue(
                      card.buttonRadius,
                      e.target.value as CssUnit,
                    ),
                  })
                }
                aria-label="Button radius unit"
                className="bg-[#181C24] border-l border-white/[0.08] px-1.5 py-1 text-[11px] font-mono text-zinc-300 focus:outline-none"
              >
                <option value="px">px</option>
                <option value="%">%</option>
                <option value="rem">rem</option>
              </select>
            </div>
          </div>

          {activeState !== 'normal' && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-zinc-400">Image Zoom</span>
                <div className="flex items-center gap-2 w-32">
                  <input
                    type="range"
                    min={0.95}
                    max={1.15}
                    step={0.01}
                    value={stateStyle.imageScale}
                    onChange={(e) =>
                      patchStateStyle({ imageScale: Number(e.target.value) })
                    }
                    aria-label="Hover image scale"
                    className="flex-1 accent-blue-500"
                  />
                  <span className="font-mono text-[11px] tabular-nums text-zinc-300 w-9 text-right">
                    {stateStyle.imageScale.toFixed(2)}x
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-zinc-400">Card Lift</span>
                <select
                  value={stateStyle.cardLiftY}
                  onChange={(e) =>
                    patchStateStyle({ cardLiftY: Number(e.target.value) })
                  }
                  aria-label="Card vertical lift"
                  className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono text-zinc-100"
                >
                  <option value={0}>0px</option>
                  <option value={-2}>-2px</option>
                  <option value={-4}>-4px</option>
                  <option value={-6}>-6px</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-zinc-400">Elevation</span>
                <select
                  value={stateStyle.shadowLevel}
                  onChange={(e) =>
                    patchStateStyle({
                      shadowLevel: e.target.value as typeof stateStyle.shadowLevel,
                    })
                  }
                  aria-label="Card shadow level"
                  className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
                >
                  <option value="none">None</option>
                  <option value="sm">Subtle</option>
                  <option value="md">Medium</option>
                  <option value="lg">Elevated</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* 6. Pro Mode Advanced CSS & Typography */}
        {isPro && (
          <div className="space-y-2.5">
            {renderSectionTitle('Pro Box Model & Type', 'PRO')}

            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-zinc-400">Padding</span>
              <div className="flex items-center gap-2 w-32">
                <input
                  type="range"
                  min={6}
                  max={24}
                  step={2}
                  value={card.cardPadding}
                  onChange={(e) =>
                    patchCard({ cardPadding: Number(e.target.value) })
                  }
                  aria-label="Card inner padding"
                  className="flex-1 accent-emerald-500"
                />
                <span className="font-mono text-[11px] tabular-nums text-zinc-300 w-9 text-right">
                  {card.cardPadding}px
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-zinc-400">Card Radius</span>
              <div className="flex items-center w-32 bg-[#0E1014] border border-white/[0.1] rounded overflow-hidden">
                <input
                  type="number"
                  min={0}
                  max={32}
                  value={card.cardRadius.value}
                  onChange={(e) =>
                    patchCard({
                      useGlobalTokens: false,
                      cardRadius: {
                        ...card.cardRadius,
                        value: Number(e.target.value) || 0,
                      },
                    })
                  }
                  aria-label="Card border radius"
                  className="w-full bg-transparent px-2 py-1 text-xs font-mono tabular-nums text-zinc-100 focus:outline-none"
                />
                <select
                  value={card.cardRadius.unit}
                  onChange={(e) =>
                    patchCard({
                      useGlobalTokens: false,
                      cardRadius: convertUnitValue(
                        card.cardRadius,
                        e.target.value as CssUnit,
                      ),
                    })
                  }
                  aria-label="Card radius unit"
                  className="bg-[#181C24] border-l border-white/[0.08] px-1.5 py-1 text-[11px] font-mono text-zinc-300 focus:outline-none"
                >
                  <option value="px">px</option>
                  <option value="%">%</option>
                  <option value="rem">rem</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-zinc-400">Price Font</span>
              <select
                value={card.priceTypography}
                onChange={(e) =>
                  patchCard({
                    priceTypography: e.target.value as CardConfig['priceTypography'],
                  })
                }
                aria-label="Price typography style"
                className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
              >
                <option value="bold">Sans Bold</option>
                <option value="medium">Sans Medium</option>
                <option value="mono">Mono Tabular</option>
              </select>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderGridInspector = () => {
    const resolved = resolveGridForBreakpoint(doc.grid, breakpoint);
    return (
      <div className="space-y-4">
        <div className="pb-3 border-b border-white/[0.07] space-y-3">
          {renderSectionTitle('Layout & Auto-Grid', <BreakpointBadge />)}

          {breakpoint !== 'desktop' && resolved.hasOverride && (
            <div className="flex items-center justify-between text-[11px] bg-blue-500/10 border border-blue-500/25 rounded px-2 py-1 text-blue-200">
              <span>Breakpoint override active</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateDoc((prev) => {
                    const nextBp = { ...prev.grid.breakpoints };
                    delete nextBp[breakpoint];
                    return { ...prev, grid: { ...prev.grid, breakpoints: nextBp } };
                  })
                }
                className="text-[10px] underline flex items-center gap-0.5 hover:text-white"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                Reset
              </button>
            </div>
          )}

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Columns</span>
            <select
              value={String(resolved.columns)}
              onChange={(e) => {
                const v = e.target.value;
                const val = v === 'auto-fit' ? 'auto-fit' : Number(v);
                onUpdateDoc((prev) => {
                  if (breakpoint === 'desktop') {
                    return { ...prev, grid: { ...prev.grid, columns: val } };
                  }
                  return {
                    ...prev,
                    grid: {
                      ...prev.grid,
                      breakpoints: {
                        ...prev.grid.breakpoints,
                        [breakpoint]: {
                          ...prev.grid.breakpoints[breakpoint],
                          columns: val,
                        },
                      },
                    },
                  };
                });
              }}
              aria-label="Grid columns"
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono text-zinc-100"
            >
              <option value="1">1 column</option>
              <option value="2">2 columns</option>
              <option value="3">3 columns</option>
              <option value="4">4 columns</option>
              <option value="5">5 columns</option>
              <option value="auto-fit">Auto-fit</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Gap (Row / Col)</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    grid: { ...prev.grid, gapLinked: !prev.grid.gapLinked },
                  }))
                }
                title={doc.grid.gapLinked ? 'Unlink row and column gap' : 'Link row and column gap'}
                aria-label="Toggle linked gap"
                className={`p-1 rounded transition-colors ${
                  doc.grid.gapLinked
                    ? 'text-blue-400 bg-blue-500/15'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {doc.grid.gapLinked ? (
                  <Link2 className="w-3.5 h-3.5" />
                ) : (
                  <Link2Off className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1">
                <span className="text-[10px] text-zinc-500 mr-1.5">R</span>
                <input
                  type="number"
                  min={0}
                  max={64}
                  value={resolved.rowGap}
                  onChange={(e) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      grid: updateGridGap(
                        prev.grid,
                        'row',
                        Number(e.target.value) || 0,
                        breakpoint,
                      ),
                    }))
                  }
                  aria-label="Row gap pixels"
                  className="w-full bg-transparent text-xs font-mono tabular-nums text-zinc-100 focus:outline-none"
                />
                <span className="text-[10px] font-mono text-zinc-500">px</span>
              </div>
              <div className="flex items-center bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1">
                <span className="text-[10px] text-zinc-500 mr-1.5">C</span>
                <input
                  type="number"
                  min={0}
                  max={64}
                  value={resolved.colGap}
                  onChange={(e) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      grid: updateGridGap(
                        prev.grid,
                        'col',
                        Number(e.target.value) || 0,
                        breakpoint,
                      ),
                    }))
                  }
                  aria-label="Column gap pixels"
                  className="w-full bg-transparent text-xs font-mono tabular-nums text-zinc-100 focus:outline-none"
                />
                <span className="text-[10px] font-mono text-zinc-500">px</span>
              </div>
            </div>
          </div>
        </div>

        <div className="pb-3 border-b border-white/[0.07] space-y-2.5">
          {renderSectionTitle(isPro ? 'Container Padding (Pro)' : 'Section Spacing')}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Horizontal</span>
            <input
              type="number"
              min={8}
              max={64}
              step={4}
              value={resolved.paddingX}
              onChange={(e) => {
                const px = Number(e.target.value) || 0;
                onUpdateDoc((prev) => {
                  if (breakpoint === 'desktop') {
                    return { ...prev, grid: { ...prev.grid, paddingX: px } };
                  }
                  return {
                    ...prev,
                    grid: {
                      ...prev.grid,
                      breakpoints: {
                        ...prev.grid.breakpoints,
                        [breakpoint]: {
                          ...prev.grid.breakpoints[breakpoint],
                          paddingX: px,
                        },
                      },
                    },
                  };
                });
              }}
              aria-label="Grid horizontal padding"
              className="w-24 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono tabular-nums text-zinc-100"
            />
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Vertical</span>
            <input
              type="number"
              min={8}
              max={64}
              step={4}
              value={resolved.paddingY}
              onChange={(e) => {
                const py = Number(e.target.value) || 0;
                onUpdateDoc((prev) => {
                  if (breakpoint === 'desktop') {
                    return { ...prev, grid: { ...prev.grid, paddingY: py } };
                  }
                  return {
                    ...prev,
                    grid: {
                      ...prev.grid,
                      breakpoints: {
                        ...prev.grid.breakpoints,
                        [breakpoint]: {
                          ...prev.grid.breakpoints[breakpoint],
                          paddingY: py,
                        },
                      },
                    },
                  };
                });
              }}
              aria-label="Grid vertical padding"
              className="w-24 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono tabular-nums text-zinc-100"
            />
          </div>
        </div>

        {/* Dynamic Collection Mode & Auto Merchandising Rules */}
        <div className="pb-3 border-b border-white/[0.07] space-y-2.5">
          {renderSectionTitle(tr(locale, 'dynamicMerchandising'), doc.grid.sourceMode.toUpperCase())}

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'sourceMode')}</span>
            <div className="grid grid-cols-2 bg-[#0E1014] border border-white/[0.08] rounded p-0.5 w-36 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    grid: { ...prev.grid, sourceMode: 'manual' },
                  }))
                }
                className={`py-1 rounded font-medium ${
                  doc.grid.sourceMode === 'manual'
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tr(locale, 'manualMode')}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    grid: { ...prev.grid, sourceMode: 'dynamic' },
                  }))
                }
                className={`py-1 rounded font-medium ${
                  doc.grid.sourceMode === 'dynamic'
                    ? 'bg-blue-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tr(locale, 'dynamicMode')}
              </button>
            </div>
          </div>

          {doc.grid.sourceMode === 'dynamic' && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-zinc-400">{tr(locale, 'categoryFilter')}</span>
                <select
                  value={doc.grid.dynamicRules.categoryFilter}
                  onChange={(e) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      grid: {
                        ...prev.grid,
                        dynamicRules: {
                          ...prev.grid.dynamicRules,
                          categoryFilter: e.target.value as 'all' | 'Sneakers' | 'Hoodies',
                        },
                      },
                    }))
                  }
                  aria-label="Dynamic category filter"
                  className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
                >
                  <option value="all">All Categories</option>
                  <option value="Sneakers">Sneakers</option>
                  <option value="Hoodies">Hoodies</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-zinc-400">{tr(locale, 'sortBy')}</span>
                <select
                  value={doc.grid.dynamicRules.sortBy}
                  onChange={(e) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      grid: {
                        ...prev.grid,
                        dynamicRules: {
                          ...prev.grid.dynamicRules,
                          sortBy: e.target.value as typeof prev.grid.dynamicRules.sortBy,
                        },
                      },
                    }))
                  }
                  aria-label="Dynamic sort rule"
                  className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
                >
                  <option value="conversion">ATC% High → Low</option>
                  <option value="revenue">Revenue High → Low</option>
                  <option value="price-asc">Price Low → High</option>
                  <option value="price-desc">Price High → Low</option>
                  <option value="stock-asc">Low Stock First</option>
                  <option value="manual">Manual Order</option>
                </select>
              </div>

              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-zinc-400">{tr(locale, 'maxCards')}</span>
                <input
                  type="number"
                  min={2}
                  max={16}
                  value={doc.grid.dynamicRules.limit}
                  onChange={(e) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      grid: {
                        ...prev.grid,
                        dynamicRules: {
                          ...prev.grid.dynamicRules,
                          limit: Math.max(1, Number(e.target.value) || 8),
                        },
                      },
                    }))
                  }
                  aria-label="Dynamic grid max cards"
                  className="w-24 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono tabular-nums text-zinc-100"
                />
              </div>

              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span className="text-zinc-300">{tr(locale, 'hideOutOfStock')}</span>
                <input
                  type="checkbox"
                  checked={doc.grid.dynamicRules.hideOutOfStock}
                  onChange={(e) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      grid: {
                        ...prev.grid,
                        dynamicRules: {
                          ...prev.grid.dynamicRules,
                          hideOutOfStock: e.target.checked,
                        },
                      },
                    }))
                  }
                  className="accent-blue-500 w-3.5 h-3.5"
                />
              </label>

              {doc.grid.dynamicRules.pinnedCardIds.length > 0 && (
                <div className="flex items-center justify-between text-[11px] bg-amber-500/10 border border-amber-500/25 rounded px-2 py-1 text-amber-200">
                  <span>{doc.grid.dynamicRules.pinnedCardIds.length} pinned card(s)</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        grid: {
                          ...prev.grid,
                          dynamicRules: { ...prev.grid.dynamicRules, pinnedCardIds: [] },
                        },
                      }))
                    }
                    className="underline hover:text-white"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2">
          {renderSectionTitle(tr(locale, 'gridRulesTitle'))}
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">{tr(locale, 'autoFomoRule')}</span>
            <input
              type="checkbox"
              checked={doc.grid.conditionalRules.autoQuickOrderLowStock}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  grid: {
                    ...prev.grid,
                    conditionalRules: {
                      ...prev.grid.conditionalRules,
                      autoQuickOrderLowStock: e.target.checked,
                    },
                  },
                }))
              }
              className="accent-blue-500 w-3.5 h-3.5"
            />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">{tr(locale, 'autoBestSellerRule')}</span>
            <input
              type="checkbox"
              checked={doc.grid.conditionalRules.autoBestSellerBadge}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  grid: {
                    ...prev.grid,
                    conditionalRules: {
                      ...prev.grid.conditionalRules,
                      autoBestSellerBadge: e.target.checked,
                    },
                  },
                }))
              }
              className="accent-blue-500 w-3.5 h-3.5"
            />
          </label>
        </div>
      </div>
    );
  };

  const renderHeroInspector = () => {
    const resolvedHero = resolveHeroForBreakpoint(doc.hero, breakpoint);
    return (
      <div className="space-y-3">
        {renderSectionTitle('Hero Banner', <BreakpointBadge />)}
        <div className="space-y-1">
          <label className="text-[11px] text-zinc-400">Headline</label>
          <input
            type="text"
            value={doc.hero.headline}
            onChange={(e) =>
              onUpdateDoc((prev) => ({
                ...prev,
                hero: { ...prev.hero, headline: e.target.value },
              }))
            }
            className="w-full bg-[#0E1014] border border-white/[0.1] rounded px-2.5 py-1.5 text-xs text-zinc-100"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] text-zinc-400">Subtitle</label>
          <textarea
            rows={3}
            value={doc.hero.subtitle}
            onChange={(e) =>
              onUpdateDoc((prev) => ({
                ...prev,
                hero: { ...prev.hero, subtitle: e.target.value },
              }))
            }
            className="w-full bg-[#0E1014] border border-white/[0.1] rounded px-2.5 py-1.5 text-xs text-zinc-100 resize-none"
          />
        </div>

        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">Alignment</span>
          <div className="flex items-center bg-[#0E1014] border border-white/[0.08] rounded p-0.5">
            {(
              [
                { id: 'left', icon: AlignLeft },
                { id: 'center', icon: AlignCenter },
                { id: 'right', icon: AlignRight },
              ] as const
            ).map(({ id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, alignment: id },
                  }))
                }
                className={`p-1 rounded ${
                  doc.hero.alignment === id
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">Title Size</span>
          <div className="flex items-center gap-2 w-32">
            <input
              type="range"
              min={18}
              max={36}
              value={resolvedHero.headlineSize}
              onChange={(e) => {
                const sz = Number(e.target.value);
                onUpdateDoc((prev) => {
                  if (breakpoint === 'desktop') {
                    return { ...prev, hero: { ...prev.hero, headlineSize: sz } };
                  }
                  return {
                    ...prev,
                    hero: {
                      ...prev.hero,
                      breakpoints: {
                        ...prev.hero.breakpoints,
                        [breakpoint]: {
                          ...prev.hero.breakpoints[breakpoint],
                          headlineSize: sz,
                        },
                      },
                    },
                  };
                });
              }}
              className="flex-1 accent-blue-500"
            />
            <span className="font-mono text-[11px] tabular-nums text-zinc-300 w-9 text-right">
              {resolvedHero.headlineSize}px
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">Padding Y</span>
          <div className="flex items-center gap-2 w-32">
            <input
              type="range"
              min={16}
              max={64}
              step={2}
              value={resolvedHero.paddingY}
              onChange={(e) => {
                const py = Number(e.target.value);
                onUpdateDoc((prev) => {
                  if (breakpoint === 'desktop') {
                    return { ...prev, hero: { ...prev.hero, paddingY: py } };
                  }
                  return {
                    ...prev,
                    hero: {
                      ...prev.hero,
                      breakpoints: {
                        ...prev.hero.breakpoints,
                        [breakpoint]: {
                          ...prev.hero.breakpoints[breakpoint],
                          paddingY: py,
                        },
                      },
                    },
                  };
                });
              }}
              className="flex-1 accent-blue-500"
            />
            <span className="font-mono text-[11px] tabular-nums text-zinc-300 w-9 text-right">
              {resolvedHero.paddingY}px
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">CTA Label</span>
          <input
            type="text"
            value={doc.hero.ctaLabel}
            onChange={(e) =>
              onUpdateDoc((prev) => ({
                ...prev,
                hero: { ...prev.hero, ctaLabel: e.target.value },
              }))
            }
            className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
          />
        </div>

        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">CTA Color</span>
          <div className="flex items-center gap-1.5 w-32 bg-[#0E1014] border border-white/[0.1] rounded px-1.5 py-1">
            <input
              type="color"
              value={doc.hero.ctaBg}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  hero: { ...prev.hero, ctaBg: e.target.value },
                }))
              }
              className="w-5 h-4 bg-transparent border-0 cursor-pointer p-0"
            />
            <span className="font-mono text-[11px] text-zinc-200 uppercase">
              {doc.hero.ctaBg}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">Capsule BG</span>
          <div className="flex items-center gap-1.5 w-32 bg-[#0E1014] border border-white/[0.1] rounded px-1.5 py-1">
            <input
              type="color"
              value={doc.hero.accentCardBg}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  hero: { ...prev.hero, accentCardBg: e.target.value },
                }))
              }
              className="w-5 h-4 bg-transparent border-0 cursor-pointer p-0"
            />
            <span className="font-mono text-[11px] text-zinc-200 uppercase">
              {doc.hero.accentCardBg}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const renderGenericComponentInspector = () => {
    if (!selectedNode) return null;

    if (selectedNode.kind === 'promo-ticker') {
      return (
        <div className="space-y-3">
          {renderSectionTitle('Promo Ticker', 'Global')}
          <div className="space-y-1">
            <label className="text-[11px] text-zinc-400">Announcement Text</label>
            <textarea
              rows={2}
              value={doc.promoTicker.text}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  promoTicker: { ...prev.promoTicker, text: e.target.value },
                }))
              }
              className="w-full bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1.5 text-xs text-zinc-100 resize-none"
            />
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Background</span>
            <div className="flex items-center gap-1.5 w-32 bg-[#0E1014] border border-white/[0.1] rounded px-1.5 py-1">
              <input
                type="color"
                value={doc.promoTicker.bgColor}
                onChange={(e) =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    promoTicker: { ...prev.promoTicker, bgColor: e.target.value },
                  }))
                }
                className="w-5 h-4 bg-transparent border-0 cursor-pointer p-0"
              />
              <span className="font-mono text-[11px] text-zinc-200 uppercase">
                {doc.promoTicker.bgColor}
              </span>
            </div>
          </div>
        </div>
      );
    }

    if (selectedNode.kind === 'header') {
      return (
        <div className="space-y-3">
          {renderSectionTitle('Global Header', 'Global')}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Brand Title</span>
            <input
              type="text"
              value={doc.header.brandName}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  header: { ...prev.header, brandName: e.target.value },
                }))
              }
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Sticky Header</span>
            <input
              type="checkbox"
              checked={doc.header.sticky}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  header: { ...prev.header, sticky: e.target.checked },
                }))
              }
              className="accent-blue-500"
            />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Show Search Icon</span>
            <input
              type="checkbox"
              checked={doc.header.showSearch}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  header: { ...prev.header, showSearch: e.target.checked },
                }))
              }
              className="accent-blue-500"
            />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Show Wishlist Icon</span>
            <input
              type="checkbox"
              checked={doc.header.showWishlist}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  header: { ...prev.header, showWishlist: e.target.checked },
                }))
              }
              className="accent-blue-500"
            />
          </label>

          <div className="pt-2 border-t border-white/[0.06] space-y-2">
            <div className="text-[11px] font-medium text-zinc-400">Nav Links</div>
            <div className="space-y-1">
              {doc.header.navLinks.map((link, idx) => (
                <div key={`${link}-${idx}`} className="flex items-center gap-1">
                  <input
                    type="text"
                    value={link}
                    onChange={(e) =>
                      onUpdateDoc((prev) => {
                        const updated = [...prev.header.navLinks];
                        updated[idx] = e.target.value;
                        return { ...prev, header: { ...prev.header, navLinks: updated } };
                      })
                    }
                    className="flex-1 bg-[#0E1014] border border-white/[0.08] rounded px-2 py-1 text-xs text-zinc-100"
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${link}`}
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        header: {
                          ...prev.header,
                          navLinks: prev.header.navLinks.filter((_, i) => i !== idx),
                        },
                      }))
                    }
                    className="p-1 text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newNavLink.trim()) return;
                onUpdateDoc((prev) => ({
                  ...prev,
                  header: {
                    ...prev.header,
                    navLinks: [...prev.header.navLinks, newNavLink.trim()],
                  },
                }));
                setNewNavLink('');
              }}
              className="flex gap-1"
            >
              <input
                type="text"
                value={newNavLink}
                onChange={(e) => setNewNavLink(e.target.value)}
                placeholder="Add link..."
                className="flex-1 bg-[#0E1014] border border-white/[0.08] rounded px-2 py-1 text-xs text-zinc-100"
              />
              <button
                type="submit"
                aria-label="Add navigation link"
                className="px-2 py-1 rounded bg-blue-600 text-white text-xs"
              >
                <Plus className="w-3 h-3" />
              </button>
            </form>
          </div>
        </div>
      );
    }

    if (selectedNode.kind === 'cart-drawer') {
      return (
        <div className="space-y-3">
          {renderSectionTitle('Cart Drawer', 'Global')}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Drawer Title</span>
            <input
              type="text"
              value={doc.cartDrawer.title}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  cartDrawer: { ...prev.cartDrawer, title: e.target.value },
                }))
              }
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Free Ship ($)</span>
            <input
              type="number"
              min={0}
              step={10}
              value={doc.cartDrawer.freeShippingThreshold}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  cartDrawer: {
                    ...prev.cartDrawer,
                    freeShippingThreshold: Number(e.target.value) || 0,
                  },
                }))
              }
              className="w-24 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono tabular-nums text-zinc-100"
            />
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Checkout CTA</span>
            <input
              type="text"
              value={doc.cartDrawer.checkoutLabel}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  cartDrawer: { ...prev.cartDrawer, checkoutLabel: e.target.value },
                }))
              }
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">CTA Color</span>
            <div className="flex items-center gap-1.5 w-32 bg-[#0E1014] border border-white/[0.1] rounded px-1.5 py-1">
              <input
                type="color"
                value={doc.cartDrawer.accentColor}
                onChange={(e) =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    cartDrawer: { ...prev.cartDrawer, accentColor: e.target.value },
                  }))
                }
                className="w-5 h-4 bg-transparent border-0 cursor-pointer p-0"
              />
              <span className="font-mono text-[11px] text-zinc-200 uppercase">
                {doc.cartDrawer.accentColor}
              </span>
            </div>
          </div>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Cross-Sell Upsells</span>
            <input
              type="checkbox"
              checked={doc.cartDrawer.showCrossSell}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  cartDrawer: { ...prev.cartDrawer, showCrossSell: e.target.checked },
                }))
              }
              className="accent-blue-500"
            />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Promo Code Field</span>
            <input
              type="checkbox"
              checked={doc.cartDrawer.enablePromoCode}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  cartDrawer: { ...prev.cartDrawer, enablePromoCode: e.target.checked },
                }))
              }
              className="accent-blue-500"
            />
          </label>
        </div>
      );
    }

    if (selectedNode.kind === 'filters') {
      return (
        <div className="space-y-3">
          {renderSectionTitle('Catalog Filters')}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Tab Style</span>
            <select
              value={doc.filters.styleVariant}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  filters: {
                    ...prev.filters,
                    styleVariant: e.target.value as 'segmented' | 'underline',
                  },
                }))
              }
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            >
              <option value="segmented">Segmented</option>
              <option value="underline">Underline</option>
            </select>
          </div>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Show Search Input</span>
            <input
              type="checkbox"
              checked={doc.filters.showSearchInput}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  filters: { ...prev.filters, showSearchInput: e.target.checked },
                }))
              }
              className="accent-blue-500"
            />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Show Sort Dropdown</span>
            <input
              type="checkbox"
              checked={doc.filters.showSortSelect}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  filters: { ...prev.filters, showSortSelect: e.target.checked },
                }))
              }
              className="accent-blue-500"
            />
          </label>
        </div>
      );
    }

    if (selectedNode.kind === 'trust-badges') {
      return (
        <div className="space-y-3">
          {renderSectionTitle('Trust Badges')}
          {doc.trustBadges.items.map((tb, idx) => (
            <div key={tb.id} className="p-2 rounded bg-[#0E1014] border border-white/[0.08] space-y-1.5">
              <input
                type="text"
                value={tb.title}
                onChange={(e) =>
                  onUpdateDoc((prev) => {
                    const items = [...prev.trustBadges.items];
                    items[idx] = { ...items[idx], title: e.target.value };
                    return { ...prev, trustBadges: { items } };
                  })
                }
                className="w-full bg-transparent text-xs font-medium text-white focus:outline-none"
              />
              <input
                type="text"
                value={tb.subtitle}
                onChange={(e) =>
                  onUpdateDoc((prev) => {
                    const items = [...prev.trustBadges.items];
                    items[idx] = { ...items[idx], subtitle: e.target.value };
                    return { ...prev, trustBadges: { items } };
                  })
                }
                className="w-full bg-transparent text-[11px] text-zinc-400 focus:outline-none"
              />
            </div>
          ))}
        </div>
      );
    }

    if (selectedNode.kind === 'featured-collection') {
      return (
        <div className="space-y-3">
          {renderSectionTitle('Featured Collection')}
          <div className="space-y-1">
            <label className="text-[11px] text-zinc-400">Title</label>
            <input
              type="text"
              value={doc.featuredCollection.title}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  featuredCollection: {
                    ...prev.featuredCollection,
                    title: e.target.value,
                  },
                }))
              }
              className="w-full bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] text-zinc-400">Pinned SKUs</div>
            {catalog.slice(0, 6).map((sku) => {
              const isPinned = doc.featuredCollection.pinnedSkuIds.includes(sku.id);
              return (
                <label key={sku.id} className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="text-zinc-300 truncate">{sku.title}</span>
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) =>
                      onUpdateDoc((prev) => {
                        const curr = prev.featuredCollection.pinnedSkuIds;
                        const next = e.target.checked
                          ? [...curr, sku.id].slice(0, 3)
                          : curr.filter((id) => id !== sku.id);
                        return {
                          ...prev,
                          featuredCollection: {
                            ...prev.featuredCollection,
                            pinnedSkuIds: next,
                          },
                        };
                      })
                    }
                    className="accent-blue-500"
                  />
                </label>
              );
            })}
          </div>
        </div>
      );
    }

    if (selectedNode.kind === 'footer') {
      return (
        <div className="space-y-3">
          {renderSectionTitle('Global Footer', 'Global')}
          <div className="space-y-1">
            <label className="text-[11px] text-zinc-400">Copyright</label>
            <input
              type="text"
              value={doc.footer.copyright}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  footer: { ...prev.footer, copyright: e.target.value },
                }))
              }
              className="w-full bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">Newsletter Form</span>
            <input
              type="checkbox"
              checked={doc.footer.showNewsletter}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  footer: { ...prev.footer, showNewsletter: e.target.checked },
                }))
              }
              className="accent-blue-500"
            />
          </label>
        </div>
      );
    }

    if (selectedNode.kind === 'pdp-template') {
      return (
        <div className="space-y-3">
          {renderSectionTitle(tr(locale, 'pdpTemplate'), '/pdp')}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Layout</span>
            <select
              value={doc.pdp.layoutVariant}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  pdp: {
                    ...prev.pdp,
                    layoutVariant: e.target.value as 'split' | 'gallery-left',
                  },
                }))
              }
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            >
              <option value="gallery-left">Gallery Left</option>
              <option value="split">50 / 50 Split</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">CTA Label</span>
            <input
              type="text"
              value={doc.pdp.ctaLabel}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  pdp: { ...prev.pdp, ctaLabel: e.target.value },
                }))
              }
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          {(
            [
              ['showVariants', 'Colorway Swatches'],
              ['showSizeGuide', 'Size Guide Table'],
              ['showStockStatus', 'Live Stock Indicator'],
              ['showCrossSell', 'Related Drops Strip'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-zinc-300">{label}</span>
              <input
                type="checkbox"
                checked={doc.pdp[key]}
                onChange={(e) =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    pdp: { ...prev.pdp, [key]: e.target.checked },
                  }))
                }
                className="accent-blue-500 w-3.5 h-3.5"
              />
            </label>
          ))}
        </div>
      );
    }

    if (selectedNode.kind === 'checkout-template') {
      return (
        <div className="space-y-3">
          {renderSectionTitle(tr(locale, 'checkoutTemplate'), '/pay')}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Heading</span>
            <input
              type="text"
              value={doc.checkout.title}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  checkout: { ...prev.checkout, title: e.target.value },
                }))
              }
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">Submit CTA</span>
            <input
              type="text"
              value={doc.checkout.ctaLabel}
              onChange={(e) =>
                onUpdateDoc((prev) => ({
                  ...prev,
                  checkout: { ...prev.checkout, ctaLabel: e.target.value },
                }))
              }
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            />
          </div>
          {(
            [
              ['showExpressPay', 'Apple / Shop Pay'],
              ['showPromoField', 'Promo Code Field'],
              ['requirePhone', 'Require Phone Number'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-zinc-300">{label}</span>
              <input
                type="checkbox"
                checked={doc.checkout[key]}
                onChange={(e) =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    checkout: { ...prev.checkout, [key]: e.target.checked },
                  }))
                }
                className="accent-blue-500 w-3.5 h-3.5"
              />
            </label>
          ))}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {renderSectionTitle('Product Catalog Section')}
        <p className="text-xs text-zinc-400 leading-relaxed">
          Contains Filters and Item Grid. Select <strong className="text-zinc-200">Item Grid</strong> to adjust breakpoint columns and spacing, or click any <strong className="text-zinc-200">Product Card</strong> for Smart Presets and data bindings.
        </p>
        <button
          type="button"
          onClick={() => onSelect('page-grid')}
          className="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
        >
          Inspect Item Grid
        </button>
      </div>
    );
  };

  return (
    <aside
      aria-label="Inspector panel"
      className="w-[288px] bg-[#161920] border-l border-white/[0.08] flex flex-col shrink-0 overflow-hidden"
    >
      <div className="px-3 py-2 border-b border-white/[0.07] flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
          <h2 className="text-xs font-semibold text-zinc-200 tracking-wide">
            {tr(locale, 'inspector')}
          </h2>
        </div>
        <span className="text-[10px] font-mono uppercase text-zinc-500">
          {complexity}
        </span>
      </div>

      <nav
        aria-label="Selection breadcrumbs"
        className="px-3 py-2 bg-[#11141A] border-b border-white/[0.07] flex items-center flex-wrap gap-1 text-[11px]"
      >
        {breadcrumbs.map((crumb, index) => {
          const isLast = index === breadcrumbs.length - 1;
          return (
            <React.Fragment key={crumb.id}>
              {index > 0 && (
                <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" />
              )}
              <button
                type="button"
                onClick={() => onSelect(crumb.id)}
                className={`truncate max-w-[110px] transition-colors ${
                  isLast
                    ? 'text-blue-400 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {crumb.name}
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      <div className="flex-1 overflow-y-auto p-3">
        {selectedNode?.kind === 'card' && doc.cards[selectedId]
          ? renderCardInspector(doc.cards[selectedId])
          : selectedNode?.kind === 'grid'
            ? renderGridInspector()
            : selectedNode?.kind === 'hero'
              ? renderHeroInspector()
              : renderGenericComponentInspector()}
      </div>
    </aside>
  );
};
