import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, HelpCircle, MapPin, TrendingUp } from 'lucide-react';
import { adminApi } from '../api';
import { AdminOverview } from '../types';
import { AdminDateFilter, DateFilterStrip } from '../components/DateFilterStrip';
import { formatINR } from './OverviewAnalyticsPage';

const CalcHelpToggle: React.FC<{
  id: string;
  openId: string | null;
  onToggle: (id: string) => void;
  title?: string;
}> = ({ id, openId, onToggle, title = 'How is this calculated?' }) => (
  <button
    type="button"
    className="info-tip-btn"
    title={title}
    aria-label={title}
    onClick={() => onToggle(openId === id ? '' : id)}
  >
    <HelpCircle size={13} />
  </button>
);

export const SalesReportsPage: React.FC<{
  token: string;
  overview: AdminOverview | null;
  dateFilter: AdminDateFilter;
  onChangeDateFilter: (next: AdminDateFilter) => void;
}> = ({ token, overview, dateFilter, onChangeDateFilter }) => {
  const [exportState, setExportState] = useState('All');
  const [exportStatus, setExportStatus] = useState('all');
  const [filteredOverview, setFilteredOverview] = useState<
    (AdminOverview & { availableStates?: string[] }) | null
  >(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [openHelpId, setOpenHelpId] = useState<string | null>(null);
  const [dlMsg, setDlMsg] = useState('');

  useEffect(() => {
    if (exportState === 'All' && exportStatus === 'all') {
      setFilteredOverview(null);
      return;
    }
    let active = true;
    setLoadingReport(true);
    adminApi
      .getOverview(token, {
        range: dateFilter.range,
        date: dateFilter.range === 'specific' ? dateFilter.date : '',
        startDate: dateFilter.range === 'custom' ? dateFilter.startDate : '',
        endDate: dateFilter.range === 'custom' ? dateFilter.endDate : '',
        state: exportState,
        status: exportStatus,
      })
      .then((res) => {
        if (active) setFilteredOverview(res);
      })
      .catch(() => {
        if (active) setFilteredOverview(null);
      })
      .finally(() => {
        if (active) setLoadingReport(false);
      });
    return () => {
      active = false;
    };
  }, [token, exportState, exportStatus, dateFilter]);

  const activeData =
    exportState === 'All' && exportStatus === 'all' ? overview : filteredOverview || overview;

  if (!activeData) {
    return <div className="card">Loading Sales Analytics...</div>;
  }

  const stateOptions =
    (overview as any)?.availableStates ||
    overview?.stateBreakdown?.map((s) => s.state) ||
    [];

  const {
    kpis,
    stateBreakdown,
    cityBreakdown,
    distributorCityReport = [],
    bestSellingSkus,
    mrpBreakdown,
    distributorMetrics,
    retailerLeaderboard,
  } = activeData;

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
            {stateOptions.map((st: string) => (
              <option key={st} value={st}>
                {st}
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
            <option value="accepted">Accepted Only</option>
            <option value="out_for_delivery">Out for Delivery</option>
            <option value="rejected">Rejected Only</option>
          </select>
          {loadingReport && (
            <span style={{ alignSelf: 'center', fontSize: 12, color: '#8E807B', fontWeight: 700 }}>
              Updating analytics...
            </span>
          )}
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
          <div className="kpi-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>GROSS REVENUE (INCL. GST)</span>
            <CalcHelpToggle id="kpi-gross" openId={openHelpId} onToggle={setOpenHelpId} />
          </div>
          <div className="kpi-value">{formatINR(kpis.totalRevenue)}</div>
          <div className="kpi-sub">
            All Prices Inclusive of GST • Delivered: {formatINR(kpis.deliveredRevenue)}
          </div>
          {openHelpId === 'kpi-gross' && (
            <div className="info-popover" style={{ color: '#231B19' }}>
              <strong>Calculation:</strong> Sum of GST-inclusive <code>grandTotal</code> across valid orders (Pending, Accepted, Out for Delivery, Delivered). <strong>Rejected</strong> and <strong>Cancelled</strong> orders are excluded.
            </div>
          )}
        </div>
        <div className="kpi-card">
          <div className="kpi-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>AVERAGE ORDER VALUE</span>
            <CalcHelpToggle id="kpi-aov" openId={openHelpId} onToggle={setOpenHelpId} />
          </div>
          <div className="kpi-value" style={{ color: '#6B0F1A' }}>
            {formatINR(kpis.avgOrderValue)}
          </div>
          <div className="kpi-sub">Across {kpis.totalOrders} total orders</div>
          {openHelpId === 'kpi-aov' && (
            <div className="info-popover">
              <strong>Calculation:</strong> Gross Revenue ÷ Valid (non-rejected, non-cancelled) order count.
            </div>
          )}
        </div>
        <div className="kpi-card">
          <div className="kpi-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>MRP CONSUMER VALUE</span>
            <CalcHelpToggle id="kpi-mrp" openId={openHelpId} onToggle={setOpenHelpId} />
          </div>
          <div className="kpi-value">{formatINR(kpis.totalMrpValue)}</div>
          <div className="kpi-sub">Retailer margin created: {formatINR(retailerMarginGenerated)}</div>
          {openHelpId === 'kpi-mrp' && (
            <div className="info-popover">
              <strong>Calculation:</strong> Sum of retail MRP across valid orders. Margin = MRP Value − Gross Wholesale Revenue.
            </div>
          )}
        </div>
        <div className="kpi-card">
          <div className="kpi-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>DISTRIBUTOR ACCEPTANCE SLA</span>
            <CalcHelpToggle id="kpi-sla" openId={openHelpId} onToggle={setOpenHelpId} />
          </div>
          <div className="kpi-value" style={{ color: '#166548' }}>
            {kpis.overallAcceptanceRate}%
          </div>
          <div className="kpi-sub">{kpis.rejectedOrders} rejected orders in period</div>
          {openHelpId === 'kpi-sla' && (
            <div className="info-popover">
              <strong>Calculation:</strong> Accepted Orders ÷ (Accepted + Rejected) × 100%. Pending &amp; Cancelled orders are excluded.
            </div>
          )}
        </div>
      </div>

      {/* Location Sales Metrics */}
      <div className="panel-grid-2">
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={18} color="#6B0F1A" /> Added Cities Sales Metrics{' '}
                <CalcHelpToggle id="cities-metrics" openId={openHelpId} onToggle={setOpenHelpId} />
              </h3>
              <p className="card-sub">Revenue strictly from Super Admin added cities</p>
            </div>
          </div>
          {openHelpId === 'cities-metrics' && (
            <div className="info-popover">
              <strong>Calculation:</strong> Counts strictly <strong>valid orders</strong> (excludes Rejected and Cancelled) whose delivery city matches a Super Admin Added City.
            </div>
          )}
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

        {/* Pack Revenue Share */}
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TrendingUp size={18} color="#6B0F1A" /> Pack Revenue Metrics
              </h3>
              <p className="card-sub">GST-inclusive wholesale contribution by pack</p>
            </div>
          </div>
          {mrpBreakdown.map((pack) => {
            const totalPack = Math.max(1, mrpBreakdown.reduce((s, x) => s + x.revenue, 0));
            const share = Math.round((pack.revenue / totalPack) * 100);
            return (
              <div className="bar-row" key={pack.tier || pack.label}>
                <div className="bar-head">
                  <span>
                    {pack.label} ({share}%)
                  </span>
                  <span style={{ color: '#6B0F1A' }}>{formatINR(pack.revenue)}</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${Math.max(8, share)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Distributor City-Wise Report (Added Cities Only) */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              Distributor City-Wise Report (Added Cities Only){' '}
              <CalcHelpToggle id="dist-city" openId={openHelpId} onToggle={setOpenHelpId} />
            </h3>
            <p className="card-sub">
              Distributor coverage, acceptance rate, fulfillment &amp; revenue across Super Admin added
              cities
            </p>
          </div>
        </div>
        {openHelpId === 'dist-city' && (
          <div className="info-popover">
            <strong>Calculation:</strong> Orders &amp; City Revenue count <strong>valid orders</strong> (excluding Rejected &amp; Cancelled), matching Added Cities Sales Metrics. Acceptance % = Accepted ÷ (Accepted + Rejected). Fulfillment % = Delivered ÷ Accepted.
          </div>
        )}
        <div className="table-wrap">
          <table className="luxury-table">
            <thead>
              <tr>
                <th>City / State</th>
                <th>Distributor (8-Digit ID)</th>
                <th>Retailers</th>
                <th>Orders</th>
                <th>Acceptance %</th>
                <th>Fulfillment %</th>
                <th>City Revenue</th>
              </tr>
            </thead>
            <tbody>
              {distributorCityReport.map((row, idx) => (
                <tr key={`${row.city}-${row.distributorId || idx}`}>
                  <td>
                    <strong>{row.city}</strong>
                    <div style={{ fontSize: 11.5, color: '#8E807B' }}>{row.state}</div>
                  </td>
                  <td>
                    <strong>{row.distributorName}</strong>
                    {row.distributorCode ? (
                      <div style={{ fontSize: 11, color: '#8E807B' }}>
                        ID: {row.distributorCode} • {row.phone}
                      </div>
                    ) : null}
                  </td>
                  <td>{row.retailersCount}</td>
                  <td>
                    {row.ordersCount} ({row.deliveredCount} del)
                  </td>
                  <td>
                    <span className="badge badge-delivered">{row.acceptanceRate}%</span>
                  </td>
                  <td>
                    <span className="badge badge-accepted">{row.fulfillmentRate}%</span>
                  </td>
                  <td>
                    <strong style={{ color: '#6B0F1A' }}>{formatINR(row.revenue)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Best Selling Product Metrics */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              Best-Selling Product Metrics{' '}
              <CalcHelpToggle id="best-skus" openId={openHelpId} onToggle={setOpenHelpId} />
            </h3>
            <p className="card-sub">Full SKU ranking by revenue, strips, pieces & packet volume</p>
          </div>
        </div>
        {openHelpId === 'best-skus' && (
          <div className="info-popover">
            <strong>Calculation:</strong> Totals itemized SKU Strips, Pieces, Packets, and Revenue across valid (non-rejected, non-cancelled) orders in the active filter scope.
          </div>
        )}
        <div className="table-wrap">
          <table className="luxury-table">
            <thead>
              <tr>
                <th>SKU Code</th>
                <th>Product</th>
                <th>Pack / MRP</th>
                <th>UOM</th>
                <th>Strips</th>
                <th>Pieces</th>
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
                  <td>
                    {sku.packTier || `₹${sku.mrpPerPacket}`}
                    <div style={{ fontSize: 11, color: '#8E807B' }}>MRP ₹{sku.mrpPerPacket}</div>
                  </td>
                  <td style={{ textTransform: 'capitalize' }}>{sku.uom || 'strips'}</td>
                  <td>{sku.strips ?? 0}</td>
                  <td>{sku.pieces ?? 0}</td>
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
          <h3 className="card-title" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            Retailer Revenue Scorecard{' '}
            <CalcHelpToggle id="ret-scorecard" openId={openHelpId} onToggle={setOpenHelpId} />
          </h3>
          {openHelpId === 'ret-scorecard' && (
            <div className="info-popover">
              <strong>Calculation:</strong> Both <strong>Orders</strong> and <strong>Revenue</strong> strictly count valid orders only (Rejected and Cancelled orders are excluded).
            </div>
          )}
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
