import React from 'react';
import { Award, MapPin, Package, TrendingUp, Users } from 'lucide-react';
import { AdminOverview } from '../types';
import { AdminDateFilter, DateFilterStrip } from '../components/DateFilterStrip';

export function formatINR(val: number) {
  return `₹${Math.round(val || 0).toLocaleString('en-IN')}`;
}

export const OverviewAnalyticsPage: React.FC<{
  overview: AdminOverview | null;
  loading: boolean;
  dateFilter: AdminDateFilter;
  onChangeDateFilter: (next: AdminDateFilter) => void;
  onNavigate: (tab: string) => void;
}> = ({ overview, loading, dateFilter, onChangeDateFilter, onNavigate }) => {
  if (loading || !overview) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: 48 }}>
        Loading Pan-India Analytics...
      </div>
    );
  }

  const {
    kpis,
    stateBreakdown,
    cityBreakdown = [],
    distributorCityReport = [],
    bestSellingSkus,
    mrpBreakdown,
    dailyTrend,
    distributorMetrics,
    retailerLeaderboard,
  } = overview;

  const maxStateRev = Math.max(1, ...stateBreakdown.map((s) => s.revenue));
  const maxCityRev = Math.max(1, ...cityBreakdown.map((c) => c.revenue));
  const maxSkuRev = Math.max(1, ...bestSellingSkus.map((s) => s.revenue));
  const maxTrendRev = Math.max(1, ...dailyTrend.map((d) => d.revenue));

  return (
    <div className="fade-in">
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="card-title">Pan-India Executive Control Tower</h2>
            <p className="card-sub">
              Real-time revenue, state-wise demand, distributor acceptance & SKU velocity
            </p>
          </div>
          <span className="badge badge-delivered">
            Acceptance Rate: {kpis.overallAcceptanceRate}%
          </span>
        </div>
        <DateFilterStrip value={dateFilter} onChange={onChangeDateFilter} />
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card hero">
          <div className="kpi-label">PAN-INDIA TRADE REVENUE</div>
          <div className="kpi-value">{formatINR(kpis.totalRevenue)}</div>
          <div className="kpi-sub">
            Delivered: {formatINR(kpis.deliveredRevenue)} • AOV {formatINR(kpis.avgOrderValue)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">TOTAL ORDERS ACROSS INDIA</div>
          <div className="kpi-value" style={{ color: '#6B0F1A' }}>
            {kpis.totalOrders}
          </div>
          <div className="kpi-sub">
            {kpis.deliveredOrders} delivered • {kpis.pendingOrders} pending • {kpis.inTransitOrders}{' '}
            active
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">VOLUME DISPATCHED</div>
          <div className="kpi-value">{kpis.totalPackets.toLocaleString('en-IN')} pkts</div>
          <div className="kpi-sub">
            {kpis.totalStrips} Strips • {kpis.totalPieces || 0} Pieces
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">ACTIVE NETWORK</div>
          <div className="kpi-value">
            {kpis.totalDistributors} Dist • {kpis.totalRetailers} Ret
          </div>
          <div className="kpi-sub">
            {kpis.totalProducts} SKUs across 4 Packs
          </div>
        </div>
      </div>

      {/* State-wise Revenue & Best Selling SKUs */}
      <div className="panel-grid-2">
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={18} color="#6B0F1A" /> State-Wise Revenue
              </h3>
              <p className="card-sub">Sales distribution across Indian states</p>
            </div>
            <button className="btn btn-ghost" onClick={() => onNavigate('orders')}>
              All Orders →
            </button>
          </div>
          {stateBreakdown.length === 0 ? (
            <p className="card-sub">No orders in selected period.</p>
          ) : (
            stateBreakdown.map((st) => {
              const pct = Math.max(8, Math.round((st.revenue / maxStateRev) * 100));
              return (
                <div className="bar-row" key={st.state}>
                  <div className="bar-head">
                    <span>
                      {st.state}{' '}
                      <span style={{ color: '#8E807B', fontWeight: 500, fontSize: 12 }}>
                        ({st.ordersCount} orders • {st.retailersCount} retailers)
                      </span>
                    </span>
                    <span style={{ color: '#6B0F1A' }}>{formatINR(st.revenue)}</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Package size={18} color="#6B0F1A" /> Best-Selling SKUs & Revenue
              </h3>
              <p className="card-sub">Highest-grossing KBZ namkeen packets</p>
            </div>
            <button className="btn btn-ghost" onClick={() => onNavigate('products')}>
              Manage SKUs →
            </button>
          </div>
          {bestSellingSkus.slice(0, 6).map((sku) => {
            const pct = Math.max(8, Math.round((sku.revenue / maxSkuRev) * 100));
            return (
              <div className="bar-row" key={sku.productId}>
                <div className="bar-head">
                  <span>
                    {sku.name} (₹{sku.mrpPerPacket}){' '}
                    <span style={{ color: '#8E807B', fontWeight: 500, fontSize: 12 }}>
                      • {sku.uom === 'pieces' ? `${sku.pieces || sku.units} Pcs` : `${sku.strips} Str`}
                    </span>
                  </span>
                  <span style={{ color: '#6B0F1A' }}>{formatINR(sku.revenue)}</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily Revenue Trend & MRP Breakdown */}
      <div className="panel-grid-2" style={{ marginTop: 20 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TrendingUp size={18} color="#6B0F1A" /> Revenue Trajectory
              </h3>
              <p className="card-sub">Order value trend across active trading days</p>
            </div>
          </div>
          {dailyTrend.length === 0 ? (
            <p className="card-sub">No daily sales data in range.</p>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                gap: 10,
                height: 170,
                paddingTop: 18,
                overflowX: 'auto',
              }}
            >
              {dailyTrend.map((d) => {
                const h = Math.max(14, Math.round((d.revenue / maxTrendRev) * 120));
                return (
                  <div
                    key={d.date}
                    style={{
                      flex: 1,
                      minWidth: 44,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                    }}
                    title={`${d.label}: ${formatINR(d.revenue)} (${d.orders} orders)`}
                  >
                    <span style={{ fontSize: 10, fontWeight: 800, color: '#6B0F1A' }}>
                      {formatINR(d.revenue)}
                    </span>
                    <div
                      style={{
                        width: '100%',
                        maxWidth: 34,
                        height: h,
                        borderRadius: '8px 8px 4px 4px',
                        background: 'linear-gradient(180deg, #C9A227 0%, #6B0F1A 100%)',
                      }}
                    />
                    <span style={{ fontSize: 10.5, color: '#5C4F4B', fontWeight: 600 }}>
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">Pack Tier &amp; MRP Revenue Split</h3>
              <p className="card-sub">₹5 Pack, ₹10 Pack, Family Pack &amp; Sweets performance</p>
            </div>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: 12,
            }}
          >
            {mrpBreakdown.map((m) => (
              <div
                key={m.tier || m.label}
                style={{
                  background: '#FAF7F2',
                  border: '1px solid #E7D59C',
                  borderRadius: 14,
                  padding: 14,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 800, color: '#6B0F1A' }}>{m.label}</div>
                <div style={{ fontSize: 20, fontWeight: 900, marginTop: 4 }}>
                  {formatINR(m.revenue)}
                </div>
                <div style={{ fontSize: 11.5, color: '#8E807B', marginTop: 3 }}>
                  {m.packets.toLocaleString('en-IN')} packets sold
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Distributors & Top Retailers Snapshot */}
      <div className="panel-grid-2" style={{ marginTop: 20 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} color="#6B0F1A" /> Top Distributors
              </h3>
              <p className="card-sub">Revenue & order acceptance rate</p>
            </div>
            <button className="btn btn-ghost" onClick={() => onNavigate('network')}>
              View All →
            </button>
          </div>
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Agency</th>
                  <th>State</th>
                  <th>Accept %</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {distributorMetrics.slice(0, 5).map((d) => (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.shopName}</strong>
                    </td>
                    <td>{d.state}</td>
                    <td>
                      <span className="badge badge-delivered">{d.acceptanceRate}%</span>
                    </td>
                    <td>
                      <strong style={{ color: '#6B0F1A' }}>{formatINR(d.totalRevenue)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Award size={18} color="#C9A227" /> Top Revenue Retailers
              </h3>
              <p className="card-sub">Pan-India retailer leaderboard</p>
            </div>
            <button className="btn btn-ghost" onClick={() => onNavigate('network')}>
              Leaderboard →
            </button>
          </div>
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Retailer</th>
                  <th>City / State</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {retailerLeaderboard.slice(0, 5).map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className={`rank-medal ${r.rank <= 3 ? `rank-${r.rank}` : 'rank-other'}`}>
                        #{r.rank}
                      </span>
                    </td>
                    <td>
                      <strong>{r.shopName}</strong>
                    </td>
                    <td>
                      {r.city}, {r.state}
                    </td>
                    <td>
                      <strong style={{ color: '#6B0F1A' }}>{formatINR(r.totalRevenue)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Added Cities Analytics & Distributor City-Wise Report */}
      <div className="panel-grid-2" style={{ marginTop: 20 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={18} color="#6B0F1A" /> Added Cities Performance
              </h3>
              <p className="card-sub">Analytics strictly from Super Admin added cities</p>
            </div>
            <button className="btn btn-ghost" onClick={() => onNavigate('cities')}>
              Manage Cities →
            </button>
          </div>
          {cityBreakdown.map((c) => {
            const pct = Math.max(6, Math.round((c.revenue / maxCityRev) * 100));
            return (
              <div className="bar-row" key={c.city}>
                <div className="bar-head">
                  <span>
                    {c.city} ({c.state}){' '}
                    <span style={{ color: '#8E807B', fontWeight: 500, fontSize: 12 }}>
                      • {c.ordersCount} orders • {c.retailersCount ?? 0} retailers
                    </span>
                  </span>
                  <span style={{ color: '#6B0F1A' }}>{formatINR(c.revenue)}</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">Distributor City-Wise Report</h3>
              <p className="card-sub">Coverage & acceptance across added cities only</p>
            </div>
            <button className="btn btn-ghost" onClick={() => onNavigate('reports')}>
              Full Report →
            </button>
          </div>
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>City</th>
                  <th>Distributor</th>
                  <th>Accept %</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {distributorCityReport.map((dc, idx) => (
                  <tr key={`${dc.city}-${dc.distributorId || idx}`}>
                    <td>
                      <strong>{dc.city}</strong>
                      <div style={{ fontSize: 11, color: '#8E807B' }}>{dc.state}</div>
                    </td>
                    <td>
                      <strong>{dc.distributorName}</strong>
                      {dc.distributorCode ? (
                        <div style={{ fontSize: 11, color: '#8E807B' }}>ID: {dc.distributorCode}</div>
                      ) : null}
                    </td>
                    <td>
                      <span className="badge badge-delivered">{dc.acceptanceRate}%</span>
                    </td>
                    <td>
                      <strong style={{ color: '#6B0F1A' }}>{formatINR(dc.revenue)}</strong>
                    </td>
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
