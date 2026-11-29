import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  Terminal,
  X,
} from 'lucide-react';
import { Locale } from '../engine/types';
import { tr } from '../i18n/translations';

interface McpConnectModalProps {
  projectId: string;
  sseConnected: boolean;
  locale: Locale;
  onClose: () => void;
}

interface McpDiscoveryResult {
  ok: boolean;
  tools: { name: string; description?: string }[];
  resources: { uri: string; name?: string }[];
  error?: string;
}

export const McpConnectModal: React.FC<McpConnectModalProps> = ({
  projectId,
  sseConnected,
  locale,
  onClose,
}) => {
  const [mcpToken, setMcpToken] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [clientTab, setClientTab] = useState<'cursor' | 'claude'>('cursor');
  const [pinging, setPinging] = useState<boolean>(false);
  const [discovery, setDiscovery] = useState<McpDiscoveryResult | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const mcpUrl = `${origin}/api/mcp?projectId=${encodeURIComponent(projectId)}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/mcp/config?projectId=${encodeURIComponent(projectId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (typeof data?.mcpToken === 'string') {
          setMcpToken(data.mcpToken);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const handleRegenerateToken = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/mcp/regenerate-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      const data = await res.json();
      if (typeof data?.mcpToken === 'string') {
        setMcpToken(data.mcpToken);
        setDiscovery(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const cursorConfigJson = JSON.stringify(
    {
      mcpServers: {
        'store-engine': {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${mcpToken || '<YOUR_MCP_TOKEN>'}`,
          },
        },
      },
    },
    null,
    2,
  );

  const claudeConfigJson = JSON.stringify(
    {
      mcpServers: {
        'store-engine': {
          command: 'npx',
          args: [
            '-y',
            'mcp-remote',
            mcpUrl,
            '--header',
            `Authorization:Bearer ${mcpToken || '<YOUR_MCP_TOKEN>'}`,
          ],
        },
      },
    },
    null,
    2,
  );

  const copyText = (id: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  };

  const handlePingMcp = async () => {
    if (!mcpToken) return;
    setPinging(true);
    setDiscovery(null);
    try {
      const [toolsRes, resourcesRes] = await Promise.all([
        fetch(mcpUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
            Authorization: `Bearer ${mcpToken}`,
            'x-mcp-stateless': '1',
          },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/list',
            params: {},
          }),
        }),
        fetch(mcpUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
            Authorization: `Bearer ${mcpToken}`,
            'x-mcp-stateless': '1',
          },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 2,
            method: 'resources/list',
            params: {},
          }),
        }),
      ]);

      const parseMcpJson = async (resp: Response) => {
        const text = await resp.text();
        if (text.trim().startsWith('event:') || text.includes('\ndata:')) {
          const dataLine = text
            .split('\n')
            .find((l) => l.startsWith('data:'))
            ?.slice(5)
            .trim();
          return dataLine ? JSON.parse(dataLine) : {};
        }
        return JSON.parse(text);
      };

      const toolsJson = await parseMcpJson(toolsRes);
      const resourcesJson = await parseMcpJson(resourcesRes);

      if (!toolsRes.ok) {
        throw new Error(toolsJson?.error?.message || `HTTP ${toolsRes.status}`);
      }

      setDiscovery({
        ok: true,
        tools: toolsJson?.result?.tools ?? [],
        resources: resourcesJson?.result?.resources ?? [],
      });
    } catch (err) {
      setDiscovery({
        ok: false,
        tools: [],
        resources: [],
        error: err instanceof Error ? err.message : 'MCP ping failed.',
      });
    } finally {
      setPinging(false);
    }
  };

  const activeConfigText = clientTab === 'cursor' ? cursorConfigJson : claudeConfigJson;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr(locale, 'mcpConfigTitle')}
      data-testid="mcp-connect-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#161920] border border-white/12 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlugZap className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">
              {tr(locale, 'mcpConfigTitle')}
            </h2>
            <span
              data-testid="mcp-sse-status-badge"
              className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                sseConnected
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              }`}
            >
              {sseConnected ? 'SSE Live Sync ON' : 'SSE Connecting...'}
            </span>
          </div>
          <button
            type="button"
            aria-label="Close MCP modal"
            onClick={onClose}
            className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <p className="text-zinc-300 leading-relaxed">
            {locale === 'ru'
              ? 'Подключите Cursor, Claude Desktop или Windsurf к живому холсту Store Engine 2.0 по официальному протоколу MCP (Streamable HTTP + SSE).'
              : 'Connect Cursor, Claude Desktop, or Windsurf directly to your live Store Engine 2.0 canvas via official Model Context Protocol (Streamable HTTP + SSE).'}
          </p>

          {/* Endpoint + Token */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-[#0D0F13] border border-white/[0.08] space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Project MCP Endpoint
              </div>
              <div className="flex items-center gap-1.5">
                <code
                  data-testid="mcp-endpoint-url"
                  className="flex-1 text-[11px] font-mono text-sky-300 truncate"
                >
                  {mcpUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyText('url', mcpUrl)}
                  className="p-1 rounded bg-white/5 hover:bg-white/10 text-zinc-300"
                  title="Copy URL"
                >
                  {copiedId === 'url' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div className="text-[10px] font-mono text-zinc-500">
                projectId: {projectId}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#0D0F13] border border-white/[0.08] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                  <KeyRound className="w-3 h-3 text-amber-400" />
                  Bearer MCP Token
                </span>
                <button
                  type="button"
                  data-testid="mcp-regenerate-token-btn"
                  onClick={handleRegenerateToken}
                  className="text-[10px] text-zinc-400 hover:text-white flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{locale === 'ru' ? 'Сбросить' : 'Rotate'}</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <code
                  data-testid="mcp-token-value"
                  className="flex-1 text-[11px] font-mono text-emerald-300 truncate"
                >
                  {loading ? 'Loading token...' : mcpToken}
                </code>
                <button
                  type="button"
                  data-testid="mcp-copy-token-btn"
                  disabled={!mcpToken}
                  onClick={() => copyText('token', mcpToken)}
                  className="p-1 rounded bg-white/5 hover:bg-white/10 text-zinc-300"
                  title="Copy Token"
                >
                  {copiedId === 'token' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Client Config JSON */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 bg-[#0D0F13] p-0.5 rounded-md border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setClientTab('cursor')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    clientTab === 'cursor'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Cursor (.cursor/mcp.json)
                </button>
                <button
                  type="button"
                  onClick={() => setClientTab('claude')}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                    clientTab === 'claude'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Claude Desktop
                </button>
              </div>

              <button
                type="button"
                data-testid="mcp-copy-config-btn"
                onClick={() => copyText('config', activeConfigText)}
                className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] text-zinc-200 flex items-center gap-1.5"
              >
                {copiedId === 'config' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'config' ? tr(locale, 'copiedBtn') : tr(locale, 'copyBtn')}</span>
              </button>
            </div>

            <pre
              data-testid="mcp-config-json"
              className="p-3 rounded-lg bg-[#0A0C10] border border-white/[0.08] font-mono text-[11px] text-zinc-200 overflow-x-auto leading-relaxed"
            >
              {activeConfigText}
            </pre>
          </div>

          {/* Live Self-Test Discovery */}
          <div className="p-3 rounded-lg bg-[#0D0F13] border border-white/[0.08] space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-zinc-200">
                <Terminal className="w-3.5 h-3.5 text-sky-400" />
                <span>
                  {locale === 'ru'
                    ? 'Проверка ресурсов и инструментов MCP'
                    : 'MCP Live Capability Discovery'}
                </span>
              </div>
              <button
                type="button"
                data-testid="mcp-ping-btn"
                disabled={pinging || !mcpToken}
                onClick={handlePingMcp}
                className="px-2.5 py-1 rounded bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/40 text-sky-200 text-[11px] font-medium flex items-center gap-1.5 disabled:opacity-50"
              >
                {pinging ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                <span>{locale === 'ru' ? 'Проверить MCP' : 'Ping MCP Server'}</span>
              </button>
            </div>

            {discovery ? (
              discovery.ok ? (
                <div data-testid="mcp-discovery-result" className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                    <div className="text-[10px] font-semibold text-emerald-300 flex items-center gap-1 mb-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Tools ({discovery.tools.length})</span>
                    </div>
                    <ul className="space-y-0.5 font-mono text-[10px] text-zinc-300">
                      {discovery.tools.map((t) => (
                        <li key={t.name}>• {t.name}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-2 rounded bg-white/[0.03] border border-white/[0.06]">
                    <div className="text-[10px] font-semibold text-sky-300 mb-1">
                      Resources ({discovery.resources.length})
                    </div>
                    <ul className="space-y-0.5 font-mono text-[10px] text-zinc-300">
                      {discovery.resources.map((r) => (
                        <li key={r.uri}>• {r.uri}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="text-rose-300 text-[11px]">{discovery.error}</div>
              )
            ) : (
              <div className="grid grid-cols-2 gap-2 text-[10px] text-zinc-400 font-mono">
                <div>Resources: ast, skus, sdk, runtime-logs</div>
                <div>Tools: plugin, sku, tokens, rule, publish</div>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 bg-[#12151B] border-t border-white/[0.08] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs"
          >
            {tr(locale, 'close')}
          </button>
        </div>
      </div>
    </div>
  );
};
