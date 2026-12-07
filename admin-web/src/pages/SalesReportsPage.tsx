import React, { useState } from 'react';
import { Download, FileSpreadsheet, MapPin, TrendingUp } from 'lucide-react';
import { adminApi } from '../api';
import { AdminOverview } from '../types';
import { AdminDateFilter, DateFilterStrip } from '../components/DateFilterStrip';
import { formatINR } from './OverviewAnalyticsPage';

export const SalesReportsPage: React.FC<{
  token: string;
  overview: AdminOverview | null;
  dateFilter: AdminDateFilter;
  onChangeDateFilter: (next: AdminDateFilter) => void;
}> = ({ token, overview, dateFilter, onChangeDateFilter }) => {
  const [exportState, setExportState] = useState('All');
  const [exportStatus, setExportStatus] = useState('all');
  const [dlMsg, setDlMsg] = useState('');

  if (!overview) {
    return <div className="card">Loading Sales Analytics...</div>;
  }

  const {
    kpis,
    stateBreakdown,
    cityBreakdown,
    bestSellingSkus,
    categoryBreakdown,
    distributorMetrics,
    retailerLeaderboard,
  } = overview;

  const retailerMarginGenerated = Math.max(0, kpis.totalMrpValue - kpis.totalRevenue);

  const triggerExport = async (format: 'xlsx' | 'csv') => {
    setDlMsg('');
    try {
      await adminApi.downloadPanIndiaReport(token, format, {
        range: dateFilter.range,
        date: dateFilter.date,
        startDate: dateFilter.startDate,
        endDate: dateFilter.endDate,
        state: exportState,
        status: exportStatus,
      });
      setDlMsg(`Exported Pan-India ${format.toUpperCase()} report successfully.`);
    } catch (e: any) {
      setDlMsg(e.message || 'Export failed');
    }
  };

  return (
    <div className="fade-in">
      {/* Filter & Export Builder */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Sales Analytics & Pan-India Reports</h2>
            <p className="card-sub">
              Revenue metrics, location sales, distributor & retailer scorecards, and Excel/CSV export
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-gold" onClick={() => triggerExport('csv')}>
              <Download size={15} /> Export CSV
            </button>
            <button className="btn btn-primary" onClick={() => triggerExport('xlsx')}>
              <FileSpreadsheet size={15} /> Export Excel Workbook (.xlsx)
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
          <select
            className="select"
            style={{ width: 200 }}
            value={exportState}
            onChange={(e) => setExportState(e.target.value)}
          >
            <option value="All">All Indian States</option>
            {stateBreakdown.map((s) => (
              <option key={s.state} value={s.state}>
                {s.state}
              </option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 190 }}
            value={exportStatus}
            onChange={(e) => setExportStatus(e.target.value)}
          >
            <option value="all">All Order Statuses</option>
            <option value="delivered">Delivered Only</option>
            <option value="pending">Pending Only</option>
            <option value="out_for_delivery">Out for Delivery</option>
          </select>
        </div>

        <DateFilterStrip value={dateFilter} onChange={onChangeDateFilter} />
        {dlMsg && (
          <div style={{ marginTop: 10, fontSize: 12.5, fontWeight: 700, color: '#166548' }}>
            {dlMsg}
          </div>
        )}
      </div>

      {/* Revenue Metrics */}
      <div className="kpi-grid">
        <div className="kpi-card hero">
          <div className="kpi-label">GROSS REVENUE (INCL. GST)</div>
          <div className="kpi-value">{formatINR(kpis.totalRevenue)}</div>
          <div className="kpi-sub">
            Taxable: {formatINR(kpis.taxableSubtotal)} • GST: {formatINR(kpis.gstCollected)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">AVERAGE ORDER VALUE</div>
          <div className="kpi-value" style={{ color: '#6B0F1A' }}>
            {formatINR(kpis.avgOrderValue)}
          </div>
          <div className="kpi-sub">Across {kpis.totalOrders} orders</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">MRP CONSUMER VALUE</div>
          <div className="kpi-value">{formatINR(kpis.totalMrpValue)}</div>
          <div className="kpi-sub">Retailer margin created: {formatINR(retailerMarginGenerated)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">DISTRIBUTOR ACCEPTANCE SLA</div>
          <div className="kpi-value" style={{ color: '#166548' }}>
            {kpis.overallAcceptanceRate}%
          </div>
          <div className="kpi-sub">{kpis.rejectedOrders} rejected orders in period</div>
        </div>
      </div>

      {/* Location Sales Metrics */}
      <div className="panel-grid-2">
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={18} color="#6B0F1A" /> Location Sales Metrics (State & City)
              </h3>
              <p className="card-sub">Pan-India geographic revenue breakdown</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>City / State</th>
                  <th>Orders</th>
                  <th>Packets</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {cityBreakdown.map((c) => (
                  <tr key={`${c.city}-${c.state}`}>
                    <td>
                      <strong>{c.city}</strong>
                      <div style={{ fontSize: 11.5, color: '#8E807B' }}>{c.state}</div>
                    </td>
                    <td>{c.ordersCount}</td>
                    <td>{c.packets.toLocaleString('en-IN')}</td>
                    <td>
                      <strong style={{ color: '#6B0F1A' }}>{formatINR(c.revenue)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Category Revenue Share */}
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TrendingUp size={18} color="#6B0F1A" /> Category Revenue Metrics
              </h3>
              <p className="card-sub">Taxable wholesale contribution by category</p>
            </div>
          </div>
          {categoryBreakdown.map((cat) => {
            const totalCat = Math.max(1, categoryBreakdown.reduce((s, x) => s + x.revenue, 0));
            const share = Math.round((cat.revenue / totalCat) * 100);
            return (
              <div className="bar-row" key={cat.category}>
                <div className="bar-head">
                  <span>
                    {cat.category} ({share}%)
                  </span>
                  <span style={{ color: '#6B0F1A' }}>{formatINR(cat.revenue)}</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${Math.max(8, share)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Best Selling Product Metrics */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Best-Selling Product Metrics</h3>
            <p className="card-sub">Full SKU ranking by revenue, strips, cartons & packet volume</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="luxury-table">
            <thead>
              <tr>
                <th>SKU Code</th>
                <th>Product</th>
                <th>Category</th>
                <th>MRP</th>
                <th>Strips</th>
                <th>Cartons</th>
                <th>Packets</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {bestSellingSkus.map((sku) => (
                <tr key={sku.productId}>
                  <td>{sku.skuCode}</td>
                  <td>
                    <strong>{sku.name}</strong>
                  </td>
                  <td>{sku.category}</td>
                  <td>₹{sku.mrpPerPacket}</td>
                  <td>{sku.strips}</td>
                  <td>{sku.cartons}</td>
                  <td>{sku.packets.toLocaleString('en-IN')}</td>
                  <td>
                    <strong style={{ color: '#6B0F1A' }}>{formatINR(sku.revenue)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Distributor & Retailer Summary Metrics */}
      <div className="panel-grid-2">
        <div className="card" style={{ marginBottom: 0 }}>
          <h3 className="card-title" style={{ marginBottom: 12 }}>Distributor Scorecard</h3>
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Distributor</th>
                  <th>State</th>
                  <th>Accept %</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {distributorMetrics.map((d) => (
                  <tr key={d.id}>
                    <td><strong>{d.shopName}</strong></td>
                    <td>{d.state}</td>
                    <td>{d.acceptanceRate}%</td>
                    <td><strong style={{ color: '#6B0F1A' }}>{formatINR(d.totalRevenue)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <h3 className="card-title" style={{ marginBottom: 12 }}>Retailer Revenue Scorecard</h3>
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Retailer</th>
                  <th>Orders</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {retailerLeaderboard.map((r) => (
                  <tr key={r.id}>
                    <td>#{r.rank}</td>
                    <td><strong>{r.shopName}</strong></td>
                    <td>{r.totalOrders}</td>
                    <td><strong style={{ color: '#6B0F1A' }}>{formatINR(r.totalRevenue)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
