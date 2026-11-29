import React from 'react';
import {
  ArrowRight,
  GitBranch,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  AutomationActionType,
  AutomationOperator,
  AutomationTrigger,
  Locale,
  StoreAutomationRule,
} from '../engine/types';
import { tr } from '../i18n/translations';

interface EventLogicPanelProps {
  rules: StoreAutomationRule[];
  triggeredRuleIds: string[];
  locale: Locale;
  onAddRule: (preset?: Omit<StoreAutomationRule, 'id'>) => void;
  onUpdateRule: (ruleId: string, patch: Partial<StoreAutomationRule>) => void;
  onDeleteRule: (ruleId: string) => void;
}

export const EventLogicPanel: React.FC<EventLogicPanelProps> = ({
  rules,
  triggeredRuleIds,
  locale,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
}) => {
  const triggerOptions: { value: AutomationTrigger; labelEn: string; labelRu: string }[] = [
    { value: 'onCartTotalChanged', labelEn: 'Cart Total ($)', labelRu: 'Сумма корзины ($)' },
    { value: 'onProductStockLow', labelEn: 'Product Stock', labelRu: 'Остаток товара' },
    { value: 'onPromoApplied', labelEn: 'Promo Code Applied', labelRu: 'Промокод применён' },
    { value: 'onPageLoad', labelEn: 'On Page Load', labelRu: 'При загрузке страницы' },
  ];

  const operatorOptions: { value: AutomationOperator; label: string }[] = [
    { value: 'gt', label: '>' },
    { value: 'lt', label: '<' },
    { value: 'eq', label: '=' },
    { value: 'contains', label: 'contains' },
  ];

  const actionOptions: { value: AutomationActionType; labelEn: string; labelRu: string }[] = [
    { value: 'showPromoTicker', labelEn: 'Show Promo Ticker', labelRu: 'Показать промо-строку' },
    { value: 'switchCardPreset', labelEn: 'Switch Card Preset', labelRu: 'Переключить пресет карт' },
    { value: 'applyFreeShipping', labelEn: 'Apply Free Shipping ($0)', labelRu: 'Бесплатная доставка ($0)' },
    { value: 'highlightSection', labelEn: 'Highlight Section', labelRu: 'Подсветить секцию' },
  ];

  const renderPayloadControl = (rule: StoreAutomationRule) => {
    if (rule.action === 'switchCardPreset') {
      return (
        <select
          value={rule.actionPayload || 'quick-order'}
          aria-label={`Action payload for ${rule.name}`}
          onChange={(e) => onUpdateRule(rule.id, { actionPayload: e.target.value })}
          className="flex-1 min-w-[140px] bg-[#0B0D11] border border-white/10 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
        >
          <option value="quick-order">Quick-Buy (Inline Sizes)</option>
          <option value="marketplace">Marketplace</option>
          <option value="editorial">Editorial 3:4</option>
          <option value="minimal">Minimal</option>
        </select>
      );
    }

    if (rule.action === 'highlightSection') {
      return (
        <select
          value={rule.actionPayload || 'page-catalog'}
          aria-label={`Target section for ${rule.name}`}
          onChange={(e) => onUpdateRule(rule.id, { actionPayload: e.target.value })}
          className="flex-1 min-w-[140px] bg-[#0B0D11] border border-white/10 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
        >
          <option value="page-hero">Hero Banner</option>
          <option value="page-featured-collection">Featured Collection</option>
          <option value="page-catalog">Product Catalog</option>
          <option value="page-trust-badges">Trust Badges</option>
        </select>
      );
    }

    if (rule.action === 'applyFreeShipping') {
      return (
        <span className="text-[11px] font-mono text-emerald-300 px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/25">
          {locale === 'ru' ? 'Порог = $0' : 'Threshold = $0'}
        </span>
      );
    }

    return (
      <input
        type="text"
        value={rule.actionPayload}
        aria-label={`Banner text for ${rule.name}`}
        onChange={(e) => onUpdateRule(rule.id, { actionPayload: e.target.value })}
        placeholder={
          locale === 'ru'
            ? 'Текст промо-строки (напр. Подарок за заказ!)'
            : 'Promo ticker text (e.g. Free gift unlocked!)'
        }
        className="flex-1 min-w-[180px] bg-[#0B0D11] border border-white/10 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
      />
    );
  };

  return (
    <div data-testid="event-logic-panel" className="h-full flex flex-col bg-[#0E1014]">
      {/* Toolbar */}
      <div className="px-3 py-1.5 border-b border-white/[0.07] bg-[#14171D] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <GitBranch className="w-3.5 h-3.5 text-violet-400" />
          <span className="text-xs font-semibold text-zinc-200">
            {tr(locale, 'eventLogicTitle')}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-zinc-500">
            {rules.length} {locale === 'ru' ? 'прав.' : 'rules'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onAddRule({
                name: locale === 'ru' ? 'Бесплатная доставка по промо' : 'Promo Free Shipping',
                enabled: true,
                trigger: 'onPromoApplied',
                operator: 'eq',
                thresholdValue: 'KINETIC15',
                action: 'applyFreeShipping',
                actionPayload: '',
              })
            }
            className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] text-zinc-300 whitespace-nowrap"
          >
            {locale === 'ru' ? '+ Шаблон: Промо -> Доставка' : '+ Preset: Promo Free Ship'}
          </button>
          <button
            type="button"
            data-testid="add-automation-rule-btn"
            onClick={() => onAddRule()}
            className="px-2.5 py-1 rounded bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr(locale, 'addRuleBtn')}</span>
          </button>
        </div>
      </div>

      {/* Rules List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {rules.length === 0 ? (
          <div className="p-6 rounded-lg border border-dashed border-white/10 text-center text-xs text-zinc-500 space-y-2">
            <p>
              {locale === 'ru'
                ? 'Правила автоматизации не созданы. Добавьте правило «Когда -> Сделать».'
                : 'No automation rules yet. Click + New Rule to build a When -> Do storefront trigger.'}
            </p>
          </div>
        ) : (
          rules.map((rule) => {
            const isTriggered = triggeredRuleIds.includes(rule.id);
            return (
              <div
                key={rule.id}
                data-testid={`automation-rule-${rule.id}`}
                className={`rounded-lg border p-3 transition-colors space-y-2.5 ${
                  isTriggered
                    ? 'bg-emerald-950/20 border-emerald-500/45'
                    : rule.enabled
                      ? 'bg-[#14171D] border-white/[0.09]'
                      : 'bg-[#111318] border-white/[0.05] opacity-70'
                }`}
              >
                {/* Header Row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.enabled}
                      aria-label={`Toggle rule ${rule.name}`}
                      onClick={() => onUpdateRule(rule.id, { enabled: !rule.enabled })}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors shrink-0 ${
                        rule.enabled
                          ? 'bg-violet-600 text-white'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {rule.enabled ? tr(locale, 'ruleEnabled') : tr(locale, 'ruleDisabled')}
                    </button>
                    <input
                      type="text"
                      value={rule.name}
                      aria-label="Rule name"
                      onChange={(e) => onUpdateRule(rule.id, { name: e.target.value })}
                      className="min-w-0 flex-1 bg-transparent border border-transparent hover:border-white/10 focus:border-blue-500 rounded px-1.5 py-0.5 text-xs font-semibold text-zinc-100 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isTriggered && (
                      <span
                        data-testid={`rule-triggered-badge-${rule.id}`}
                        className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300"
                      >
                        <Zap className="w-3 h-3" />
                        {locale === 'ru' ? 'Сработало' : 'Triggered'}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete rule ${rule.name}`}
                      onClick={() => onDeleteRule(rule.id)}
                      className="p-1 rounded hover:bg-rose-500/20 text-zinc-500 hover:text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Visual WHEN -> DO Graph Row */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 bg-[#0D0F13] border border-white/[0.08] rounded-md px-2.5 py-1.5">
                    <span className="text-[10px] font-mono font-bold text-sky-400 mr-1">
                      {tr(locale, 'whenLabel')}
                    </span>
                    <select
                      value={rule.trigger}
                      aria-label={`Trigger for ${rule.name}`}
                      onChange={(e) =>
                        onUpdateRule(rule.id, {
                          trigger: e.target.value as AutomationTrigger,
                        })
                      }
                      className="bg-[#161920] border border-white/10 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    >
                      {triggerOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {locale === 'ru' ? opt.labelRu : opt.labelEn}
                        </option>
                      ))}
                    </select>

                    {rule.trigger !== 'onPageLoad' && (
                      <>
                        <select
                          value={rule.operator}
                          aria-label={`Operator for ${rule.name}`}
                          onChange={(e) =>
                            onUpdateRule(rule.id, {
                              operator: e.target.value as AutomationOperator,
                            })
                          }
                          className="bg-[#161920] border border-white/10 rounded px-1.5 py-1 font-mono text-xs text-zinc-200 focus:outline-none focus:border-blue-500"
                        >
                          {operatorOptions.map((op) => (
                            <option key={op.value} value={op.value}>
                              {op.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={rule.thresholdValue}
                          aria-label={`Threshold value for ${rule.name}`}
                          onChange={(e) =>
                            onUpdateRule(rule.id, { thresholdValue: e.target.value })
                          }
                          placeholder={rule.trigger === 'onPromoApplied' ? 'KINETIC15' : '150'}
                          className="w-24 bg-[#161920] border border-white/10 rounded px-2 py-1 font-mono tabular-nums text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                        />
                      </>
                    )}
                  </div>

                  <ArrowRight className="w-4 h-4 text-zinc-500 shrink-0" />

                  <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[260px] bg-[#0D0F13] border border-white/[0.08] rounded-md px-2.5 py-1.5">
                    <span className="text-[10px] font-mono font-bold text-amber-400 mr-1">
                      {tr(locale, 'thenLabel')}
                    </span>
                    <select
                      value={rule.action}
                      aria-label={`Action for ${rule.name}`}
                      onChange={(e) => {
                        const nextAction = e.target.value as AutomationActionType;
                        const defaultPayload =
                          nextAction === 'switchCardPreset'
                            ? 'quick-order'
                            : nextAction === 'highlightSection'
                              ? 'page-catalog'
                              : nextAction === 'applyFreeShipping'
                                ? ''
                                : rule.actionPayload || 'SPECIAL OFFER UNLOCKED';
                        onUpdateRule(rule.id, {
                          action: nextAction,
                          actionPayload: defaultPayload,
                        });
                      }}
                      className="bg-[#161920] border border-white/10 rounded px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
                    >
                      {actionOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {locale === 'ru' ? opt.labelRu : opt.labelEn}
                        </option>
                      ))}
                    </select>
                    {renderPayloadControl(rule)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
