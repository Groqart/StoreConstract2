import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpCircle,
  ChevronRight,
  Code2,
  Database,
  GitFork,
  Laptop,
  Link2,
  Link2Off,
  Plus,
  Puzzle,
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
  StorePlugin,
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
import {
  getEffectiveNodePluginProps,
  hasPluginUpdate,
  updateNodePluginProps,
} from '../engine/pluginEngine';
import { DynamicSchemaRenderer } from './DynamicSchemaRenderer';
import { tr } from '../i18n/translations';

interface InspectorPanelProps {
  doc: StoreDocument;
  catalog: ProductSku[];
  selectedId: string;
  breakpoint: Breakpoint;
  complexity: EditorComplexity;
  locale: Locale;
  activeState: InteractionState;
  pluginRegistry: Record<string, StorePlugin>;
  marketplaceMap: Record<string, StorePlugin>;
  onActiveStateChange: (state: InteractionState) => void;
  onSelect: (id: string) => void;
  onUpdateDoc: (updater: (prev: StoreDocument) => StoreDocument) => void;
  onOpenPluginIde: (pluginId: string, targetNodeId?: string) => void;
  onForkNodePlugin: (pluginId: string, targetNodeId: string) => void;
  onUpgradeNodePlugin: (nodeId: string, latestPlugin: StorePlugin) => void;
  widthClass?: string;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  doc,
  catalog,
  selectedId,
  breakpoint,
  complexity,
  locale,
  activeState,
  pluginRegistry,
  marketplaceMap,
  onActiveStateChange,
  onSelect,
  onUpdateDoc,
  onOpenPluginIde,
  onForkNodePlugin,
  onUpgradeNodePlugin,
  widthClass = 'w-[288px]',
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

  const renderPluginHeader = (plugin: StorePlugin, nodeId: string) => {
    const updateAvailable = hasPluginUpdate(plugin, marketplaceMap);
    return (
      <div className="p-2.5 rounded-lg bg-[#0E1014] border border-white/[0.08] space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Puzzle className="w-3.5 h-3.5 text-violet-400 shrink-0" />
              <span className="text-xs font-semibold text-white truncate">{plugin.name}</span>
            </div>
            <div className="text-[10px] font-mono text-zinc-400 mt-0.5 truncate">
              v{plugin.version} · {plugin.author}
              {plugin.basePluginId ? ` · fork:${plugin.basePluginId}` : ''}
            </div>
          </div>
        </div>

        {updateAvailable && (
          <div className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] text-amber-200">
            <span className="flex items-center gap-1 font-medium">
              <ArrowUpCircle className="w-3 h-3 text-amber-400" />
              {tr(locale, 'updateAvailableBadge')} v{updateAvailable.version}
            </span>
            <button
              type="button"
              data-testid="inspector-upgrade-plugin-btn"
              onClick={() => onUpgradeNodePlugin(nodeId, updateAvailable)}
              className="px-1.5 py-0.5 rounded bg-amber-500 text-zinc-950 font-semibold hover:bg-amber-400"
            >
              {tr(locale, 'applyUpdateBtn')}
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="inspector-open-ide-btn"
            onClick={() => onOpenPluginIde(plugin.id, nodeId)}
            className="px-2 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-zinc-200 flex items-center justify-center gap-1"
          >
            <Code2 className="w-3 h-3 text-blue-400" />
            <span className="truncate">{tr(locale, 'viewSourceCode')}</span>
          </button>
          <button
            type="button"
            data-testid="inspector-fork-plugin-btn"
            onClick={() => onForkNodePlugin(plugin.id, nodeId)}
            className="px-2 py-1 rounded bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/35 text-[11px] font-medium text-violet-200 flex items-center justify-center gap-1"
          >
            <GitFork className="w-3 h-3" />
            <span className="truncate">{tr(locale, 'forkPluginBtn')}</span>
          </button>
        </div>
      </div>
    );
  };

  const renderCardInspector = (card: CardConfig) => {
    const sku = getSkuById(card.skuId, catalog);
    const stateStyle = card.states[activeState];
    const cardPluginId = card.pluginId || selectedNode?.pluginId || 'sys-product-card';
    const cardPlugin = pluginRegistry[cardPluginId];
    const isCustomCardPlugin = Boolean(cardPlugin && cardPluginId !== 'sys-product-card');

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

    if (isCustomCardPlugin && cardPlugin) {
      const effectiveProps = getEffectiveNodePluginProps(doc, card.id, cardPlugin);
      return (
        <div className="space-y-4">
          {renderPluginHeader(cardPlugin, card.id)}
          <div className="space-y-2">
            {renderSectionTitle(
              locale === 'ru' ? 'Параметры плагина' : 'Plugin Properties',
              `${cardPlugin.propsSchema.length} props`,
            )}
            <DynamicSchemaRenderer
              schema={cardPlugin.propsSchema}
              values={effectiveProps}
              catalog={catalog}
              locale={locale}
              onChange={(key, val) =>
                onUpdateDoc((prev) => updateNodePluginProps(prev, card.id, { [key]: val }))
              }
            />
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateDoc((prev) => ({
                ...prev,
                nodes: {
                  ...prev.nodes,
                  [card.id]: { ...prev.nodes[card.id], pluginId: 'sys-product-card' },
                },
                cards: {
                  ...prev.cards,
                  [card.id]: { ...prev.cards[card.id], pluginId: 'sys-product-card' },
                },
              }))
            }
            className="w-full py-1.5 rounded border border-white/10 text-[11px] text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
          >
            {locale === 'ru' ? 'Вернуть стандартную карточку' : 'Reset to Standard Card'}
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {cardPlugin && renderPluginHeader(cardPlugin, card.id)}

        {/* 1. Interaction State Switcher */}
        <div className="pb-3 border-b border-white/[0.07]">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-medium text-zinc-400">
              {tr(locale, 'interactionState')}
            </span>
            <span className="text-[10px] font-mono text-zinc-500">
              {tr(locale, 'livePreviewLabel')}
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
                className={`py-1 rounded font-medium transition-colors ${
                  activeState === st
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tr(locale, st === 'normal' ? 'stateNormal' : st === 'hover' ? 'stateHover' : 'stateActive')}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Smart Card Preset (4 Presets: Minimal, Market, Quick Buy, Editorial) */}
        <div className="pb-3 border-b border-white/[0.07]">
          {renderSectionTitle(tr(locale, 'smartCardPreset'))}
          <div className="grid grid-cols-2 gap-1 bg-[#0E1014] border border-white/[0.08] rounded-md p-1">
            {(
              [
                { id: 'minimal', label: tr(locale, 'presetMinimal') },
                { id: 'marketplace', label: tr(locale, 'presetMarket') },
                { id: 'quick-order', label: tr(locale, 'presetQuickBuy') },
                { id: 'editorial', label: tr(locale, 'presetEditorial') },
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
                className={`py-1.5 px-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap truncate ${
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
              <span>{tr(locale, 'syncAll')}</span>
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
          {renderSectionTitle(tr(locale, 'dataBinding'), tr(locale, 'catalogSku'))}

          <div className="space-y-1.5">
            <label className="text-[11px] text-zinc-400 flex items-center justify-between">
              <span>{tr(locale, 'boundProduct')}</span>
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

          {(card.titleOverride || card.categoryOverride || card.priceOverride !== undefined) && (
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-blue-500/10 border border-blue-500/25 text-[11px]">
              <span className="text-blue-200 truncate">
                {locale === 'ru' ? 'Есть ручные inline-правки' : 'Inline text overrides active'}
              </span>
              <button
                type="button"
                data-testid="card-reset-inline-overrides"
                onClick={() =>
                  patchCard({
                    titleOverride: undefined,
                    categoryOverride: undefined,
                    priceOverride: undefined,
                  })
                }
                className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-white shrink-0"
              >
                {locale === 'ru' ? 'Сбросить' : 'Reset'}
              </button>
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">{tr(locale, 'titleSource')}</span>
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
              <span className="text-zinc-300 whitespace-nowrap shrink-0">{tr(locale, 'badgeSource')}</span>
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
              {tr(locale, 'conditionalVisibility')}
            </div>
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-zinc-300">{tr(locale, 'hideBadgeNoDiscount')}</span>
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
              <span className="text-zinc-300">{tr(locale, 'disableOutOfStock')}</span>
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
              <span className="text-zinc-300">{tr(locale, 'showLowStockAlert')}</span>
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
              <span className="text-zinc-300">{tr(locale, 'showSizesCount')}</span>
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
          {renderSectionTitle(tr(locale, 'cardDisplay'))}

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">{tr(locale, 'imageFit')}</span>
            <select
              value={card.imageFit}
              onChange={(e) =>
                patchCard({ imageFit: e.target.value as CardConfig['imageFit'] })
              }
              aria-label="Image fit"
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100"
            >
              <option value="contain">{tr(locale, 'fitContain')}</option>
              <option value="cover">{tr(locale, 'fitCover')}</option>
            </select>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">{tr(locale, 'textAlign')}</span>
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
            <span className="text-zinc-300">{tr(locale, 'showOriginalPrice')}</span>
            <input
              type="checkbox"
              checked={card.showOriginalPrice}
              onChange={(e) => patchCard({ showOriginalPrice: e.target.checked })}
              className="accent-blue-500 w-3.5 h-3.5"
            />
          </label>

          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">{tr(locale, 'showSaleBadge')}</span>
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
            `${tr(locale, 'buttonAndCard')} (${tr(locale, activeState === 'normal' ? 'stateNormal' : activeState === 'hover' ? 'stateHover' : 'stateActive')})`,
          )}

          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">{tr(locale, 'useGlobalTokens')}</span>
            <input
              type="checkbox"
              checked={card.useGlobalTokens}
              onChange={(e) => patchCard({ useGlobalTokens: e.target.checked })}
              className="accent-blue-500 w-3.5 h-3.5"
            />
          </label>

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'labelField')}</span>
            <input
              type="text"
              value={card.buttonLabel}
              onChange={(e) => patchCard({ buttonLabel: e.target.value })}
              aria-label="Button label"
              className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'buttonFill')}</span>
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
            <span className="text-zinc-400">{tr(locale, 'radiusField')}</span>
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
                <span className="text-zinc-400">{tr(locale, 'imageZoom')}</span>
                <div className="flex items-center gap-1.5 w-32 min-w-0 shrink-0">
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
                    className="flex-1 min-w-0 w-full accent-blue-500"
                  />
                  <span className="font-mono text-[11px] tabular-nums text-zinc-300 w-9 text-right shrink-0">
                    {stateStyle.imageScale.toFixed(2)}x
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs gap-2">
                <span className="text-zinc-400">{tr(locale, 'cardLift')}</span>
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
                <span className="text-zinc-400">{tr(locale, 'elevation')}</span>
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
                  <option value="none">{tr(locale, 'elevNone')}</option>
                  <option value="sm">{tr(locale, 'elevSubtle')}</option>
                  <option value="md">{tr(locale, 'elevMedium')}</option>
                  <option value="lg">{tr(locale, 'elevHigh')}</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* 6. Pro Mode Advanced CSS & Typography */}
        {isPro && (
          <div className="space-y-2.5">
            {renderSectionTitle(tr(locale, 'proBoxModelType'), 'PRO')}

            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-zinc-400">{tr(locale, 'paddingField')}</span>
              <div className="flex items-center gap-1.5 w-32 min-w-0 shrink-0">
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
                  className="flex-1 min-w-0 w-full accent-emerald-500"
                />
                <span className="font-mono text-[11px] tabular-nums text-zinc-300 w-9 text-right shrink-0">
                  {card.cardPadding}px
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs gap-2">
              <span className="text-zinc-400">{tr(locale, 'cardRadius')}</span>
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
              <span className="text-zinc-400">{tr(locale, 'priceFont')}</span>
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
                <option value="bold">{tr(locale, 'fontBold')}</option>
                <option value="medium">{tr(locale, 'fontMedium')}</option>
                <option value="mono">{tr(locale, 'fontMono')}</option>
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
          {renderSectionTitle(tr(locale, 'layoutAutoGrid'), <BreakpointBadge />)}

          {breakpoint !== 'desktop' && resolved.hasOverride && (
            <div className="flex items-center justify-between text-[11px] bg-blue-500/10 border border-blue-500/25 rounded px-2 py-1 text-blue-200">
              <span>{tr(locale, 'breakpointOverrideActive')}</span>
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
                {tr(locale, 'resetBtn')}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'columnsField')}</span>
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
              <option value="1">1 {tr(locale, 'colSingle')}</option>
              <option value="2">2 {tr(locale, 'colPlural')}</option>
              <option value="3">3 {tr(locale, 'colPlural')}</option>
              <option value="4">4 {tr(locale, 'colPlural')}</option>
              <option value="5">5 {tr(locale, 'colPlural')}</option>
              <option value="auto-fit">{tr(locale, 'colAutoFit')}</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">{tr(locale, 'gapRowCol')}</span>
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
          {renderSectionTitle(isPro ? tr(locale, 'containerPaddingPro') : tr(locale, 'sectionSpacing'))}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'horizontalField')}</span>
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
            <span className="text-zinc-400">{tr(locale, 'verticalField')}</span>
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
                  <option value="all">{tr(locale, 'allCategories')}</option>
                  <option value="Sneakers">{tr(locale, 'catSneakers')}</option>
                  <option value="Hoodies">{tr(locale, 'catHoodies')}</option>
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
                  <option value="conversion">{tr(locale, 'sortAtc')}</option>
                  <option value="revenue">{tr(locale, 'sortRevenue')}</option>
                  <option value="price-asc">{tr(locale, 'sortPriceAsc')}</option>
                  <option value="price-desc">{tr(locale, 'sortPriceDesc')}</option>
                  <option value="stock-asc">{tr(locale, 'sortStockAsc')}</option>
                  <option value="manual">{tr(locale, 'sortManual')}</option>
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
                  <span>{doc.grid.dynamicRules.pinnedCardIds.length} {tr(locale, 'pinnedCountSuffix')}</span>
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
                    {tr(locale, 'clearBtn')}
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
        {renderSectionTitle(tr(locale, 'heroBannerTitle'), <BreakpointBadge />)}
        <div className="space-y-1">
          <label className="text-[11px] text-zinc-400">{tr(locale, 'headlineField')}</label>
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
          <label className="text-[11px] text-zinc-400">{tr(locale, 'subtitleField')}</label>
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
          <span className="text-zinc-400">{tr(locale, 'alignmentField')}</span>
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
          <span className="text-zinc-400">{tr(locale, 'titleSizeField')}</span>
          <div className="flex items-center gap-1.5 w-32 min-w-0 shrink-0">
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
              className="flex-1 min-w-0 w-full accent-blue-500"
            />
            <span className="font-mono text-[11px] tabular-nums text-zinc-300 w-9 text-right shrink-0">
              {resolvedHero.headlineSize}px
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">{tr(locale, 'paddingYField')}</span>
          <div className="flex items-center gap-1.5 w-32 min-w-0 shrink-0">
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
              className="flex-1 min-w-0 w-full accent-blue-500"
            />
            <span className="font-mono text-[11px] tabular-nums text-zinc-300 w-9 text-right shrink-0">
              {resolvedHero.paddingY}px
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">{tr(locale, 'ctaLabelField')}</span>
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
          <span className="text-zinc-400">{tr(locale, 'ctaColorField')}</span>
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
          <span className="text-zinc-400">{tr(locale, 'capsuleBgField')}</span>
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

        <div className="space-y-1 pt-1 border-t border-white/[0.06]">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>{locale === 'ru' ? 'URL фото в Hero' : 'Hero Image URL'}</span>
            {doc.hero.heroImageUrl && (
              <button
                type="button"
                onClick={() =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    hero: { ...prev.hero, heroImageUrl: undefined },
                  }))
                }
                className="text-[10px] text-rose-300 hover:text-rose-200"
              >
                {locale === 'ru' ? 'Очистить' : 'Clear'}
              </button>
            )}
          </div>
          <input
            type="text"
            data-testid="inspector-hero-image-input"
            value={doc.hero.heroImageUrl ?? ''}
            placeholder="/assets/stock/lookbook-editorial.jpg"
            onChange={(e) =>
              onUpdateDoc((prev) => ({
                ...prev,
                hero: { ...prev.hero, heroImageUrl: e.target.value || undefined },
              }))
            }
            className="w-full bg-[#0E1014] border border-white/[0.1] rounded px-2.5 py-1 text-[11px] font-mono text-zinc-100 placeholder:text-zinc-600"
          />
        </div>
      </div>
    );
  };

  const renderGenericComponentInspector = () => {
    if (!selectedNode) return null;

    if (selectedNode.kind === 'promo-ticker') {
      const tickerPlugin = pluginRegistry[selectedNode.pluginId || 'sys-promo-ticker'];
      if (tickerPlugin) {
        const effectiveProps = getEffectiveNodePluginProps(doc, selectedNode.id, tickerPlugin);
        return (
          <div className="space-y-3">
            {renderSectionTitle(tr(locale, 'promoTickerTitle'), tr(locale, 'globalBadge'))}
            {renderPluginHeader(tickerPlugin, selectedNode.id)}
            <DynamicSchemaRenderer
              schema={tickerPlugin.propsSchema}
              values={effectiveProps}
              catalog={catalog}
              locale={locale}
              onChange={(key, val) =>
                onUpdateDoc((prev) => updateNodePluginProps(prev, selectedNode.id, { [key]: val }))
              }
            />
          </div>
        );
      }
      return (
        <div className="space-y-3">
          {renderSectionTitle(tr(locale, 'promoTickerTitle'), tr(locale, 'globalBadge'))}
          <div className="space-y-1">
            <label className="text-[11px] text-zinc-400">{tr(locale, 'announcementText')}</label>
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
            <span className="text-zinc-400">{tr(locale, 'backgroundField')}</span>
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
          {renderSectionTitle(tr(locale, 'globalHeaderTitle'), tr(locale, 'globalBadge'))}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'brandTitleField')}</span>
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
            <span className="text-zinc-300">{tr(locale, 'stickyHeader')}</span>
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
            <span className="text-zinc-300">{tr(locale, 'showSearchIcon')}</span>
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
            <span className="text-zinc-300">{tr(locale, 'showWishlistIcon')}</span>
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
            <div className="text-[11px] font-medium text-zinc-400">{tr(locale, 'navLinksTitle')}</div>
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
                placeholder={tr(locale, 'addLinkPlaceholder')}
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
          {renderSectionTitle(tr(locale, 'cartDrawerTitle'), tr(locale, 'globalBadge'))}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'drawerTitleField')}</span>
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
            <span className="text-zinc-400">{tr(locale, 'freeShipField')}</span>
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
            <span className="text-zinc-400">{tr(locale, 'checkoutCtaField')}</span>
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
            <span className="text-zinc-400">{tr(locale, 'ctaColorField')}</span>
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
            <span className="text-zinc-300">{tr(locale, 'crossSellUpsells')}</span>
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
            <span className="text-zinc-300">{tr(locale, 'promoCodeField')}</span>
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
          {renderSectionTitle(tr(locale, 'catalogFiltersTitle'))}
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'tabStyleField')}</span>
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
              <option value="segmented">{tr(locale, 'styleSegmented')}</option>
              <option value="underline">{tr(locale, 'styleUnderline')}</option>
            </select>
          </div>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-300">{tr(locale, 'showSearchInput')}</span>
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
            <span className="text-zinc-300">{tr(locale, 'showSortDropdown')}</span>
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
      const trustPlugin = pluginRegistry[selectedNode.pluginId || 'sys-trust-badges'];
      if (trustPlugin) {
        const effectiveProps = getEffectiveNodePluginProps(doc, selectedNode.id, trustPlugin);
        return (
          <div className="space-y-3">
            {renderSectionTitle(tr(locale, 'trustBadgesTitle'), `v${trustPlugin.version}`)}
            {renderPluginHeader(trustPlugin, selectedNode.id)}
            <DynamicSchemaRenderer
              schema={trustPlugin.propsSchema}
              values={effectiveProps}
              catalog={catalog}
              locale={locale}
              onChange={(key, val) =>
                onUpdateDoc((prev) => updateNodePluginProps(prev, selectedNode.id, { [key]: val }))
              }
            />
          </div>
        );
      }
      return (
        <div className="space-y-3">
          {renderSectionTitle(tr(locale, 'trustBadgesTitle'))}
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

    if (selectedNode.kind === 'custom-plugin') {
      const customPlugin = selectedNode.pluginId ? pluginRegistry[selectedNode.pluginId] : undefined;
      if (!customPlugin) {
        return (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
            Plugin "{selectedNode.pluginId}" not found in workspace registry.
          </div>
        );
      }
      const effectiveProps = getEffectiveNodePluginProps(doc, selectedNode.id, customPlugin);
      return (
        <div className="space-y-3">
          {renderSectionTitle(customPlugin.name, `v${customPlugin.version}`)}
          {renderPluginHeader(customPlugin, selectedNode.id)}
          <DynamicSchemaRenderer
            schema={customPlugin.propsSchema}
            values={effectiveProps}
            catalog={catalog}
            locale={locale}
            onChange={(key, val) =>
              onUpdateDoc((prev) => updateNodePluginProps(prev, selectedNode.id, { [key]: val }))
            }
          />
        </div>
      );
    }

    if (selectedNode.kind === 'featured-collection') {
      return (
        <div className="space-y-3">
          {renderSectionTitle(tr(locale, 'featuredCollectionTitle'))}
          <div className="space-y-1">
            <label className="text-[11px] text-zinc-400">{tr(locale, 'titleField')}</label>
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
            <div className="text-[11px] text-zinc-400">{tr(locale, 'pinnedSkusField')}</div>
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
          {renderSectionTitle(tr(locale, 'globalFooterTitle'), tr(locale, 'globalBadge'))}
          <div className="space-y-1">
            <label className="text-[11px] text-zinc-400">{tr(locale, 'copyrightField')}</label>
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
            <span className="text-zinc-300">{tr(locale, 'newsletterForm')}</span>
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
            <span className="text-zinc-400">{tr(locale, 'layoutField')}</span>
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
              <option value="gallery-left">{tr(locale, 'galleryLeft')}</option>
              <option value="split">{tr(locale, 'split5050')}</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-zinc-400">{tr(locale, 'ctaLabelField')}</span>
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
              ['showVariants', tr(locale, 'colorwaySwatches')],
              ['showSizeGuide', tr(locale, 'sizeGuideTable')],
              ['showStockStatus', tr(locale, 'liveStockIndicator')],
              ['showCrossSell', tr(locale, 'relatedDropsStrip')],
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
            <span className="text-zinc-400">{tr(locale, 'headingField')}</span>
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
            <span className="text-zinc-400">{tr(locale, 'submitCtaField')}</span>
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
              ['showExpressPay', tr(locale, 'expressPayField')],
              ['showPromoField', tr(locale, 'promoCodeField')],
              ['requirePhone', tr(locale, 'requirePhoneField')],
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
        {renderSectionTitle(tr(locale, 'productCatalogSection'))}
        <p className="text-xs text-zinc-400 leading-relaxed">
          {tr(locale, 'catalogSectionHelp')}
        </p>
        <button
          type="button"
          onClick={() => onSelect('page-grid')}
          className="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
        >
          {tr(locale, 'inspectItemGrid')}
        </button>
      </div>
    );
  };

  return (
    <aside
      aria-label="Inspector panel"
      className={`${widthClass} bg-[#161920] border-l border-white/[0.08] flex flex-col shrink-0 overflow-hidden`}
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
