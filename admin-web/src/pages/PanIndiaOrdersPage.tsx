import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Download, FileText, Search } from 'lucide-react';
import { adminApi } from '../api';
import { AdminOrder } from '../types';
import { AdminDateFilter, DateFilterStrip } from '../components/DateFilterStrip';
import { formatINR } from './OverviewAnalyticsPage';

const STATUS_OPTIONS = [
  { key: 'all', label: 'All Statuses' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'rejected', label: 'Rejected' },
];

export const PanIndiaOrdersPage: React.FC<{ token: string }> = ({ token }) => {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [status, setStatus] = useState('all');
  const [stateFilter, setStateFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [dateFilter, setDateFilter] = useState<AdminDateFilter>({
    range: 'all',
    date: '',
    startDate: '',
    endDate: '',
  });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getOrders(token, {
        status,
        state: stateFilter,
        search,
        sort,
        range: dateFilter.range,
        date: dateFilter.range === 'specific' ? dateFilter.date : '',
        startDate: dateFilter.range === 'custom' ? dateFilter.startDate : '',
        endDate: dateFilter.range === 'custom' ? dateFilter.endDate : '',
      });
      setOrders(res.orders);
      setStates(res.availableStates || []);
    } finally {
      setLoading(false);
    }
  }, [token, status, stateFilter, search, sort, dateFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const totalShownValue = orders
    .filter((o) => !['rejected', 'cancelled'].includes(o.status))
    .reduce((s, o) => s + o.grandTotal, 0);

  return (
    <div className="fade-in">
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">All Orders Across India</h2>
            <p className="card-sub">
              Showing {orders.length} orders • Filtered Trade Value:{' '}
              <strong style={{ color: '#6B0F1A' }}>{formatINR(totalShownValue)}</strong>
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn btn-gold"
              onClick={() =>
                adminApi.downloadPanIndiaReport(token, 'csv', {
                  range: dateFilter.range,
                  date: dateFilter.date,
                  startDate: dateFilter.startDate,
                  endDate: dateFilter.endDate,
                  status,
                  state: stateFilter,
                })
              }
            >
              <Download size={15} /> CSV
            </button>
            <button
              className="btn btn-primary"
              onClick={() =>
                adminApi.downloadPanIndiaReport(token, 'xlsx', {
                  range: dateFilter.range,
                  date: dateFilter.date,
                  startDate: dateFilter.startDate,
                  endDate: dateFilter.endDate,
                  status,
                  state: stateFilter,
                })
              }
            >
              <Download size={15} /> Excel (.xlsx)
            </button>
          </div>
        </div>

        {/* Search, State, Sort */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              color="#8E807B"
              style={{ position: 'absolute', left: 11, top: 11 }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search order #, retailer, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="All">All States ({states.length})</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="amount_desc">Sort: Highest Amount</option>
          </select>
        </div>

        {/* Status Pills */}
        <div className="pill-row" style={{ marginBottom: 12 }}>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              className={`pill ${status === opt.key ? 'active' : ''}`}
              onClick={() => setStatus(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <DateFilterStrip value={dateFilter} onChange={setDateFilter} />
      </div>

      {/* Orders Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#8E807B' }}>
            Loading Pan-India Orders...
          </div>
        ) : orders.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#8E807B' }}>
            No orders matched the selected filters.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Date</th>
                  <th>Retailer</th>
                  <th>Distributor</th>
                  <th>State / City</th>
                  <th>Volume</th>
                  <th>Grand Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((ord) => {
                  const open = expandedId === ord.id;
                  return (
                    <React.Fragment key={ord.id}>
                      <tr>
                        <td>
                          <strong style={{ color: '#6B0F1A' }}>{ord.orderNumber}</strong>
                        </td>
                        <td style={{ fontSize: 12, color: '#5C4F4B' }}>
                          {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td>
                          <strong>{ord.retailerName}</strong>
                          <div style={{ fontSize: 11.5, color: '#8E807B' }}>
                            GST: {ord.retailerGstin || 'N/A'}
                          </div>
                        </td>
                        <td>{ord.distributorName}</td>
                        <td>
                          <strong>{ord.state}</strong>
                          <div style={{ fontSize: 11.5, color: '#8E807B' }}>
                            {ord.shippingAddress?.city}
                          </div>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {ord.totalStrips}S • {ord.totalPieces || 0}P
                          <div style={{ fontSize: 11, color: '#8E807B' }}>
                            {ord.totalPackets} pkts
                          </div>
                        </td>
                        <td>
                          <strong>{formatINR(ord.grandTotal)}</strong>
                        </td>
                        <td>
                          <span className={`badge badge-${ord.status}`}>
                            {ord.status.replace(/_/g, ' ').toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              className="btn btn-gold"
                              style={{ padding: '6px 10px', fontSize: 11.5 }}
                              onClick={() =>
                                adminApi.downloadInvoicePdf(token, ord.id, ord.orderNumber)
                              }
                            >
                              <FileText size={13} /> PDF
                            </button>
                            <button
                              className="btn btn-ghost"
                              style={{ padding: '6px 9px' }}
                              onClick={() => setExpandedId(open ? null : ord.id)}
                            >
                              {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={9} style={{ background: '#FAF7F2', padding: 16 }}>
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                                gap: 16,
                              }}
                            >
                              <div>
                                <div className="field-label">Shipping Destination</div>
                                <div style={{ fontSize: 13 }}>
                                  <strong>{ord.shippingAddress?.label}</strong>
                                  <div>
                                    {ord.shippingAddress?.line1}, {ord.shippingAddress?.city} -{' '}
                                    {ord.shippingAddress?.pincode}
                                  </div>
                                  <div style={{ color: '#8E807B', marginTop: 4 }}>
                                    Payment: {ord.paymentMethod}
                                  </div>
                                </div>
                              </div>
                              <div>
                                <div className="field-label">Itemized SKUs</div>
                                {ord.items.map((it) => (
                                  <div
                                    key={it.productId}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      fontSize: 12.5,
                                      padding: '3px 0',
                                    }}
                                  >
                                    <span>
                                      {it.name} (₹{it.mrpPerPacket}) — {it.qty}{' '}
                                      {it.uom === 'pieces'
                                        ? it.qty === 1
                                          ? 'Piece'
                                          : 'Pieces'
                                        : it.qty === 1
                                          ? 'Strip'
                                          : 'Strips'}
                                    </span>
                                    <strong>{formatINR(it.lineSubtotal)}</strong>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
