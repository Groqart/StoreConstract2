import React, { useState } from 'react';
import { ArrowRightLeft, Check, Copy, Mail, Send, X } from 'lucide-react';
import { Locale, ProductSku, StoreDocument, StorePlugin } from '../engine/types';
import { tr } from '../i18n/translations';

interface TransferProjectModalProps {
  open: boolean;
  projectId: string;
  doc: StoreDocument;
  catalog: ProductSku[];
  userPlugins: StorePlugin[];
  locale: Locale;
  initialToken?: string;
  onAcceptTransferredWorkspace: (payload: {
    projectId: string;
    doc: StoreDocument;
    catalog: ProductSku[];
    userPlugins: StorePlugin[];
    storeName: string;
  }) => void;
  onClose: () => void;
}

export const TransferProjectModal: React.FC<TransferProjectModalProps> = ({
  open,
  projectId,
  doc,
  catalog,
  userPlugins,
  locale,
  initialToken = '',
  onAcceptTransferredWorkspace,
  onClose,
}) => {
  const [tab, setTab] = useState<'send' | 'accept'>(initialToken ? 'accept' : 'send');
  const [targetEmail, setTargetEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [transferResult, setTransferResult] = useState<{
    token: string;
    targetEmail: string;
    expiresAt: string;
  } | null>(null);
  const [acceptTokenInput, setAcceptTokenInput] = useState(initialToken);
  const [accepting, setAccepting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleSendTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEmail.trim()) return;
    setSending(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetEmail: targetEmail.trim(),
          doc,
          catalog,
          userPlugins,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.transfer?.token) {
        throw new Error(data.error || 'Transfer creation failed');
      }
      setTransferResult({
        token: data.transfer.token,
        targetEmail: data.transfer.targetEmail || data.transfer.toEmail || targetEmail.trim(),
        expiresAt: data.transfer.expiresAt || '',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Transfer error');
    } finally {
      setSending(false);
    }
  };

  const handleAcceptTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptTokenInput.trim()) return;
    setAccepting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/projects/transfer/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: acceptTokenInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.doc) {
        throw new Error(data.error || 'Invalid or expired transfer token');
      }
      onAcceptTransferredWorkspace({
        projectId: data.projectId || projectId,
        doc: data.doc,
        catalog: Array.isArray(data.catalog) ? data.catalog : catalog,
        userPlugins: Array.isArray(data.userPlugins) ? data.userPlugins : [],
        storeName: data.storeName || data.doc.storeName || 'Transferred Store',
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Accept failed');
    } finally {
      setAccepting(false);
    }
  };

  const shareLink = transferResult
    ? `${window.location.origin}/?transferToken=${encodeURIComponent(transferResult.token)}`
    : '';

  const copyShareLink = () => {
    if (!shareLink) return;
    navigator.clipboard.writeText(shareLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr(locale, 'transferProjectTitle')}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#161920] border border-white/15 rounded-xl shadow-2xl overflow-hidden text-zinc-100"
      >
        <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-blue-400" />
            <h2 className="text-xs font-semibold text-white">
              {tr(locale, 'transferProjectTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transfer modal"
            className="p-1 rounded text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 bg-[#0E1014] border border-white/[0.08] rounded-md p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setTab('send');
                setErrorMsg(null);
              }}
              className={`py-1.5 rounded font-medium ${
                tab === 'send' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {locale === 'ru' ? 'Передать клиенту' : 'Send to Client'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('accept');
                setErrorMsg(null);
              }}
              className={`py-1.5 rounded font-medium ${
                tab === 'accept' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {locale === 'ru' ? 'Принять по токену' : 'Accept Transfer'}
            </button>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-200">
              {errorMsg}
            </div>
          )}

          {tab === 'send' ? (
            <form onSubmit={handleSendTransfer} className="space-y-3">
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {locale === 'ru'
                  ? 'Сформируйте безопасный токен передачи: заказчик получит точную копию страниц, дизайна, каталога и настроек проекта.'
                  : 'Create a handover token so your client can accept a complete copy of all pages, blocks, design tokens, and catalog.'}
              </p>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-300 flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-blue-400" />
                  <span>{locale === 'ru' ? 'Email получателя' : 'Recipient Email'}</span>
                </label>
                <input
                  type="email"
                  required
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  placeholder="client@agency.com"
                  className="w-full bg-[#0E1014] border border-white/10 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={sending}
                className="w-full py-2 rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {sending
                    ? locale === 'ru'
                      ? 'Создаём токен...'
                      : 'Creating handover...'
                    : locale === 'ru'
                      ? 'Создать ссылку передачи'
                      : 'Generate Handover Link'}
                </span>
              </button>

              {transferResult && (
                <div className="p-3 rounded-lg bg-[#0E1014] border border-emerald-500/30 space-y-2">
                  <div className="text-[11px] font-semibold text-emerald-300">
                    {locale === 'ru'
                      ? `Готово для ${transferResult.targetEmail}`
                      : `Ready for ${transferResult.targetEmail}`}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400 break-all">
                    Token: <span className="text-white">{transferResult.token}</span>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={shareLink}
                      className="min-w-0 flex-1 bg-black/40 border border-white/10 rounded px-2 py-1 text-[10px] font-mono text-zinc-300"
                    />
                    <button
                      type="button"
                      onClick={copyShareLink}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-white flex items-center gap-1 shrink-0"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copied ? 'OK' : tr(locale, 'copyCodeBtn')}</span>
                    </button>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleAcceptTransfer} className="space-y-3">
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {locale === 'ru'
                  ? 'Вставьте токен передачи, чтобы загрузить переданный проект в своё рабочее пространство.'
                  : 'Paste a project transfer token to load the handed-over storefront into your studio.'}
              </p>
              <input
                type="text"
                required
                value={acceptTokenInput}
                onChange={(e) => setAcceptTokenInput(e.target.value)}
                placeholder="tr_..."
                className="w-full bg-[#0E1014] border border-white/10 rounded-md px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={accepting}
                className="w-full py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {accepting
                  ? locale === 'ru'
                    ? 'Загружаем проект...'
                    : 'Loading project...'
                  : locale === 'ru'
                    ? 'Принять проект'
                    : 'Accept & Open Project'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
