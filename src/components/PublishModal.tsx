import React, { useState } from 'react';
import { Check, Copy, Download, Rocket, X } from 'lucide-react';
import { StoreDocument } from '../engine/types';

interface PublishModalProps {
  doc: StoreDocument;
  onClose: () => void;
}

export const PublishModal: React.FC<PublishModalProps> = ({ doc, onClose }) => {
  const [copied, setCopied] = useState(false);
  const liveUrl = 'https://kinetic-studio.store-engine.app';

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(liveUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(doc, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'store-engine-schema.json';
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
      aria-label="Publish storefront"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#161920] border border-white/12 rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">
              Storefront Published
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

        <div className="p-5 space-y-4 text-xs">
          <p className="text-zinc-300 leading-relaxed">
            Your storefront configuration for <strong className="text-white">{doc.header.brandName}</strong> is compiled and ready with {visibleCards} active SKU cards and global cart drawer bindings.
          </p>

          <div className="flex items-center gap-2 bg-[#0D0F13] border border-white/[0.08] rounded-lg p-2">
            <span className="font-mono text-zinc-300 truncate flex-1">{liveUrl}</span>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-zinc-100 font-medium flex items-center gap-1 shrink-0"
            >
              {copied ? (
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
            <div className="p-2.5 rounded-lg bg-[#0D0F13] border border-white/[0.06]">
              <div className="font-mono text-sm font-semibold text-white tabular-nums">
                {visibleCards}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">Active SKUs</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#0D0F13] border border-white/[0.06]">
              <div className="font-mono text-sm font-semibold text-white tabular-nums">
                {String(doc.grid.columns)}
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">Grid Cols</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#0D0F13] border border-white/[0.06]">
              <div className="font-mono text-sm font-semibold text-emerald-400">
                Ready
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">Checkout</div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#12151B] border-t border-white/[0.08] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="px-3 py-1.5 rounded-md border border-white/12 text-zinc-200 hover:bg-white/5 text-xs font-medium flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download JSON</span>
          </button>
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
