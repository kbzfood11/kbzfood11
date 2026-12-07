import React, { useState } from 'react';
import { Award, Building2, CheckCircle2, Store } from 'lucide-react';
import { adminApi } from '../api';
import { DistributorMetric, RetailerLeaderboardItem } from '../types';
import { formatINR } from './OverviewAnalyticsPage';

export const DistributorsRetailersPage: React.FC<{
  token: string;
  distributors: DistributorMetric[];
  retailers: RetailerLeaderboardItem[];
  onRefresh: () => Promise<void>;
}> = ({ token, distributors, retailers, onRefresh }) => {
  const [subTab, setSubTab] = useState<'distributors' | 'retailers'>('retailers');
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const filteredDist = distributors.filter(
    (d) =>
      !search.trim() ||
      d.shopName.toLowerCase().includes(search.toLowerCase()) ||
      d.state.toLowerCase().includes(search.toLowerCase()) ||
      d.zone.toLowerCase().includes(search.toLowerCase())
  );

  const filteredRet = retailers.filter(
    (r) =>
      !search.trim() ||
      r.shopName.toLowerCase().includes(search.toLowerCase()) ||
      r.state.toLowerCase().includes(search.toLowerCase()) ||
      r.city.toLowerCase().includes(search.toLowerCase())
  );

  const handleReassign = async (retailerId: string, distributorId: string) => {
    setAssigningId(retailerId);
    try {
      await adminApi.reassignRetailerDistributor(token, retailerId, distributorId);
      await onRefresh();
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <div className="fade-in">
      <div className="card">
        <div className="card-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="card-title">Distributors & Retailers Network</h2>
            <p className="card-sub">
              Acceptance rates, regional distributor revenue & Top Revenue Retailers Leaderboard
            </p>
          </div>
          <div className="pill-row">
            <button
              className={`pill ${subTab === 'retailers' ? 'active' : ''}`}
              onClick={() => setSubTab('retailers')}
            >
              <Store size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Retailer Leaderboard ({retailers.length})
            </button>
            <button
              className={`pill ${subTab === 'distributors' ? 'active' : ''}`}
              onClick={() => setSubTab('distributors')}
            >
              <Building2 size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Distributors ({distributors.length})
            </button>
          </div>
        </div>

        <input
          className="input"
          style={{ maxWidth: 360 }}
          placeholder="Filter by agency, shop, city, or state..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {subTab === 'distributors' ? (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Distributor Agency</th>
                  <th>State & Zone</th>
                  <th>Assigned Retailers</th>
                  <th>Orders</th>
                  <th>Acceptance Rate</th>
                  <th>Fulfillment Rate</th>
                  <th>Delivered Rev</th>
                  <th>Total Revenue</th>
                </tr>
              </thead>
              <tbody>
                {filteredDist.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.shopName}</strong>
                      <div style={{ fontSize: 11.5, color: '#8E807B' }}>
                        {d.ownerName} • {d.phone}
                      </div>
                      <div style={{ fontSize: 11, color: '#8E807B' }}>GST: {d.gstin}</div>
                    </td>
                    <td>
                      <strong>{d.state}</strong>
                      <div style={{ fontSize: 11.5, color: '#8E807B' }}>{d.zone}</div>
                    </td>
                    <td>
                      <strong>{d.assignedRetailersCount}</strong>
                    </td>
                    <td>
                      <strong>{d.totalOrders}</strong>
                      <div style={{ fontSize: 11, color: '#8E807B' }}>
                        {d.pendingCount} pend • {d.rejectedCount} rej
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          d.acceptanceRate >= 85 ? 'badge-delivered' : 'badge-pending'
                        }`}
                      >
                        <CheckCircle2 size={12} /> {d.acceptanceRate}%
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-accepted">{d.fulfillmentRate}%</span>
                    </td>
                    <td>{formatINR(d.deliveredRevenue)}</td>
                    <td>
                      <strong style={{ color: '#6B0F1A', fontSize: 14 }}>
                        {formatINR(d.totalRevenue)}
                      </strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Top 3 Leaderboard Podium */}
          <div className="kpi-grid" style={{ marginBottom: 20 }}>
            {filteredRet.slice(0, 3).map((r) => (
              <div
                key={r.id}
                className={`kpi-card ${r.rank === 1 ? 'hero' : ''}`}
                style={{ position: 'relative' }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span className={`rank-medal rank-${r.rank}`}>#{r.rank}</span>
                  <Award size={20} color={r.rank === 1 ? '#E3BE4B' : '#C9A227'} />
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 10 }}>{r.shopName}</div>
                <div
                  style={{
                    fontSize: 12,
                    color: r.rank === 1 ? '#F6E7B4' : '#8E807B',
                    marginTop: 2,
                  }}
                >
                  {r.city}, {r.state} • {r.totalOrders} orders
                </div>
                <div style={{ fontSize: 22, fontWeight: 900, marginTop: 10 }}>
                  {formatINR(r.totalRevenue)}
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: r.rank === 1 ? '#EFE2DF' : '#5C4F4B',
                    marginTop: 4,
                  }}
                >
                  {r.totalPackets.toLocaleString('en-IN')} pkts • AOV {formatINR(r.avgOrderValue)}
                </div>
              </div>
            ))}
          </div>

          {/* Full Retailer Leaderboard Table */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-wrap">
              <table className="luxury-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Retailer</th>
                    <th>Location</th>
                    <th>Assigned Distributor</th>
                    <th>Orders</th>
                    <th>Packets</th>
                    <th>Avg Order</th>
                    <th>Total Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRet.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span
                          className={`rank-medal ${r.rank <= 3 ? `rank-${r.rank}` : 'rank-other'}`}
                        >
                          #{r.rank}
                        </span>
                      </td>
                      <td>
                        <strong>{r.shopName}</strong>
                        <div style={{ fontSize: 11.5, color: '#8E807B' }}>
                          {r.ownerName} • {r.phone}
                        </div>
                        <div style={{ fontSize: 11, color: '#8E807B' }}>GST: {r.gstin || 'N/A'}</div>
                      </td>
                      <td>
                        <strong>{r.city || r.zone}</strong>
                        <div style={{ fontSize: 11.5, color: '#8E807B' }}>{r.state}</div>
                      </td>
                      <td>
                        <select
                          className="select"
                          style={{ minWidth: 190, fontSize: 12, padding: '6px 8px' }}
                          value={r.assignedDistributorId}
                          disabled={assigningId === r.id}
                          onChange={(e) => handleReassign(r.id, e.target.value)}
                        >
                          {distributors.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.shopName} ({d.state})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <strong>{r.totalOrders}</strong>
                        <div style={{ fontSize: 11, color: '#8E807B' }}>
                          {r.activeOrders} active
                        </div>
                      </td>
                      <td>{r.totalPackets.toLocaleString('en-IN')}</td>
                      <td>{formatINR(r.avgOrderValue)}</td>
                      <td>
                        <strong style={{ color: '#6B0F1A', fontSize: 14 }}>
                          {formatINR(r.totalRevenue)}
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
