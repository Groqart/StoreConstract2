import React, { useEffect, useMemo, useState } from 'react';
import Editor, { type Monaco } from '@monaco-editor/react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  FileJson,
  GitFork,
  Globe,
  Maximize2,
  Minimize2,
  Plus,
  Play,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  Locale,
  PluginPropSchema,
  PluginPropType,
  StorePlugin,
} from '../engine/types';
import {
  compilePluginJsx,
  parsePropsSchemaJson,
  validatePluginCodeSecurity,
} from '../engine/pluginEngine';
import { eventLogger } from '../engine/eventLogger';

let monacoConfigured = false;
function configureMonacoForPlugins(monaco: Monaco) {
  if (monacoConfigured) return;
  monacoConfigured = true;
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
    target: monaco.languages.typescript.ScriptTarget.ES2020,
    allowNonTsExtensions: true,
    moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    module: monaco.languages.typescript.ModuleKind.ESNext,
    noEmit: true,
    esModuleInterop: true,
    jsx: monaco.languages.typescript.JsxEmit.React,
    reactNamespace: 'React',
    allowJs: true,
  });
  monaco.languages.typescript.typescriptDefaults.addExtraLib(
    `
    declare namespace React {
      type ReactNode = any;
      type FC<P = any> = (props: P) => any;
      function createElement(...args: any[]): any;
    }
    declare function useState<T>(initial: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void];
    declare function useEffect(effect: () => void | (() => void), deps?: any[]): void;
    declare function useMemo<T>(factory: () => T, deps?: any[]): T;
    declare function useCatalog(): { catalog: any[]; getSkuById: (id?: string) => any };
    declare function useCart(): { cart: any[]; itemCount: number; addToCart: (skuOrId: any, qtyOrSize?: any) => void };
    declare function useThemeTokens(): Record<string, any>;
    declare function navigate(page: 'home' | 'pdp' | 'checkout', skuId?: string): void;
    declare const ProductArtwork: React.FC<{ sku?: any; className?: string }>;
    declare namespace JSX {
      interface IntrinsicElements {
        [elemName: string]: any;
      }
    }
    `,
    'ts:store-engine-plugin-sdk.d.ts',
  );
}

interface PluginIdeDrawerProps {
  plugin: StorePlugin;
  locale: Locale;
  isSignedIn: boolean;
  mode?: 'docked' | 'fullscreen';
  onToggleFullscreen?: () => void;
  onSignInAndContinue: () => Promise<boolean>;
  onSavePlugin: (updated: StorePlugin) => void;
  onForkPlugin: (source: StorePlugin) => void;
  onPublishToNetwork: (plugin: StorePlugin) => Promise<{ ok: boolean; error?: string; violations?: string[] }>;
  onClose: () => void;
}

export const PluginIdeDrawer: React.FC<PluginIdeDrawerProps> = ({
  plugin,
  locale,
  isSignedIn,
  mode = 'docked',
  onToggleFullscreen,
  onSignInAndContinue,
  onSavePlugin,
  onForkPlugin,
  onPublishToNetwork,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'code' | 'schema'>('code');
  const [name, setName] = useState(plugin.name);
  const [description, setDescription] = useState(plugin.description ?? '');
  const [category, setCategory] = useState<StorePlugin['category']>(plugin.category ?? 'Custom');
  const [version, setVersion] = useState(plugin.version);
  const [sourceCode, setSourceCode] = useState(plugin.sourceCode);
  const [schemaText, setSchemaText] = useState(() =>
    JSON.stringify(plugin.propsSchema ?? [], null, 2),
  );
  const [publishBusy, setPublishBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setName(plugin.name);
    setDescription(plugin.description ?? '');
    setCategory(plugin.category ?? 'Custom');
    setVersion(plugin.version);
    setSourceCode(plugin.sourceCode);
    setSchemaText(JSON.stringify(plugin.propsSchema ?? [], null, 2));
    setStatusMessage(null);
  }, [plugin]);

  const isReadOnly = Boolean(plugin.isSystem);

  const liveCompile = useMemo(
    () => compilePluginJsx(sourceCode, `${plugin.id}.tsx`),
    [sourceCode, plugin.id],
  );
  const liveSecurity = useMemo(
    () => validatePluginCodeSecurity(sourceCode),
    [sourceCode],
  );
  const parsedSchema = useMemo(
    () => parsePropsSchemaJson(schemaText),
    [schemaText],
  );

  const buildUpdatedPlugin = (): StorePlugin | null => {
    if (parsedSchema.error || !parsedSchema.schema) {
      setStatusMessage({
        type: 'error',
        text: `schema.json error: ${parsedSchema.error}`,
      });
      setActiveTab('schema');
      return null;
    }
    return {
      ...plugin,
      name: name.trim() || plugin.name,
      description: description.trim(),
      category,
      version: version.trim() || '1.0.0',
      sourceCode,
      propsSchema: parsedSchema.schema,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
  };

  const handleSaveAndRun = () => {
    if (isReadOnly) {
      onForkPlugin(plugin);
      return;
    }
    const nextPlugin = buildUpdatedPlugin();
    if (!nextPlugin) return;
    if (liveCompile.error) {
      eventLogger.error(
        'PluginIDE',
        `JSX compile error in "${nextPlugin.name}": ${liveCompile.error.message}`,
        { pluginId: nextPlugin.id, line: liveCompile.error.line },
      );
    } else if (!liveSecurity.valid) {
      eventLogger.warn(
        'PluginIDE',
        `Security policy warning in "${nextPlugin.name}": ${liveSecurity.violations.join('; ')}`,
        { pluginId: nextPlugin.id },
      );
    } else {
      eventLogger.info(
        'PluginIDE',
        `Saved & ran plugin "${nextPlugin.name}" (v${nextPlugin.version})`,
        { pluginId: nextPlugin.id, propsCount: nextPlugin.propsSchema.length },
      );
    }
    onSavePlugin(nextPlugin);
    setStatusMessage({
      type: 'success',
      text: locale === 'ru' ? 'Сохранено и обновлено на холсте' : 'Saved & updated live on canvas',
    });
  };

  const handlePublish = async () => {
    const nextPlugin = buildUpdatedPlugin();
    if (!nextPlugin) return;
    if (!isSignedIn) {
      const signedIn = await onSignInAndContinue();
      if (!signedIn) {
        setStatusMessage({
          type: 'error',
          text:
            locale === 'ru'
              ? 'Войдите через Google, чтобы опубликовать плагин в маркетплейс.'
              : 'Sign in with Google to publish plugins to the Marketplace.',
        });
        return;
      }
    }
    if (!liveSecurity.valid) {
      setStatusMessage({
        type: 'error',
        text: liveSecurity.violations.join(' '),
      });
      return;
    }
    setPublishBusy(true);
    setStatusMessage(null);
    try {
      const res = await onPublishToNetwork(nextPlugin);
      if (res.ok) {
        setStatusMessage({
          type: 'success',
          text:
            locale === 'ru'
              ? 'Плагин опубликован в сетевой Маркетплейс!'
              : 'Published to Community Marketplace!',
        });
      } else {
        setStatusMessage({
          type: 'error',
          text:
            (res.violations && res.violations.length > 0 ? res.violations.join(' ') : res.error) ||
            'Failed to publish plugin.',
        });
      }
    } finally {
      setPublishBusy(false);
    }
  };

  const handleAddSchemaField = () => {
    const current = parsedSchema.schema ?? [];
    const idx = current.length + 1;
    const next: PluginPropSchema[] = [
      ...current,
      {
        key: `customField${idx}`,
        label: `Custom Field ${idx}`,
        type: 'text',
        defaultValue: 'Sample text',
      },
    ];
    setSchemaText(JSON.stringify(next, null, 2));
  };

  const handleUpdateSchemaField = (index: number, patch: Partial<PluginPropSchema>) => {
    if (!parsedSchema.schema) return;
    const next = [...parsedSchema.schema];
    next[index] = { ...next[index], ...patch };
    setSchemaText(JSON.stringify(next, null, 2));
  };

  const handleDeleteSchemaField = (index: number) => {
    if (!parsedSchema.schema) return;
    const next = parsedSchema.schema.filter((_, i) => i !== index);
    setSchemaText(JSON.stringify(next, null, 2));
  };

  const ideShell = (
    <div
      data-testid="plugin-ide-drawer"
      onClick={(e) => e.stopPropagation()}
      className={
        mode === 'fullscreen'
          ? 'w-full max-w-6xl h-[90vh] bg-[#14171D] border border-white/12 sm:rounded-xl shadow-2xl flex flex-col overflow-hidden'
          : 'w-full h-full bg-[#14171D] flex flex-col overflow-hidden'
      }
    >
        {/* Header */}
        <div className="px-3 py-1.5 border-b border-white/[0.08] bg-[#101318] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-blue-600/20 border border-blue-500/35 flex items-center justify-center shrink-0">
              <Code2 className="w-4 h-4 text-blue-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <input
                  type="text"
                  value={name}
                  readOnly={isReadOnly}
                  onChange={(e) => setName(e.target.value)}
                  aria-label="Plugin name"
                  className="bg-transparent text-xs font-semibold text-white focus:outline-none focus:bg-white/5 px-1 rounded w-44 sm:w-56 truncate"
                />
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300 shrink-0">
                  v{version}
                </span>
                {plugin.basePluginId && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 truncate max-w-[160px]">
                    forked from {plugin.basePluginId}
                  </span>
                )}
                {isReadOnly && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                    {locale === 'ru' ? 'Системный (Read-Only)' : 'System Read-Only'}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-zinc-400 truncate px-1">
                {plugin.author} · {plugin.targetKind === 'card' ? 'Product Card Plugin' : 'Storefront Section Plugin'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="ide-fork-btn"
              onClick={() => onForkPlugin(plugin)}
              className="px-2.5 py-1.5 rounded-md bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/40 text-violet-200 text-xs font-medium flex items-center gap-1.5"
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>{locale === 'ru' ? 'Создать на основе' : 'Fork Plugin'}</span>
            </button>

            {!isReadOnly && (
              <>
                <button
                  type="button"
                  data-testid="ide-save-run-btn"
                  onClick={handleSaveAndRun}
                  className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{locale === 'ru' ? 'Сохранить и запустить' : 'Save & Run'}</span>
                </button>

                <button
                  type="button"
                  data-testid="ide-publish-network-btn"
                  disabled={publishBusy}
                  onClick={handlePublish}
                  className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>
                    {publishBusy
                      ? locale === 'ru'
                        ? 'Публикация...'
                        : 'Publishing...'
                      : locale === 'ru'
                        ? 'Выложить в сеть'
                        : 'Publish to Marketplace'}
                  </span>
                </button>
              </>
            )}

            {onToggleFullscreen && (
              <button
                type="button"
                data-testid="ide-toggle-fullscreen-btn"
                aria-label={mode === 'fullscreen' ? 'Dock IDE to bottom' : 'Expand IDE fullscreen'}
                title={mode === 'fullscreen' ? 'Dock to Bottom' : 'Fullscreen'}
                onClick={onToggleFullscreen}
                className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/10"
              >
                {mode === 'fullscreen' ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              aria-label="Close IDE"
              onClick={onClose}
              className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-bar: Tabs + Metadata + Validation Status */}
        <div className="px-4 py-1.5 border-b border-white/[0.08] bg-[#161920] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('code')}
              className={`px-2.5 py-1 rounded flex items-center gap-1.5 font-medium ${
                activeTab === 'code'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Component.tsx</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('schema')}
              className={`px-2.5 py-1 rounded flex items-center gap-1.5 font-medium ${
                activeTab === 'schema'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <FileJson className="w-3.5 h-3.5 text-amber-400" />
              <span>schema.json ({parsedSchema.schema?.length ?? 0})</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {!isReadOnly && (
              <div className="flex items-center gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as StorePlugin['category'])}
                  aria-label="Plugin category"
                  className="bg-[#0E1014] border border-white/10 rounded px-2 py-0.5 text-[11px] text-zinc-200"
                >
                  <option value="Custom">Custom</option>
                  <option value="Catalog">Catalog</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Merchandising">Merchandising</option>
                  <option value="Social Proof">Social Proof</option>
                </select>
                <input
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  aria-label="Plugin version"
                  className="w-16 bg-[#0E1014] border border-white/10 rounded px-2 py-0.5 text-[11px] font-mono text-zinc-200"
                />
              </div>
            )}

            <div className="flex items-center gap-2 text-[11px]">
              {liveCompile.error ? (
                <span className="inline-flex items-center gap-1 text-rose-400 font-mono">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  JSX Error{liveCompile.error.line ? ` L${liveCompile.error.line}` : ''}
                </span>
              ) : !liveSecurity.valid ? (
                <span className="inline-flex items-center gap-1 text-amber-400 font-mono">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Security Alert
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-mono">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  JSX & Sandbox Ready
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Status / Error Banner */}
        {statusMessage && (
          <div
            data-testid="ide-status-banner"
            className={`px-4 py-2 text-xs border-b border-white/[0.06] flex items-center justify-between ${
              statusMessage.type === 'error'
                ? 'bg-rose-950/70 text-rose-200'
                : 'bg-emerald-950/60 text-emerald-200'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-white/60 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Editor Area */}
        <div className="flex-1 min-h-0 flex">
          {activeTab === 'code' ? (
            <div className="flex-1 min-w-0 flex flex-col">
              <div className="px-4 py-1.5 bg-[#0D0F13] border-b border-white/[0.05] text-[10px] font-mono text-zinc-400 flex items-center justify-between">
                <span>
                  SDK: useCatalog(), useCart(), useThemeTokens(), navigate(page, skuId), {'<ProductArtwork sku={...} />'}
                </span>
                {isReadOnly && (
                  <span className="text-amber-300">
                    Click «Fork» to edit a writable copy
                  </span>
                )}
              </div>
              <div className="flex-1 min-h-0">
                <Editor
                  height="100%"
                  defaultLanguage="typescript"
                  path={`${plugin.id}.tsx`}
                  theme="vs-dark"
                  beforeMount={configureMonacoForPlugins}
                  value={sourceCode}
                  onChange={(val) => {
                    if (!isReadOnly) setSourceCode(val ?? '');
                  }}
                  options={{
                    readOnly: isReadOnly,
                    minimap: { enabled: false },
                    fontSize: 13,
                    fontFamily: 'JetBrains Mono, monospace',
                    tabSize: 2,
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                  }}
                />
              </div>
              {(liveCompile.error || !liveSecurity.valid) && (
                <div className="px-4 py-2 bg-rose-950/60 border-t border-rose-500/30 text-[11px] font-mono text-rose-200 max-h-24 overflow-y-auto">
                  {liveCompile.error?.message || liveSecurity.violations.join(' | ')}
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
              {/* Visual propsSchema Builder */}
              <div className="p-4 overflow-y-auto space-y-3 bg-[#12151B]">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-white">
                      {locale === 'ru' ? 'Конструктор propsSchema' : 'Visual Props Schema Builder'}
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      {locale === 'ru'
                        ? 'Поля автоматически появятся в правом Инспекторе'
                        : 'Fields render automatically in the right Inspector'}
                    </p>
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={handleAddSchemaField}
                      className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{locale === 'ru' ? 'Добавить поле' : 'Add Field'}</span>
                    </button>
                  )}
                </div>

                {!isReadOnly && (
                  <div className="space-y-1">
                    <label className="text-[10px] text-zinc-400 uppercase font-mono">
                      {locale === 'ru' ? 'Описание плагина' : 'Plugin Description'}
                    </label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full bg-[#0E1014] border border-white/10 rounded px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  {(parsedSchema.schema ?? []).map((field, idx) => (
                    <div
                      key={`${field.key}-${idx}`}
                      className="p-2.5 rounded-lg bg-[#0E1014] border border-white/[0.08] space-y-2 text-xs"
                    >
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          disabled={isReadOnly}
                          value={field.key}
                          onChange={(e) => handleUpdateSchemaField(idx, { key: e.target.value })}
                          placeholder="key"
                          className="bg-[#161920] border border-white/10 rounded px-2 py-1 font-mono text-[11px] text-zinc-100"
                        />
                        <input
                          type="text"
                          disabled={isReadOnly}
                          value={field.label}
                          onChange={(e) => handleUpdateSchemaField(idx, { label: e.target.value })}
                          placeholder="Label"
                          className="bg-[#161920] border border-white/10 rounded px-2 py-1 text-[11px] text-zinc-100"
                        />
                        <div className="flex gap-1">
                          <select
                            disabled={isReadOnly}
                            value={field.type}
                            onChange={(e) =>
                              handleUpdateSchemaField(idx, {
                                type: e.target.value as PluginPropType,
                              })
                            }
                            className="flex-1 bg-[#161920] border border-white/10 rounded px-1.5 py-1 text-[11px] text-zinc-100"
                          >
                            <option value="text">text</option>
                            <option value="number">number</option>
                            <option value="color">color</option>
                            <option value="boolean">boolean</option>
                            <option value="select">select</option>
                            <option value="sku-binding">sku-binding</option>
                          </select>
                          {!isReadOnly && (
                            <button
                              type="button"
                              aria-label="Remove field"
                              onClick={() => handleDeleteSchemaField(idx)}
                              className="p-1 text-zinc-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-zinc-500">default:</span>
                        <input
                          type="text"
                          disabled={isReadOnly}
                          value={String(field.defaultValue ?? '')}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const val =
                              field.type === 'number'
                                ? Number(raw) || 0
                                : field.type === 'boolean'
                                  ? raw === 'true'
                                  : raw;
                            handleUpdateSchemaField(idx, { defaultValue: val });
                          }}
                          className="flex-1 bg-[#161920] border border-white/10 rounded px-2 py-1 font-mono text-[11px] text-zinc-200"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Raw schema.json Monaco Editor */}
              <div className="flex flex-col min-h-0">
                <div className="px-3 py-1.5 bg-[#0D0F13] border-b border-white/[0.06] text-[10px] font-mono text-zinc-400 flex items-center justify-between">
                  <span>schema.json</span>
                  {parsedSchema.error && (
                    <span className="text-rose-400">{parsedSchema.error}</span>
                  )}
                </div>
                <div className="flex-1 min-h-0">
                  <Editor
                    height="100%"
                    defaultLanguage="json"
                    theme="vs-dark"
                    value={schemaText}
                    onChange={(val) => {
                      if (!isReadOnly) setSchemaText(val ?? '[]');
                    }}
                    options={{
                      readOnly: isReadOnly,
                      minimap: { enabled: false },
                      fontSize: 12,
                      fontFamily: 'JetBrains Mono, monospace',
                      tabSize: 2,
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
  );

  if (mode === 'fullscreen') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Plugin Code IDE"
        className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-2 sm:p-4"
        onClick={onToggleFullscreen ?? onClose}
      >
        {ideShell}
      </div>
    );
  }

  return ideShell;
};
