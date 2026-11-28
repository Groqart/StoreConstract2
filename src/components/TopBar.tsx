import React, { useState, useRef, useEffect } from 'react';
import {
  CloudCheck,
  CloudUpload,
  Eye,
  Flame,
  Laptop,
  Layers,
  Play,
  Rocket,
  Smartphone,
  Tablet,
  Undo2,
  Redo2,
  RotateCcw,
  Download,
  Ruler,
  Keyboard,
} from 'lucide-react';
import { Breakpoint, CanvasMode, EditorComplexity } from '../engine/types';

interface TopBarProps {
  breakpoint: Breakpoint;
  onBreakpointChange: (bp: Breakpoint) => void;
  canvasMode: CanvasMode;
  onCanvasModeChange: (mode: CanvasMode) => void;
  complexity: EditorComplexity;
  onComplexityChange: (mode: EditorComplexity) => void;
  syncStatus: 'saved' | 'saving';
  showGuides: boolean;
  onToggleGuides: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onResetWorkspace: () => void;
  onExportJson: () => void;
  onOpenPublish: () => void;
  onShowShortcuts: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  breakpoint,
  onBreakpointChange,
  canvasMode,
  onCanvasModeChange,
  complexity,
  onComplexityChange,
  syncStatus,
  showGuides,
  onToggleGuides,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onResetWorkspace,
  onExportJson,
  onOpenPublish,
  onShowShortcuts,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const menuItems: Record<string, { label: string; shortcut?: string; icon?: React.ReactNode; action: () => void; disabled?: boolean }[]> = {
    File: [
      { label: 'Export Store JSON', icon: <Download className="w-3.5 h-3.5" />, action: onExportJson },
      { label: 'Publish Storefront', icon: <Rocket className="w-3.5 h-3.5" />, action: onOpenPublish },
      { label: 'Reset Demo Workspace', icon: <RotateCcw className="w-3.5 h-3.5" />, action: onResetWorkspace },
    ],
    Edit: [
      { label: 'Undo', shortcut: '⌘Z', icon: <Undo2 className="w-3.5 h-3.5" />, action: onUndo, disabled: !canUndo },
      { label: 'Redo', shortcut: '⇧⌘Z', icon: <Redo2 className="w-3.5 h-3.5" />, action: onRedo, disabled: !canRedo },
    ],
    View: [
      {
        label: showGuides ? 'Hide Spacing Guides' : 'Show Spacing Guides',
        icon: <Ruler className="w-3.5 h-3.5" />,
        action: onToggleGuides,
      },
      {
        label: canvasMode === 'heatmap' ? 'Exit Heatmap Layer' : 'Conversion Heatmap',
        icon: <Flame className="w-3.5 h-3.5" />,
        action: () => onCanvasModeChange(canvasMode === 'heatmap' ? 'design' : 'heatmap'),
      },
      {
        label: canvasMode === 'preview' ? 'Exit Live Preview' : 'Interactive Preview',
        icon: <Eye className="w-3.5 h-3.5" />,
        action: () => onCanvasModeChange(canvasMode === 'preview' ? 'design' : 'preview'),
      },
    ],
    Tools: [
      {
        label: complexity === 'pro' ? 'Switch to Lite Mode' : 'Switch to Pro Mode',
        icon: <Layers className="w-3.5 h-3.5" />,
        action: () => onComplexityChange(complexity === 'pro' ? 'lite' : 'pro'),
      },
    ],
    Help: [
      { label: 'Keyboard Shortcuts', shortcut: '?', icon: <Keyboard className="w-3.5 h-3.5" />, action: onShowShortcuts },
    ],
  };

  return (
    <header className="h-12 bg-[#14171D] border-b border-white/[0.08] px-3 flex items-center justify-between gap-4 select-none shrink-0 z-30">
      {/* Zone 1: Brand + Clean Menu Bar */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-inner border border-white/15">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M2.5 5.5L8 2.5L13.5 5.5V10.5L8 13.5L2.5 10.5V5.5Z" stroke="white" strokeWidth="1.5" />
              <path d="M8 2.5V8M8 8L13.5 5.5M8 8L2.5 5.5" stroke="white" strokeWidth="1.3" />
            </svg>
          </div>
          <span className="font-display font-bold tracking-tight text-sm text-white whitespace-nowrap">
            STORE ENGINE <span className="text-blue-400">2.0</span>
          </span>
        </div>

        <nav ref={menuRef} aria-label="Editor menus" className="hidden lg:flex items-center gap-0.5 relative">
          {Object.keys(menuItems).map((menuName) => (
            <div key={menuName} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === menuName ? null : menuName)}
                className={`px-2 py-1 text-xs rounded transition-colors whitespace-nowrap ${
                  openMenu === menuName
                    ? 'bg-white/10 text-white'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/5'
                }`}
              >
                {menuName}
              </button>
              {openMenu === menuName && (
                <div className="absolute left-0 top-full mt-1 w-52 bg-[#1A1E26] border border-white/12 rounded-lg shadow-xl py-1 z-50">
                  {menuItems[menuName].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={item.disabled}
                      onClick={() => {
                        item.action();
                        setOpenMenu(null);
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 text-zinc-200 hover:bg-blue-600/20 hover:text-white disabled:opacity-40 disabled:pointer-events-none"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-zinc-400">{item.icon}</span>
                        <span>{item.label}</span>
                      </span>
                      {item.shortcut && (
                        <span className="text-[10px] font-mono text-zinc-500">{item.shortcut}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </div>

      {/* Zone 2: Breakpoints + Canvas Mode (Design / Heatmap) */}
      <div className="flex items-center gap-3 shrink-0">
        <div
          role="group"
          aria-label="Responsive breakpoint"
          className="flex items-center bg-[#0D0F13] border border-white/[0.08] rounded-md p-0.5"
        >
          {(
            [
              { id: 'desktop', label: 'Desktop view', icon: Laptop },
              { id: 'tablet', label: 'Tablet view', icon: Tablet },
              { id: 'mobile', label: 'Mobile view', icon: Smartphone },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={breakpoint === id}
              onClick={() => onBreakpointChange(id)}
              className={`px-2 py-1 rounded transition-colors ${
                breakpoint === id
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label="Canvas mode"
          className="flex items-center bg-[#0D0F13] border border-white/[0.08] rounded-md p-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => onCanvasModeChange('design')}
            className={`px-2.5 py-1 rounded font-medium transition-colors whitespace-nowrap ${
              canvasMode === 'design'
                ? 'bg-zinc-800 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Design
          </button>
          <button
            type="button"
            onClick={() => onCanvasModeChange('heatmap')}
            className={`px-2.5 py-1 rounded font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              canvasMode === 'heatmap'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Heatmap</span>
          </button>
        </div>
      </div>

      {/* Zone 3: Cloud Sync + Preview + Lite/Pro + Publish + Single Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Saved cloud sync indicator */}
        <div
          className="hidden xl:flex items-center gap-1.5 text-xs text-zinc-400 px-2 py-1"
          aria-live="polite"
        >
          {syncStatus === 'saving' ? (
            <>
              <CloudUpload className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
              <span className="text-zinc-300">Saving...</span>
            </>
          ) : (
            <>
              <CloudCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Saved</span>
            </>
          )}
        </div>

        {/* Preview toggle button */}
        <button
          type="button"
          onClick={() => onCanvasModeChange(canvasMode === 'preview' ? 'design' : 'preview')}
          aria-pressed={canvasMode === 'preview'}
          className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
            canvasMode === 'preview'
              ? 'bg-blue-600 border-blue-500 text-white'
              : 'bg-[#1B1F27] border-white/10 text-zinc-200 hover:bg-zinc-800'
          }`}
        >
          {canvasMode === 'preview' ? (
            <>
              <Eye className="w-3.5 h-3.5" />
              <span>Exit Preview</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Preview</span>
            </>
          )}
        </button>

        {/* Lite / Pro Switch */}
        <div
          role="group"
          aria-label="Editor complexity mode"
          className="flex items-center bg-[#0D0F13] border border-white/[0.08] rounded-md p-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => onComplexityChange('lite')}
            className={`px-2 py-1 rounded font-medium transition-colors whitespace-nowrap ${
              complexity === 'lite'
                ? 'bg-zinc-800 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Lite
          </button>
          <button
            type="button"
            onClick={() => onComplexityChange('pro')}
            className={`px-2 py-1 rounded font-medium transition-colors whitespace-nowrap ${
              complexity === 'pro'
                ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Pro
          </button>
        </div>

        {/* Publish CTA */}
        <button
          type="button"
          onClick={onOpenPublish}
          className="px-3.5 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
        >
          Publish
        </button>

        {/* Single Compact Profile */}
        <div className="flex items-center gap-2 pl-2 border-l border-white/[0.08] shrink-0">
          <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-sky-500 to-indigo-500 flex items-center justify-center text-[11px] font-bold text-white border border-white/15">
            AK
          </div>
          <span className="hidden md:inline text-xs font-medium text-zinc-200 whitespace-nowrap">
            AlexK
          </span>
        </div>
      </div>
    </header>
  );
};
