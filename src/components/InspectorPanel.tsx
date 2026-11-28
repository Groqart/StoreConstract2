import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronRight,
  Database,
  Link2,
  Link2Off,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  CardConfig,
  CssUnit,
  EditorComplexity,
  InteractionState,
  SmartCardPreset,
  StoreDocument,
} from '../engine/types';
import {
  applySmartCardPreset,
  convertUnitValue,
  getBreadcrumbPath,
  getSkuById,
  updateGridGap,
} from '../engine/storeEngine';
import { PRODUCT_CATALOG } from '../engine/initialData';

interface InspectorPanelProps {
  doc: StoreDocument;
  selectedId: string;
  complexity: EditorComplexity;
  activeState: InteractionState;
  onActiveStateChange: (state: InteractionState) => void;
  onSelect: (id: string) => void;
  onUpdateDoc: (updater: (prev: StoreDocument) => StoreDocument) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  doc,
  selectedId,
  complexity,
  activeState,
  onActiveStateChange,
  onSelect,
  onUpdateDoc,
}) => {
  const selectedNode = doc.nodes[selectedId];
  const breadcrumbs = getBreadcrumbPath(doc, selectedId);

  const isPro = complexity === 'pro';

  const renderSectionTitle = (title: string, badge?: string) => (
    <div className="flex items-center justify-between pb-2">
      <span className="text-[11px] font-semibold text-zinc-200 tracking-wide">
        {title}
      </span>
      {badge && (
        <span className="text-[10px] font-mono text-violet-300 bg-violet-500/15 px-1.5 py-0.5 rounded">
          {badge}
        </span>
      )}
    </div>
  );

  const renderCardInspector = (card: CardConfig) => {
    const sku = getSkuById(card.skuId, PRODUCT_CATALOG);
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

        {/* 2. Smart Card Preset (Lite & Pro) */}
        <div className="pb-3 border-b border-white/[0.07]">
          {renderSectionTitle('Smart Card Preset')}
          <div className="grid grid-cols-3 gap-1 bg-[#0E1014] border border-white/[0.08] rounded-md p-0.5">
            {(
              [
                { id: 'minimal', label: 'Minimal' },
                { id: 'marketplace', label: 'Market' },
                { id: 'quick-order', label: 'Quick Buy' },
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
          <button
            type="button"
            onClick={applyPresetToAll}
            className="mt-2 w-full py-1.5 rounded border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-[11px] font-medium text-zinc-300 transition-colors flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3 h-3 text-blue-400" />
            <span>Sync Style to All Cards</span>
          </button>
        </div>

        {/* 3. Data Binding & SKU Source */}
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
                const nextSku = getSkuById(e.target.value, PRODUCT_CATALOG);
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
              {PRODUCT_CATALOG.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} (${item.price.toFixed(2)})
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

            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">Price</span>
              <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/30 text-violet-300 font-mono text-[10px]">
                {'{product.price}'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">Compare Price</span>
              <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/30 text-violet-300 font-mono text-[10px]">
                {'{product.compareAtPrice}'}
              </span>
            </div>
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
                value={stateStyle.buttonBg}
                onChange={(e) => patchStateStyle({ buttonBg: e.target.value })}
                aria-label="Button background color picker"
                className="w-5 h-4 rounded border-0 bg-transparent cursor-pointer p-0"
              />
              <span className="font-mono text-[11px] text-zinc-200 uppercase">
                {stateStyle.buttonBg}
              </span>
            </div>
          </div>

          {/* Radius with Units (px, %, rem) */}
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

          {/* Hover / Active Specific Controls */}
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

  const renderGridInspector = () => (
    <div className="space-y-4">
      <div className="pb-3 border-b border-white/[0.07] space-y-3">
        {renderSectionTitle('Layout & Auto-Grid')}

        {/* Single clean Columns control */}
        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">Columns</span>
          <select
            value={String(doc.grid.columns)}
            onChange={(e) => {
              const v = e.target.value;
              onUpdateDoc((prev) => ({
                ...prev,
                grid: {
                  ...prev.grid,
                  columns: v === 'auto-fit' ? 'auto-fit' : Number(v),
                },
              }));
            }}
            aria-label="Grid columns"
            className="w-32 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono text-zinc-100"
          >
            <option value="2">2 columns</option>
            <option value="3">3 columns</option>
            <option value="4">4 columns</option>
            <option value="5">5 columns</option>
            <option value="auto-fit">Auto-fit</option>
          </select>
        </div>

        {/* Linked Row Gap & Column Gap with chain link */}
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
                value={doc.grid.rowGap}
                onChange={(e) =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    grid: updateGridGap(prev.grid, 'row', Number(e.target.value) || 0),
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
                value={doc.grid.colGap}
                onChange={(e) =>
                  onUpdateDoc((prev) => ({
                    ...prev,
                    grid: updateGridGap(prev.grid, 'col', Number(e.target.value) || 0),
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

      {/* Container Padding */}
      <div className="space-y-2.5">
        {renderSectionTitle(isPro ? 'Container Padding (Pro)' : 'Section Spacing')}
        <div className="flex items-center justify-between text-xs gap-2">
          <span className="text-zinc-400">Horizontal</span>
          <input
            type="number"
            min={8}
            max={64}
            step={4}
            value={doc.grid.paddingX}
            onChange={(e) =>
              onUpdateDoc((prev) => ({
                ...prev,
                grid: { ...prev.grid, paddingX: Number(e.target.value) || 0 },
              }))
            }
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
            value={doc.grid.paddingY}
            onChange={(e) =>
              onUpdateDoc((prev) => ({
                ...prev,
                grid: { ...prev.grid, paddingY: Number(e.target.value) || 0 },
              }))
            }
            aria-label="Grid vertical padding"
            className="w-24 bg-[#0E1014] border border-white/[0.1] rounded px-2 py-1 text-xs font-mono tabular-nums text-zinc-100"
          />
        </div>
      </div>
    </div>
  );

  const renderHeroInspector = () => (
    <div className="space-y-3">
      {renderSectionTitle('Hero Banner')}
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
    </div>
  );

  const renderGenericComponentInspector = () => {
    if (!selectedNode) return null;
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
        </div>
      );
    }

    if (selectedNode.kind === 'filters') {
      return (
        <div className="space-y-3">
          {renderSectionTitle('Catalog Filters')}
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

    return (
      <div className="space-y-3">
        {renderSectionTitle('Product Catalog Section')}
        <p className="text-xs text-zinc-400 leading-relaxed">
          Contains Filters and Item Grid. Select <strong className="text-zinc-200">Item Grid</strong> to adjust columns and spacing, or click any <strong className="text-zinc-200">Product Card</strong> for Smart Presets and data bindings.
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
      {/* Inspector Header */}
      <div className="px-3 py-2 border-b border-white/[0.07] flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
          <h2 className="text-xs font-semibold text-zinc-200 tracking-wide">
            Inspector
          </h2>
        </div>
        <span className="text-[10px] font-mono uppercase text-zinc-500">
          {complexity}
        </span>
      </div>

      {/* Interactive Selection Breadcrumbs */}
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

      {/* Scrollable Inspector Body */}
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
