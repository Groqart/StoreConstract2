import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  RefreshCw,
  Search,
  Truck,
  UserPlus,
} from 'lucide-react';
import { Locale, StoreOrder } from '../engine/types';
import { tr } from '../i18n/translations';

interface OrdersPanelProps {
  projectId: string;
  locale: Locale;
  refreshKey?: number;
}

export const OrdersPanel: React.FC<OrdersPanelProps> = ({
  projectId,
  locale,
  refreshKey = 0,
}) => {
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'paid' | 'shipped'>('all');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const data = (await res.json()) as { orders?: StoreOrder[] };
        if (Array.isArray(data.orders)) {
          setOrders(data.orders);
        }
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders, refreshKey]);

  useEffect(() => {
    const onOrderCreated = () => {
      void loadOrders();
    };
    window.addEventListener('store-order-created', onOrderCreated);
    return () => window.removeEventListener('store-order-created', onOrderCreated);
  }, [loadOrders]);

  const handleStatusChange = async (orderId: string, nextStatus: 'new' | 'paid' | 'shipped') => {
    setUpdatingId(orderId);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
    try {
      await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
    } catch {
      // optimistic UI already updated
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.customerName.toLowerCase().includes(q) ||
        (o.email || '').toLowerCase().includes(q) ||
        (o.phone || '').toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const totalRevenue = useMemo(
    () => orders.reduce((acc, o) => acc + (Number(o.totalAmount) || 0), 0),
    [orders],
  );

  const handleExportCsv = () => {
    const headers = [
      'id',
      'type',
      'status',
      'customerName',
      'phone',
      'email',
      'paymentGateway',
      'deliveryMethod',
      'deliveryAddress',
      'totalAmount',
      'createdAt',
    ];
    const rows = filteredOrders.map((o) =>
      [
        o.id,
        o.sourceType || 'order',
        o.status,
        o.customerName,
        o.phone || '',
        o.email || '',
        o.paymentGateway || '',
        o.deliveryMethod || '',
        o.pickupPoint || o.address || '',
        Number(o.totalAmount || 0).toFixed(2),
        o.createdAt,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders-${projectId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusBadgeCls = (st: StoreOrder['status']) => {
    if (st === 'paid') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (st === 'shipped') return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  };

  return (
    <div data-testid="orders-crm-panel" className="h-full flex flex-col bg-[#0D0F13] text-zinc-200">
      {/* Toolbar */}
      <div className="px-3 py-2 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[#12151C]">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-xs font-semibold text-white">
            {tr(locale, 'dockTabOrders')}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-zinc-300">
            {orders.length} · ${totalRevenue.toFixed(2)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center bg-[#0A0C10] border border-white/[0.08] rounded p-0.5 text-[10px]">
            {(['all', 'new', 'paid', 'shipped'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2 py-0.5 rounded font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-blue-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {st === 'all'
                  ? locale === 'ru'
                    ? 'Все'
                    : 'All'
                  : tr(
                      locale,
                      st === 'new'
                        ? 'orderStatusNew'
                        : st === 'paid'
                          ? 'orderStatusPaid'
                          : 'orderStatusShipped',
                    )}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3 h-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={locale === 'ru' ? 'Поиск клиента...' : 'Search customer...'}
              className="w-40 bg-[#0A0C10] border border-white/[0.08] rounded pl-6 pr-2 py-1 text-[11px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={() => void loadOrders()}
            title={locale === 'ru' ? 'Обновить' : 'Refresh'}
            className="px-2 py-1 rounded border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-[11px] text-zinc-300 flex items-center gap-1"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredOrders.length === 0}
            className="px-2 py-1 rounded border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 text-[11px] text-zinc-200 flex items-center gap-1"
          >
            <Download className="w-3 h-3 text-emerald-400" />
            <span>{tr(locale, 'exportCsvBtn')}</span>
          </button>
        </div>
      </div>

      {/* Orders List / Table */}
      <div className="flex-1 overflow-auto">
        {filteredOrders.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center text-zinc-500 gap-2">
            <ClipboardList className="w-6 h-6 text-zinc-600" />
            <p className="text-xs max-w-md">{tr(locale, 'ordersEmpty')}</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="sticky top-0 bg-[#12151C] border-b border-white/[0.08] text-zinc-400 font-medium z-10">
              <tr>
                <th className="py-2 px-3">{locale === 'ru' ? 'Заказ / Заявка' : 'Order / Lead'}</th>
                <th className="py-2 px-3">{locale === 'ru' ? 'Клиент' : 'Customer'}</th>
                <th className="py-2 px-3">{locale === 'ru' ? 'Состав / Детали' : 'Items / Details'}</th>
                <th className="py-2 px-3">{locale === 'ru' ? 'Оплата и доставка' : 'Payment & Delivery'}</th>
                <th className="py-2 px-3 text-right">{locale === 'ru' ? 'Сумма' : 'Total'}</th>
                <th className="py-2 px-3">{locale === 'ru' ? 'Статус' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredOrders.map((order) => (
                <tr
                  key={order.id}
                  data-testid={`crm-order-row-${order.id}`}
                  className="hover:bg-white/[0.03] transition-colors"
                >
                  <td className="py-2 px-3 align-top">
                    <div className="font-mono font-semibold text-zinc-100 flex items-center gap-1.5">
                      {order.sourceType === 'lead' ? (
                        <UserPlus className="w-3 h-3 text-violet-400 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      )}
                      <span>{order.id}</span>
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {new Date(order.createdAt).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </td>
                  <td className="py-2 px-3 align-top">
                    <div className="font-medium text-white">{order.customerName}</div>
                    {order.phone && (
                      <div className="text-[10px] font-mono text-zinc-400">{order.phone}</div>
                    )}
                    {order.email && (
                      <div className="text-[10px] text-zinc-500">{order.email}</div>
                    )}
                  </td>
                  <td className="py-2 px-3 align-top">
                    {order.sourceType === 'lead' ? (
                      <span className="inline-flex px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[10px]">
                        {locale === 'ru' ? 'Заявка с формы' : 'Lead Form Submission'}
                      </span>
                    ) : (order.itemsJson ?? []).length > 0 ? (
                      <div className="space-y-0.5">
                        {(order.itemsJson ?? []).map((item, idx) => (
                          <div key={idx} className="text-[10px] text-zinc-300">
                            {item.quantity}× {item.title} ({item.size})
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-zinc-500">—</span>
                    )}
                  </td>
                  <td className="py-2 px-3 align-top">
                    <div className="flex flex-wrap gap-1">
                      {order.paymentGateway && (
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-200 text-[10px] font-mono uppercase">
                          {order.paymentGateway}
                        </span>
                      )}
                      {order.deliveryMethod && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10px] font-mono uppercase">
                          <Truck className="w-2.5 h-2.5" />
                          {order.deliveryMethod}
                        </span>
                      )}
                    </div>
                    {(order.pickupPoint || order.address) && (
                      <div className="text-[10px] text-zinc-400 mt-0.5 truncate max-w-[200px]">
                        {order.pickupPoint || order.address}
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-3 align-top text-right font-mono font-bold text-white tabular-nums">
                    ${Number(order.totalAmount || 0).toFixed(2)}
                  </td>
                  <td className="py-2 px-3 align-top">
                    <select
                      aria-label={`Order status for ${order.id}`}
                      data-testid={`crm-order-status-${order.id}`}
                      value={order.status}
                      disabled={updatingId === order.id}
                      onChange={(e) =>
                        void handleStatusChange(
                          order.id,
                          e.target.value as 'new' | 'paid' | 'shipped',
                        )
                      }
                      className={`px-2 py-1 rounded border text-[10px] font-semibold focus:outline-none ${statusBadgeCls(order.status)} bg-[#0D0F13]`}
                    >
                      <option value="new">{tr(locale, 'orderStatusNew')}</option>
                      <option value="paid">{tr(locale, 'orderStatusPaid')}</option>
                      <option value="shipped">{tr(locale, 'orderStatusShipped')}</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
