import React, { useState } from 'react';
import { Check, Code2, Copy, Download, FileCode, FileJson, Rocket, X } from 'lucide-react';
import { ProductSku, StoreDocument } from '../engine/types';
import {
  generateReactStorefrontCode,
  generateStandaloneHtmlBundle,
} from '../engine/storeEngine';

interface PublishModalProps {
  doc: StoreDocument;
  catalog: ProductSku[];
  onClose: () => void;
}

export const PublishModal: React.FC<PublishModalProps> = ({ doc, catalog, onClose }) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'react' | 'html' | 'json'>('summary');
  const [copied, setCopied] = useState<string | null>(null);
  const liveUrl = 'https://kinetic-studio.store-engine.app';

  const reactCode = generateReactStorefrontCode(doc, catalog);
  const htmlCode = generateStandaloneHtmlBundle(doc, catalog);
  const jsonCode = JSON.stringify(doc, null, 2);

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 1800);
  };

  const handleDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleCards = (doc.nodes['page-grid']?.childrenIds ?? []).filter(
    (id) => doc.nodes[id]?.visible,
  ).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Publish and export storefront"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#161920] border border-white/12 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">
              Publish & Headless Export
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close publish modal"
            onClick={onClose}
            className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-5 pt-2 bg-[#12151B] border-b border-white/[0.08] text-xs shrink-0">
          {(
            [
              { id: 'summary', label: 'Summary', icon: Rocket },
              { id: 'react', label: 'React + Tailwind', icon: Code2 },
              { id: 'html', label: 'Standalone HTML', icon: FileCode },
              { id: 'json', label: 'JSON Schema', icon: FileJson },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3 py-2 flex items-center gap-1.5 border-b-2 font-medium transition-colors whitespace-nowrap ${
                activeTab === id
                  ? 'border-emerald-400 text-white'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {activeTab === 'summary' && (
            <div className="space-y-4">
              <p className="text-zinc-300 leading-relaxed">
                Your storefront for <strong className="text-white">{doc.header.brandName}</strong> is compiled with {visibleCards} active SKU cards, global design tokens (<span className="font-mono text-zinc-200">{doc.themeTokens.primaryAction}</span>), and zero platform lock-in.
              </p>

              <div className="flex items-center gap-2 bg-[#0D0F13] border border-white/[0.08] rounded-lg p-2">
                <span className="font-mono text-zinc-300 truncate flex-1">{liveUrl}</span>
                <button
                  type="button"
                  onClick={() => handleCopy('url', liveUrl)}
                  className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-zinc-100 font-medium flex items-center gap-1 shrink-0"
                >
                  {copied === 'url' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded-lg bg-[#0D0F13] border border-white/[0.06]">
                  <div className="font-mono text-sm font-semibold text-white tabular-nums">
                    {visibleCards}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">Active SKUs</div>
                </div>
                <div className="p-3 rounded-lg bg-[#0D0F13] border border-white/[0.06]">
                  <div className="font-mono text-sm font-semibold text-white tabular-nums">
                    {String(doc.grid.columns)} / {String(doc.grid.breakpoints.mobile?.columns ?? 1)}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">Desktop / Mobile Cols</div>
                </div>
                <div className="p-3 rounded-lg bg-[#0D0F13] border border-white/[0.06]">
                  <div className="font-mono text-sm font-semibold text-emerald-400">
                    Ready
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">React & HTML Export</div>
                </div>
              </div>
            </div>
          )}

          {activeTab !== 'summary' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">
                  {activeTab === 'react'
                    ? 'Drop-in React + Tailwind storefront component'
                    : activeTab === 'html'
                      ? 'Self-contained HTML/CSS/JS bundle for Cloudflare Pages / Vercel'
                      : 'Raw StoreDocument JSON AST'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        activeTab,
                        activeTab === 'react'
                          ? reactCode
                          : activeTab === 'html'
                            ? htmlCode
                            : jsonCode,
                      )
                    }
                    className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-white flex items-center gap-1"
                  >
                    {copied === activeTab ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copied === activeTab ? 'Copied' : 'Copy Code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTab === 'react') {
                        handleDownload('Storefront.tsx', reactCode, 'text/plain');
                      } else if (activeTab === 'html') {
                        handleDownload('storefront.html', htmlCode, 'text/html');
                      } else {
                        handleDownload('store-engine-schema.json', jsonCode, 'application/json');
                      }
                    }}
                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 font-medium"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download</span>
                  </button>
                </div>
              </div>

              <pre className="p-3 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-[11px] font-mono text-zinc-300 overflow-auto max-h-80 leading-relaxed">
                {activeTab === 'react'
                  ? reactCode
                  : activeTab === 'html'
                    ? htmlCode
                    : jsonCode}
              </pre>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#12151B] border-t border-white/[0.08] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
