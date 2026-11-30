import * as esbuild from 'esbuild';
import { getArtworkSvgString } from '../engine/artworkSvg.ts';
import {
  injectInfiniteLoopGuard,
  normalizePluginModuleCode,
  validatePluginCodeSecurity,
} from '../engine/pluginEngine.ts';
import {
  buildSchemaOrgJsonLd,
  resolveCardDisplayFields,
  resolveGridCards,
} from '../engine/storeEngine.ts';
import { renderFreeformSectionStaticHtml } from '../engine/freeformEngine.ts';
import { applyTypograf } from '../utils/typograf.ts';
import type { ProductSku, StoreDocument, StorePlugin } from '../engine/types.ts';

export interface EsbuildPluginArtifact {
  id: string;
  name: string;
  version: string;
  compiledCode: string;
}

export interface BundleBuildResult {
  bundleJs: string;
  artifacts: Record<string, EsbuildPluginArtifact>;
  bundleSizeBytes: number;
  compileTimeMs: number;
  pluginCount: number;
}

export async function compilePluginsWithEsbuild(
  activePlugins: StorePlugin[],
): Promise<BundleBuildResult> {
  const startedAt = Date.now();
  const artifacts: Record<string, EsbuildPluginArtifact> = {};
  const moduleEntries: string[] = [];

  for (const plugin of activePlugins) {
    const sec = validatePluginCodeSecurity(plugin.sourceCode);
    if (!sec.valid) {
      throw new Error(`Security check failed for plugin "${plugin.name}": ${sec.violations[0]}`);
    }

    const prepared = normalizePluginModuleCode(plugin.sourceCode);
    const wrappedForEsbuild = `${prepared}\nwindow.__STORE_PLUGIN_EXPORT__ = typeof __PluginDefaultExport__ !== "undefined" ? __PluginDefaultExport__ : null;`;
    const transformed = await esbuild.transform(wrappedForEsbuild, {
      loader: 'tsx',
      jsx: 'transform',
      jsxFactory: 'React.createElement',
      jsxFragment: 'React.Fragment',
      minify: true,
      treeShaking: true,
      target: 'es2020',
    });

    const guardedCode = injectInfiniteLoopGuard(transformed.code);
    const compiledFnBody = `window.__STORE_PLUGIN_EXPORT__ = null;\n${guardedCode}\nvar __resolvedPlugin__ = window.__STORE_PLUGIN_EXPORT__; window.__STORE_PLUGIN_EXPORT__ = null; return __resolvedPlugin__;`;
    artifacts[plugin.id] = {
      id: plugin.id,
      name: plugin.name,
      version: plugin.version,
      compiledCode: compiledFnBody,
    };

    moduleEntries.push(
      `exports[${JSON.stringify(plugin.id)}] = ${JSON.stringify(compiledFnBody)};`,
    );
  }

  // Run final esbuild minification pass over the combined registry bundle
  const rawRegistrySource = `const exports = {};\n${moduleEntries.join('\n')}\nwindow.__STORE_PLUGIN_BUNDLE__ = exports;`;
  const finalBuild = await esbuild.transform(rawRegistrySource, {
    loader: 'js',
    minify: true,
    treeShaking: true,
    target: 'es2020',
  });

  const compileTimeMs = Math.max(1, Date.now() - startedAt);
  const bundleJs = finalBuild.code;

  return {
    bundleJs,
    artifacts,
    bundleSizeBytes: Buffer.byteLength(bundleJs, 'utf8'),
    compileTimeMs,
    pluginCount: activePlugins.length,
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildIsolatedPluginIframeSrcDoc(): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: transparent; color: #18181b; }
  .rounded-lg { border-radius: 8px; }
  .rounded-xl { border-radius: 12px; }
  .rounded-md { border-radius: 6px; }
  .rounded { border-radius: 4px; }
  .rounded-full { border-radius: 9999px; }
  .border { border: 1px solid #e4e4e7; }
  .border-2 { border-width: 2px; border-style: solid; }
  .bg-white { background: #ffffff; }
  .bg-zinc-950 { background: #09090b; color: #fff; }
  .bg-zinc-900 { background: #18181b; color: #fff; }
  .bg-zinc-100 { background: #f4f4f5; }
  .bg-zinc-50 { background: #fafafa; }
  .text-white { color: #ffffff; }
  .text-zinc-950 { color: #09090b; }
  .text-zinc-900 { color: #18181b; }
  .text-zinc-800 { color: #27272a; }
  .text-zinc-600 { color: #52525b; }
  .text-zinc-500 { color: #71717a; }
  .text-zinc-400 { color: #a1a1aa; }
  .bg-emerald-500 { background: #10b981; }
  .bg-amber-500 { background: #f59e0b; }
  .border-zinc-200 { border-color: #e4e4e7; }
  .border-zinc-800 { border-color: #27272a; }
  .text-amber-500, .text-amber-600 { color: #d97706; }
  .text-emerald-600 { color: #059669; }
  .text-rose-400 { color: #fb7185; }
  .p-2 { padding: 8px; }
  .p-3 { padding: 12px; }
  .p-5 { padding: 20px; }
  .px-1\.5 { padding-left: 6px; padding-right: 6px; }
  .px-2 { padding-left: 8px; padding-right: 8px; }
  .px-2\.5 { padding-left: 10px; padding-right: 10px; }
  .px-3 { padding-left: 12px; padding-right: 12px; }
  .px-3\.5 { padding-left: 14px; padding-right: 14px; }
  .px-4 { padding-left: 16px; padding-right: 16px; }
  .px-5 { padding-left: 20px; padding-right: 20px; }
  .py-0\.5 { padding-top: 2px; padding-bottom: 2px; }
  .py-1 { padding-top: 4px; padding-bottom: 4px; }
  .py-1\.5 { padding-top: 6px; padding-bottom: 6px; }
  .py-2 { padding-top: 8px; padding-bottom: 8px; }
  .py-3 { padding-top: 12px; padding-bottom: 12px; }
  .py-4 { padding-top: 16px; padding-bottom: 16px; }
  .mt-0\.5 { margin-top: 2px; }
  .mt-1 { margin-top: 4px; }
  .mt-auto { margin-top: auto; }
  .flex { display: flex; }
  .grid { display: grid; }
  .flex-col { flex-direction: column; }
  .flex-wrap { flex-wrap: wrap; }
  .items-center { align-items: center; }
  .items-baseline { align-items: baseline; }
  .justify-between { justify-content: space-between; }
  .justify-center { justify-content: center; }
  .gap-1 { gap: 4px; }
  .gap-1\.5 { gap: 6px; }
  .gap-2 { gap: 8px; }
  .gap-2\.5 { gap: 10px; }
  .gap-3 { gap: 12px; }
  .gap-4 { gap: 16px; }
  .space-y-1 > * + * { margin-top: 4px; }
  .space-y-3 > * + * { margin-top: 12px; }
  .w-full { width: 100%; }
  .w-auto { width: auto; }
  .w-20 { width: 80px; }
  .h-20 { height: 80px; }
  .h-32 { height: 128px; }
  .h-full { height: 100%; }
  .max-h-full { max-height: 100%; }
  .h-1 { height: 4px; }
  .w-1\.5 { width: 6px; }
  .h-1\.5 { height: 6px; }
  .w-2 { width: 8px; }
  .h-2 { height: 8px; }
  .overflow-hidden { overflow: hidden; }
  .object-contain { object-fit: contain; }
  .text-xs { font-size: 12px; line-height: 16px; }
  .text-sm { font-size: 14px; line-height: 20px; }
  .text-base { font-size: 16px; line-height: 24px; }
  .text-\[10px\] { font-size: 10px; line-height: 14px; }
  .text-\[11px\] { font-size: 11px; line-height: 15px; }
  .font-bold { font-weight: 700; }
  .font-semibold { font-weight: 600; }
  .font-medium { font-weight: 500; }
  .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .tabular-nums { font-variant-numeric: tabular-nums; }
  .uppercase { text-transform: uppercase; }
  .tracking-wider { letter-spacing: 0.05em; }
  .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .relative { position: relative; }
  .absolute { position: absolute; }
  .top-2 { top: 8px; }
  .left-2 { left: 8px; }
  .line-through { text-decoration: line-through; }
  .shrink-0 { flex-shrink: 0; }
  .min-w-0 { min-width: 0; }
  .flex-1 { flex: 1 1 0%; }
  button { cursor: pointer; border: 0; }
</style>
<script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
<script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
<script>
  function __createMiniReactShim() {
    var hooks = [];
    var hookIdx = 0;
    var rootEl = null;
    var rootFactory = null;
    function rerender() {
      if (!rootEl || !rootFactory) return;
      hookIdx = 0;
      rootEl.innerHTML = '';
      var tree = rootFactory();
      if (tree) rootEl.appendChild(renderNode(tree));
    }
    function renderNode(node) {
      if (node === null || node === undefined || node === false || node === true) return document.createTextNode('');
      if (typeof node === 'string' || typeof node === 'number') return document.createTextNode(String(node));
      if (Array.isArray(node)) {
        var frag = document.createDocumentFragment();
        node.forEach(function(c) { frag.appendChild(renderNode(c)); });
        return frag;
      }
      if (node.type === '__FRAG__') {
        var f = document.createDocumentFragment();
        (node.children || []).forEach(function(c) { f.appendChild(renderNode(c)); });
        return f;
      }
      if (typeof node.type === 'function') {
        return renderNode(node.type(Object.assign({}, node.props, { children: node.children })));
      }
      var el = document.createElement(node.type || 'div');
      var props = node.props || {};
      Object.keys(props).forEach(function(k) {
        if (k === 'children' || k === 'key' || k === 'ref') return;
        var val = props[k];
        if (k === 'dangerouslySetInnerHTML' && val && val.__html) { el.innerHTML = val.__html; return; }
        if (k === 'className') { el.setAttribute('class', val || ''); return; }
        if (k === 'style' && val && typeof val === 'object') { Object.assign(el.style, val); return; }
        if (k.indexOf('on') === 0 && typeof val === 'function') { el.addEventListener(k.slice(2).toLowerCase(), val); return; }
        if (typeof val === 'boolean') { if (val) el.setAttribute(k, ''); return; }
        if (val !== undefined && val !== null) el.setAttribute(k, String(val));
      });
      (node.children || []).forEach(function(c) { el.appendChild(renderNode(c)); });
      return el;
    }
    function createElement(type, props) {
      var children = [];
      for (var i = 2; i < arguments.length; i++) children.push(arguments[i]);
      return { type: type, props: props || {}, children: children };
    }
    return {
      React: {
        createElement: createElement,
        Fragment: '__FRAG__',
        useState: function(init) {
          var idx = hookIdx++;
          if (!(idx in hooks)) hooks[idx] = typeof init === 'function' ? init() : init;
          var setState = function(next) {
            hooks[idx] = typeof next === 'function' ? next(hooks[idx]) : next;
            rerender();
          };
          return [hooks[idx], setState];
        },
        useEffect: function(fn) { setTimeout(function() { try { fn(); } catch(e){} }, 0); },
        useMemo: function(fn) { return fn(); }
      },
      ReactDOM: {
        createRoot: function(container) {
          rootEl = container;
          return {
            render: function(vdom) {
              rootFactory = function() { return vdom; };
              rerender();
            }
          };
        }
      }
    };
  }
</script>
</head>
<body>
<div id="plugin-root"></div>
<script>
  var hydrated = false;
  window.addEventListener('message', function(ev) {
    var msg = ev.data;
    if (!msg || msg.type !== 'INIT_PLUGIN' || hydrated) return;
    hydrated = true;
    try {
      var shim = (!window.React || !window.ReactDOM) ? __createMiniReactShim() : null;
      var React = window.React || shim.React;
      var ReactDOM = window.ReactDOM || shim.ReactDOM;
      var useState = React.useState;
      var useEffect = React.useEffect;
      var useMemo = React.useMemo;
      var catalog = msg.catalog || [];
      var themeTokens = msg.themeTokens || {};
      var useCatalog = function() {
        return {
          catalog: catalog,
          getSkuById: function(id) {
            return catalog.find(function(s) { return s.id === id; }) || catalog[0];
          }
        };
      };
      var useCart = function() {
        return {
          cart: [],
          itemCount: 0,
          addToCart: function(sku, size) {
            window.parent.postMessage({ type: 'PLUGIN_ADD_TO_CART', skuId: sku.id, size: size || 'One Size' }, '*');
          }
        };
      };
      var useThemeTokens = function() { return themeTokens; };
      var navigate = function(page, skuId) {
        window.parent.postMessage({ type: 'PLUGIN_NAVIGATE', page: page, skuId: skuId }, '*');
      };
      var submitLead = function(payload) {
        window.parent.postMessage({ type: 'PLUGIN_SUBMIT_LEAD', payload: payload }, '*');
      };
      var ProductArtwork = function(p) {
        var s = p.sku;
        if (!s) return null;
        if (s.imageUrl) return React.createElement('img', { src: s.imageUrl, alt: s.title, style: { maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' } });
        if (s.svg) return React.createElement('div', { style: { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }, dangerouslySetInnerHTML: { __html: s.svg } });
        return null;
      };
      var fn = new Function(
        'React', 'useState', 'useEffect', 'useMemo',
        'useCatalog', 'useCart', 'useThemeTokens', 'navigate', 'ProductArtwork', 'submitLead',
        msg.compiledCode
      );
      var Comp = fn(React, useState, useEffect, useMemo, useCatalog, useCart, useThemeTokens, navigate, ProductArtwork, submitLead);
      if (!Comp) throw new Error('Plugin compiled to empty export');
      var root = ReactDOM.createRoot(document.getElementById('plugin-root'));
      root.render(React.createElement(Comp, { props: msg.props || {}, sku: msg.sku || null }));
      var sendHeight = function() {
        var h = document.body.scrollHeight || 120;
        window.parent.postMessage({ type: 'PLUGIN_RESIZE', slotId: msg.slotId, height: h }, '*');
      };
      setTimeout(sendHeight, 40);
      setTimeout(sendHeight, 250);
    } catch (err) {
      document.getElementById('plugin-root').innerHTML =
        '<div style="padding:12px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;border-radius:8px;font-size:12px;">Plugin Sandbox Error: ' +
        String(err && err.message ? err.message : err) + '</div>';
    }
  });
  window.parent.postMessage({ type: 'PLUGIN_READY' }, '*');
</script>
</body>
</html>`;
}

export function generateIsolatedPublishedHtml(params: {
  slug: string;
  doc: StoreDocument;
  catalog: ProductSku[];
  activePlugins: StorePlugin[];
  bundleResult: BundleBuildResult;
  pageId?: string;
}): string {
  const { slug, doc, catalog, bundleResult, pageId = 'home' } = params;
  const targetPage = pageId !== 'home' ? doc.pages?.[pageId] : doc.pages?.home;
  const activePageOrder = pageId === 'home' ? doc.pageOrder : (targetPage?.pageOrder ?? doc.pageOrder);
  const resolvedItems = resolveGridCards(doc, catalog);
  const webhooks = doc.webhooks ?? {
    enabled: true,
    target: 'telegram',
    endpointUrl: 'https://api.telegram.org/bot<TOKEN>/sendMessage',
    chatOrStoreId: '@kinetic_orders',
    includeSchemaOrg: true,
  };

  const catalogForIframe = catalog.map((s) => ({
    id: s.id,
    sku: s.sku,
    title: s.title,
    category: s.category,
    price: s.price,
    compareAtPrice: s.compareAtPrice ?? null,
    badge: s.badge ?? null,
    sizes: s.sizes,
    stock: s.stock,
    imageUrl: s.customImageUrl ?? null,
    svg: s.customImageUrl ? null : getArtworkSvgString(s.artworkId),
  }));

  const schemaTag = webhooks.includeSchemaOrg
    ? `\n  <script type="application/ld+json">\n${buildSchemaOrgJsonLd(doc, catalog)}\n  </script>`
    : '';

  const iframeSrcDoc = escapeHtml(buildIsolatedPluginIframeSrcDoc());

  const pluginMountConfigs: {
    slotId: string;
    pluginId: string;
    props: Record<string, any>;
    skuId?: string;
  }[] = [];

  const cardsHtml = resolvedItems
    .map(({ cardId, card, sku }) => {
      const display = resolveCardDisplayFields(card, sku);
      const customPluginId =
        card.pluginId && card.pluginId !== 'sys-product-card' ? card.pluginId : null;
      if (customPluginId && bundleResult.artifacts[customPluginId]) {
        const slotId = `slot-${cardId}`;
        pluginMountConfigs.push({
          slotId,
          pluginId: customPluginId,
          props: card.pluginProps ?? {},
          skuId: sku.id,
        });
        return `<div class="isolated-plugin-card" data-slot="${escapeHtml(slotId)}">
          <iframe id="iframe-${escapeHtml(slotId)}" sandbox="allow-scripts allow-forms" srcdoc="${iframeSrcDoc}" title="${escapeHtml(display.title)} plugin" style="width:100%;height:290px;border:0;border-radius:10px;overflow:hidden;"></iframe>
        </div>`;
      }

      const variants = sku.variants ?? [];
      const firstVariant = variants[0];
      const basePrice = display.price + (firstVariant?.priceDelta ?? 0);
      const artHtml = sku.customImageUrl
        ? `<img src="${escapeHtml(sku.customImageUrl)}" alt="${escapeHtml(display.title)}" style="max-height:100%;max-width:100%;object-fit:contain;" />`
        : getArtworkSvgString(firstVariant?.artworkId ?? sku.artworkId);

      return `<article class="card motion-item" data-card="${escapeHtml(cardId)}" data-price="${basePrice.toFixed(2)}" data-size="${escapeHtml(sku.sizes[0] ?? 'One Size')}" data-variant="${escapeHtml(firstVariant?.name ?? 'Default')}">
        <div class="thumb">${artHtml}</div>
        <div class="meta">${escapeHtml(display.category)}</div>
        <h3>${escapeHtml(display.title)}</h3>
        <div class="price" id="price-${escapeHtml(cardId)}">$${basePrice.toFixed(2)}${display.compareAtPrice ? ` <s>$${display.compareAtPrice.toFixed(2)}</s>` : ''}</div>
        <button type="button" class="cta" ${sku.stock === 0 ? 'disabled' : ''} onclick="addToBag('${escapeHtml(sku.id)}', '${escapeHtml(sku.sizes[0] ?? 'One Size')}')">${sku.stock === 0 ? 'Sold Out' : escapeHtml(card.buttonLabel || 'Add to Cart')}</button>
      </article>`;
    })
    .join('\n      ');

  const tickerHtml = doc.nodes['global-promo-ticker']?.visible
    ? `<div class="promo-ticker" style="background:${doc.promoTicker.bgColor};color:${doc.promoTicker.textColor}">${escapeHtml(applyTypograf(doc.promoTicker.text))}</div>`
    : '';

  const heroHtml = `<section class="hero motion-item" id="page-hero" style="background:${escapeHtml(doc.hero.accentCardBg || '#f4f4f5')};border:1px solid ${escapeHtml(doc.themeTokens.border)};display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px;">
      <div style="flex:1 1 320px;">
        <h1 style="margin:0 0 8px;">${escapeHtml(applyTypograf(doc.hero.headline))}</h1>
        <p style="margin:0;color:${escapeHtml(doc.themeTokens.textMuted || '#52525b')};">${escapeHtml(applyTypograf(doc.hero.subtitle))}</p>
        <button type="button" class="cta" style="width:auto;margin-top:16px;padding:10px 18px;background:${escapeHtml(doc.hero.ctaBg || doc.themeTokens.primaryAction)};color:${escapeHtml(doc.themeTokens.primaryActionText)}">${escapeHtml(applyTypograf(doc.hero.ctaLabel))}</button>
      </div>
      ${doc.hero.heroImageUrl ? `<img src="${escapeHtml(doc.hero.heroImageUrl)}" alt="${escapeHtml(doc.hero.headline)}" style="width:240px;height:165px;object-fit:cover;border-radius:10px;border:1px solid ${escapeHtml(doc.themeTokens.border)};" />` : ''}
    </section>`;

  const trustBadgesHtml = `<section class="trust-badges" id="page-trust-badges">${doc.trustBadges.items
    .map(
      (item) =>
        `<div class="trust-item"><strong>${escapeHtml(applyTypograf(item.title))}</strong><div class="meta">${escapeHtml(applyTypograf(item.subtitle))}</div></div>`,
    )
    .join('')}</section>`;

  const featuredHtml = `<section class="featured" id="page-featured-collection">
      <h2>${escapeHtml(applyTypograf(doc.featuredCollection.title))}</h2>
      <p class="sub">${escapeHtml(applyTypograf(doc.featuredCollection.subtitle))}</p>
      <div class="featured-grid">${doc.featuredCollection.pinnedSkuIds
        .map((id) => catalog.find((s) => s.id === id))
        .filter((s): s is ProductSku => Boolean(s))
        .map(
          (sku) => `<div class="featured-item">
            <div class="mini-thumb">${sku.customImageUrl ? `<img src="${escapeHtml(sku.customImageUrl)}" alt="${escapeHtml(sku.title)}" style="max-height:100%;max-width:100%;object-fit:contain;" />` : getArtworkSvgString(sku.artworkId)}</div>
            <div><strong>${escapeHtml(sku.title)}</strong><div class="meta">$${sku.price.toFixed(2)}</div></div>
          </div>`,
        )
        .join('')}</div>
    </section>`;

  const catalogHtml = `<section class="grid" id="page-catalog">${cardsHtml}</section>`;

  const orderedSectionsHtml = activePageOrder
    .filter((id) => doc.nodes[id]?.visible)
    .map((sectionId) => {
      if (sectionId === 'page-hero') return heroHtml;
      if (sectionId === 'page-trust-badges') return trustBadgesHtml;
      if (sectionId === 'page-featured-collection') return featuredHtml;
      if (sectionId === 'page-catalog') return catalogHtml;

      const node = doc.nodes[sectionId];
      if (node?.kind === 'freeform-section') {
        const ff = doc.freeformSections?.[sectionId];
        if (ff) {
          return renderFreeformSectionStaticHtml(ff, catalog, applyTypograf);
        }
      }
      if (node?.kind === 'custom-plugin' && node.pluginId && bundleResult.artifacts[node.pluginId]) {
        const slotId = `slot-${sectionId}`;
        pluginMountConfigs.push({
          slotId,
          pluginId: node.pluginId,
          props: node.pluginProps ?? {},
        });
        return `<section class="isolated-plugin-section" id="${escapeHtml(sectionId)}" data-plugin-id="${escapeHtml(node.pluginId)}" data-slot="${escapeHtml(slotId)}">
          <iframe id="iframe-${escapeHtml(slotId)}" sandbox="allow-scripts allow-forms" srcdoc="${iframeSrcDoc}" title="${escapeHtml(node.name)}" style="width:100%;height:140px;border:0;border-radius:10px;overflow:hidden;"></iframe>
        </section>`;
      }
      return '';
    })
    .filter(Boolean)
    .join('\n    ');

  const footerHtml = doc.nodes['global-footer']?.visible
    ? `<footer><strong>${escapeHtml(doc.header.brandName)}</strong><span>${escapeHtml(applyTypograf(doc.footer.copyright))}</span></footer>`
    : '';

  const canvasBg = doc.themeTokens.canvasBg || '#FFFFFF';
  const textPrimary = doc.themeTokens.textPrimary || '#18181B';
  const textMuted = doc.themeTokens.textMuted || '#71717A';
  const surface = doc.themeTokens.surface || '#FFFFFF';
  const borderColor = doc.themeTokens.border || '#E4E4E7';
  const ogTitle = doc.ogTitle || doc.header.brandName;
  const ogDesc = doc.ogDescription || doc.hero.subtitle;
  const motionCss =
    doc.themeTokens.motionPreset === 'editorial'
      ? `@keyframes motionFadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
    .motion-item { animation: motionFadeUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) both; }`
      : doc.themeTokens.motionPreset === 'subtle'
        ? `@keyframes motionFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
    .motion-item { animation: motionFadeIn 0.35s ease-out both; }`
        : '';

  const customPageLinks = Object.values(doc.pages ?? {})
    .filter((p) => p.id !== 'home' && p.slug)
    .map((p) => `<a href="/store/${escapeHtml(slug)}/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a>`);
  const homeNavLink = `<a href="/store/${escapeHtml(slug)}">Home</a>`;
  const anchorNavLinks = doc.header.navLinks.map((l) => `<a href="#${escapeHtml(l.toLowerCase())}">${escapeHtml(l)}</a>`);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(targetPage?.seoMeta?.title || doc.header.brandName)} — Published Storefront (${escapeHtml(slug)})</title>
  <meta name="description" content="${escapeHtml(targetPage?.seoMeta?.description || ogDesc)}" />
  <meta property="og:title" content="${escapeHtml(targetPage?.seoMeta?.title || ogTitle)}" />
  <meta property="og:description" content="${escapeHtml(targetPage?.seoMeta?.description || ogDesc)}" />
  <meta property="og:type" content="website" />${schemaTag}
  <style>
    html { scroll-behavior: smooth; }
    body { font-family: ${escapeHtml(doc.themeTokens.fontBody)}, system-ui, -apple-system, sans-serif; margin: 0; background: ${escapeHtml(canvasBg)}; color: ${escapeHtml(textPrimary)}; }
    .promo-ticker { padding: 8px 16px; text-align: center; font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 16px 32px; border-bottom: 1px solid ${escapeHtml(borderColor)}; background: ${escapeHtml(canvasBg)}; }
    nav { display: flex; gap: 20px; font-size: 13px; color: ${escapeHtml(textMuted)}; flex-wrap: wrap; }
    nav a { color: inherit; text-decoration: none; }
    main { max-width: 1120px; margin: 0 auto; padding: 32px 24px; display: flex; flex-direction: column; gap: 24px; }
    .hero { border-radius: ${doc.themeTokens.radiusScale}px; padding: 36px; }
    .trust-badges { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; background: ${escapeHtml(surface)}; border: 1px solid ${escapeHtml(borderColor)}; border-radius: ${doc.themeTokens.radiusScale}px; padding: 16px; }
    .featured { background: ${escapeHtml(surface)}; border: 1px solid ${escapeHtml(borderColor)}; border-radius: ${doc.themeTokens.radiusScale}px; padding: 20px; }
    .featured-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 12px; }
    .featured-item { display: flex; align-items: center; gap: 10px; background: ${escapeHtml(canvasBg)}; border: 1px solid ${escapeHtml(borderColor)}; border-radius: 8px; padding: 10px; font-size: 12px; }
    .mini-thumb { width: 48px; height: 48px; background: rgba(127,127,127,0.08); border-radius: 6px; padding: 4px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .grid { display: grid; grid-template-columns: repeat(${typeof doc.grid.columns === 'number' ? doc.grid.columns : 4}, minmax(0, 1fr)); gap: ${doc.grid.rowGap}px ${doc.grid.colGap}px; }
    .card { border: ${doc.themeTokens.cardStyle === 'brutalism' ? '2px' : '1px'} solid ${escapeHtml(borderColor)}; border-radius: ${doc.themeTokens.radiusScale}px; padding: 14px; display: flex; flex-direction: column; gap: 6px; background: ${escapeHtml(surface)}; }
    .thumb { height: 140px; border-radius: 6px; background: rgba(127,127,127,0.08); padding: 8px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .meta { font-size: 11px; color: ${escapeHtml(textMuted)}; }
    .price { font-weight: 700; font-variant-numeric: tabular-nums; }
    .price s { opacity: 0.5; font-weight: 400; margin-left: 6px; }
    .cta { margin-top: auto; background: ${escapeHtml(doc.themeTokens.primaryAction)}; color: ${escapeHtml(doc.themeTokens.primaryActionText)}; border: 0; border-radius: ${Math.max(0, Math.round(doc.themeTokens.radiusScale * 0.6))}px; padding: 10px; font-weight: 600; cursor: pointer; width: 100%; }
    .cta:disabled { opacity: 0.45; cursor: not-allowed; }
    .checkout-bar { background: ${escapeHtml(surface)}; border: 1px solid ${escapeHtml(borderColor)}; border-radius: ${doc.themeTokens.radiusScale}px; padding: 16px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    footer { border-top: 1px solid ${escapeHtml(borderColor)}; background: ${escapeHtml(surface)}; padding: 20px 32px; display: flex; justify-content: space-between; font-size: 12px; color: ${escapeHtml(textMuted)}; margin-top: 32px; }
    ${motionCss}
    @media (max-width: 768px) { .grid, .trust-badges, .featured-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 480px) { .grid, .trust-badges, .featured-grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  ${tickerHtml}
  <header>
    <strong>${escapeHtml(doc.header.brandName)}</strong>
    <nav>${[homeNavLink, ...customPageLinks, ...anchorNavLinks].join('')}</nav>
    <button type="button" id="bag" onclick="submitOrderWebhook()" style="padding:8px 14px;border-radius:6px;border:1px solid ${escapeHtml(borderColor)};background:${escapeHtml(surface)};color:${escapeHtml(textPrimary)};font-weight:600;cursor:pointer;">Bag (0) · Checkout</button>
  </header>
  <main>
    ${orderedSectionsHtml}
    <section class="checkout-bar" id="checkout-status-bar">
      <div>
        <strong style="font-size:13px;">${escapeHtml(doc.checkout.title)}</strong>
        <div class="meta" id="checkout-status">Sandboxed plugins isolated · Ready for checkout</div>
      </div>
      <button type="button" class="cta" style="width:auto;padding:10px 18px;" onclick="submitOrderWebhook()">${escapeHtml(doc.checkout.ctaLabel)}</button>
    </section>
  </main>
  ${footerHtml}
  <script>
    ${bundleResult.bundleJs}
    const STORE_CATALOG = ${JSON.stringify(catalogForIframe)};
    const THEME_TOKENS = ${JSON.stringify(doc.themeTokens)};
    const PLUGIN_MOUNTS = ${JSON.stringify(pluginMountConfigs)};
    const WEBHOOK = ${JSON.stringify(webhooks)};
    const cartItems = [];

    function addToBag(skuId, size) {
      const sku = STORE_CATALOG.find(function(s) { return s.id === skuId; }) || STORE_CATALOG[0];
      if (!sku) return;
      cartItems.push({ sku: sku.sku, title: sku.title, size: size || 'One Size', price: sku.price });
      document.getElementById('bag').textContent = 'Bag (' + cartItems.length + ') · Checkout';
      document.getElementById('checkout-status').textContent = cartItems.length + ' item(s) ready · Click Complete Order';
    }

    async function submitOrderWebhook() {
      const statusEl = document.getElementById('checkout-status');
      if (cartItems.length === 0) {
        statusEl.textContent = 'Add at least 1 item to bag before checkout.';
        return;
      }
      statusEl.textContent = 'Dispatching order webhook (' + WEBHOOK.target + ')...';
      if (WEBHOOK.enabled && WEBHOOK.endpointUrl) {
        try {
          await fetch(WEBHOOK.endpointUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ target: WEBHOOK.target, storeId: WEBHOOK.chatOrStoreId, items: cartItems })
          });
        } catch (e) {
          // keep graceful response when external endpoint is demo placeholder
        }
      }
      statusEl.textContent = 'Order dispatched via ' + WEBHOOK.target + ' (' + cartItems.length + ' items).';
    }

    // Hydrate each isolated sandboxed iframe plugin
    const registry = window.__STORE_PLUGIN_BUNDLE__ || {};
    function postInitToMount(mount) {
      const iframe = document.getElementById('iframe-' + mount.slotId);
      if (!iframe || !iframe.contentWindow) return;
      const compiledCode = registry[mount.pluginId];
      if (!compiledCode) return;
      const sku = mount.skuId ? STORE_CATALOG.find(function(s) { return s.id === mount.skuId; }) : null;
      iframe.contentWindow.postMessage({
        type: 'INIT_PLUGIN',
        slotId: mount.slotId,
        compiledCode: compiledCode,
        props: mount.props,
        catalog: STORE_CATALOG,
        themeTokens: THEME_TOKENS,
        sku: sku
      }, '*');
    }
    PLUGIN_MOUNTS.forEach(function(mount) {
      const iframe = document.getElementById('iframe-' + mount.slotId);
      if (!iframe) return;
      iframe.addEventListener('load', function() { postInitToMount(mount); });
      setTimeout(function() { postInitToMount(mount); }, 300);
    });

    window.addEventListener('message', function(ev) {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'PLUGIN_READY') {
        PLUGIN_MOUNTS.forEach(function(mount) {
          const iframe = document.getElementById('iframe-' + mount.slotId);
          if (iframe && iframe.contentWindow === ev.source) {
            postInitToMount(mount);
          }
        });
      } else if (msg.type === 'PLUGIN_ADD_TO_CART') {
        addToBag(msg.skuId, msg.size);
      } else if (msg.type === 'PLUGIN_SUBMIT_LEAD' && msg.payload) {
        fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(msg.payload)
        }).catch(function() {});
      } else if (msg.type === 'PLUGIN_RESIZE' && msg.slotId && msg.height) {
        const iframe = document.getElementById('iframe-' + msg.slotId);
        if (iframe) iframe.style.height = Math.max(96, Number(msg.height) + 8) + 'px';
      }
    });
    function applyFreeformAutoScale() {
      document.querySelectorAll('.freeform-section[data-scale-mode="auto-scale"]').forEach(function(sec) {
        var baseW = Number(sec.getAttribute('data-base-width')) || 1200;
        var baseH = Number(sec.getAttribute('data-base-height')) || 420;
        var w = sec.clientWidth || baseW;
        var scale = Math.min(1.5, w / baseW);
        var stage = sec.querySelector('.freeform-stage');
        if (stage) {
          stage.style.transform = 'scale(' + scale + ')';
          sec.style.height = Math.max(180, Math.round(baseH * scale)) + 'px';
        }
      });
    }
    window.addEventListener('resize', applyFreeformAutoScale);
    applyFreeformAutoScale();
  </script>
</body>
</html>`;
}
