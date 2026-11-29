import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Code2 } from 'lucide-react';
import {
  CartItem,
  PageTemplateId,
  ProductSku,
  StorePlugin,
  ThemeTokens,
} from '../engine/types';
import { compilePluginJsx, validatePluginCodeSecurity } from '../engine/pluginEngine';
import { eventLogger } from '../engine/eventLogger';
import { ProductIllustration } from './ProductIllustration';

export interface StoreSdkValue {
  catalog: ProductSku[];
  cart: CartItem[];
  themeTokens: ThemeTokens;
  getSkuById: (id?: string) => ProductSku | undefined;
  addToCart: (sku: ProductSku, size?: string, variantId?: string) => void;
  navigate: (page: PageTemplateId, skuId?: string) => void;
}

const StoreSdkContext = createContext<StoreSdkValue | null>(null);

export const StoreSdkProvider: React.FC<{
  value: StoreSdkValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <StoreSdkContext.Provider value={value}>{children}</StoreSdkContext.Provider>
);

export function useStoreSdk(): StoreSdkValue {
  const ctx = useContext(StoreSdkContext);
  if (!ctx) {
    throw new Error('useStoreSdk must be used within StoreSdkProvider');
  }
  return ctx;
}

interface ErrorBoundaryProps {
  pluginId: string;
  pluginName: string;
  sourceVersionKey: string;
  onOpenIde?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

class PluginErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    eventLogger.error(
      'PluginRuntime',
      `Runtime error in "${this.props.pluginName}": ${error.message}`,
      {
        pluginId: this.props.pluginId,
        pluginName: this.props.pluginName,
        errorMessage: error.message,
        stack: error.stack?.split('\n').slice(0, 4),
      },
    );
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.sourceVersionKey !== this.props.sourceVersionKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div
          data-testid="plugin-error-boundary"
          className="rounded-lg border border-rose-500/40 bg-rose-950/90 text-rose-100 p-3 text-xs space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-rose-200">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>Plugin Runtime Error · {this.props.pluginName}</span>
            </div>
            {this.props.onOpenIde && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  this.props.onOpenIde?.();
                }}
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-medium flex items-center gap-1"
              >
                <Code2 className="w-3 h-3" />
                <span>Fix in IDE</span>
              </button>
            )}
          </div>
          <pre className="font-mono text-[11px] text-rose-200/90 whitespace-pre-wrap break-words bg-black/30 rounded p-2">
            {this.state.error.message}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

const ProductArtworkBridge: React.FC<{ sku?: ProductSku; className?: string }> = ({
  sku,
  className = 'max-h-full w-auto object-contain',
}) => {
  if (!sku) return null;
  if (sku.customImageUrl) {
    return (
      <img
        src={sku.customImageUrl}
        alt={sku.title}
        referrerPolicy="no-referrer"
        className={className}
      />
    );
  }
  return <ProductIllustration artworkId={sku.artworkId} className={className} />;
};

interface PluginSandboxRendererProps {
  plugin: StorePlugin;
  props: Record<string, any>;
  sku?: ProductSku;
  onOpenIde?: () => void;
}

export const PluginSandboxRenderer: React.FC<PluginSandboxRendererProps> = ({
  plugin,
  props: pluginProps,
  sku,
  onOpenIde,
}) => {
  const sdk = useStoreSdk();

  const compiled = useMemo(() => {
    const sec = validatePluginCodeSecurity(plugin.sourceCode);
    if (!sec.valid) {
      return {
        Component: null,
        compileError: {
          message: `Security policy blocked execution: ${sec.violations.join(' ')}`,
          line: undefined as number | undefined,
        },
      };
    }

    const res = compilePluginJsx(plugin.sourceCode, `${plugin.id}.tsx`);
    if (res.error || !res.compiledCode) {
      return {
        Component: null,
        compileError: res.error ?? { message: 'Empty plugin output' },
      };
    }

    try {
      const factory = new Function(
        'React',
        'useState',
        'useEffect',
        'useMemo',
        'useCatalog',
        'useCart',
        'useThemeTokens',
        'navigate',
        'ProductArtwork',
        // Shadow unsafe host globals in plugin sandbox scope
        'document',
        'window',
        'localStorage',
        'sessionStorage',
        'globalThis',
        res.compiledCode,
      );

      const useCatalog = () => ({
        catalog: sdk.catalog,
        getSkuById: sdk.getSkuById,
      });
      const useCart = () => ({
        cart: sdk.cart,
        itemCount: sdk.cart.reduce((sum, item) => sum + item.quantity, 0),
        addToCart: sdk.addToCart,
      });
      const useThemeTokens = () => sdk.themeTokens;
      const navigate = sdk.navigate;

      const Comp = factory(
        React,
        useState,
        useEffect,
        useMemo,
        useCatalog,
        useCart,
        useThemeTokens,
        navigate,
        ProductArtworkBridge,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
      );

      if (typeof Comp !== 'function') {
        return {
          Component: null,
          compileError: {
            message: 'Plugin must export a default React component function.',
          },
        };
      }

      return {
        Component: Comp as React.ComponentType<{ props: Record<string, any>; sku?: ProductSku }>,
        compileError: null,
      };
    } catch (err) {
      return {
        Component: null,
        compileError: {
          message: err instanceof Error ? err.message : 'Failed to instantiate plugin component',
        },
      };
    }
  }, [plugin.id, plugin.sourceCode, sdk]);

  const compileErrorMessage = compiled.compileError?.message;
  const compileErrorLine = compiled.compileError?.line;

  useEffect(() => {
    if (!compileErrorMessage) return;
    eventLogger.error(
      'PluginSandbox',
      `Compile error in "${plugin.name}"${compileErrorLine ? ` (L${compileErrorLine})` : ''}: ${compileErrorMessage}`,
      { pluginId: plugin.id, line: compileErrorLine },
    );
  }, [compileErrorLine, compileErrorMessage, plugin.id, plugin.name]);

  if (compiled.compileError) {
    return (
      <div
        data-testid="plugin-compile-error"
        className="rounded-lg border border-rose-500/40 bg-rose-950/90 text-rose-100 p-3 text-xs space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-rose-200">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>
              Plugin Error · {plugin.name}
              {compiled.compileError.line ? ` (Line ${compiled.compileError.line})` : ''}
            </span>
          </div>
          {onOpenIde && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenIde();
              }}
              className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-medium flex items-center gap-1"
            >
              <Code2 className="w-3 h-3" />
              <span>Edit Code</span>
            </button>
          )}
        </div>
        <pre className="font-mono text-[11px] text-rose-200/90 whitespace-pre-wrap break-words bg-black/30 rounded p-2">
          {compiled.compileError.message}
        </pre>
      </div>
    );
  }

  const PluginComponent = compiled.Component!;
  return (
    <PluginErrorBoundary
      pluginId={plugin.id}
      pluginName={plugin.name}
      sourceVersionKey={`${plugin.id}:${plugin.sourceCode.length}:${plugin.version}`}
      onOpenIde={onOpenIde}
    >
      <PluginComponent props={pluginProps} sku={sku} />
    </PluginErrorBoundary>
  );
};
