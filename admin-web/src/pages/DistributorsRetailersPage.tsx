import React, { useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Copy,
  Edit3,
  KeyRound,
  Plus,
  RefreshCw,
  Store,
  X,
} from 'lucide-react';
import { adminApi } from '../api';
import { City, DistributorMetric, RetailerLeaderboardItem } from '../types';
import { formatINR } from './OverviewAnalyticsPage';

function random8DigitId() {
  return String(Math.floor(10000000 + Math.random() * 90000000));
}

function randomPassword() {
  return `KBZ@${Math.floor(1000 + Math.random() * 9000)}`;
}

export const DistributorsRetailersPage: React.FC<{
  token: string;
  distributors: DistributorMetric[];
  retailers: RetailerLeaderboardItem[];
  cities: City[];
  onRefresh: () => Promise<void>;
}> = ({ token, distributors, retailers, cities, onRefresh }) => {
  const [subTab, setSubTab] = useState<'distributors' | 'retailers'>('distributors');
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Create / Edit Distributor Modal
  const [distModalOpen, setDistModalOpen] = useState(false);
  const [editingDist, setEditingDist] = useState<DistributorMetric | null>(null);
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [assignedCity, setAssignedCity] = useState('');
  const [zone, setZone] = useState('');
  const [gstin, setGstin] = useState('');
  const [vehicleInfo, setVehicleInfo] = useState('');
  const [distributorCode, setDistributorCode] = useState('');
  const [distPassword, setDistPassword] = useState('');
  const [savingDist, setSavingDist] = useState(false);
  const [distError, setDistError] = useState('');
  const [createdCreds, setCreatedCreds] = useState<{
    name: string;
    city: string;
    distributorCode: string;
    password: string;
    linkedRetailersCount: number;
  } | null>(null);

  // Change Password Modal
  const [pwdTarget, setPwdTarget] = useState<DistributorMetric | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');

  const activeCities = cities.filter((c) => c.isActive !== false);

  const filteredDist = distributors.filter(
    (d) =>
      !search.trim() ||
      d.shopName.toLowerCase().includes(search.toLowerCase()) ||
      d.state.toLowerCase().includes(search.toLowerCase()) ||
      (d.assignedCity || '').toLowerCase().includes(search.toLowerCase()) ||
      (d.distributorCode || '').includes(search.trim())
  );

  const filteredRet = retailers.filter(
    (r) =>
      !search.trim() ||
      r.shopName.toLowerCase().includes(search.toLowerCase()) ||
      r.state.toLowerCase().includes(search.toLowerCase()) ||
      r.city.toLowerCase().includes(search.toLowerCase())
  );

  const openCreateDist = () => {
    setEditingDist(null);
    setShopName('');
    setOwnerName('');
    setPhone('');
    setAssignedCity(activeCities[0]?.name || '');
    setZone('');
    setGstin('');
    setVehicleInfo('');
    setDistributorCode(random8DigitId());
    setDistPassword(randomPassword());
    setDistError('');
    setDistModalOpen(true);
  };

  const openEditDist = (d: DistributorMetric) => {
    setEditingDist(d);
    setShopName(d.shopName);
    setOwnerName(d.ownerName);
    setPhone(d.phone);
    setAssignedCity(d.assignedCity || activeCities[0]?.name || '');
    setZone(d.zone || '');
    setGstin(d.gstin || '');
    setVehicleInfo(d.vehicleInfo || '');
    setDistributorCode(d.distributorCode || '');
    setDistPassword('');
    setDistError('');
    setDistModalOpen(true);
  };

  const handleSaveDist = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDist(true);
    setDistError('');
    try {
      if (editingDist) {
        await adminApi.updateDistributor(token, editingDist.id, {
          shopName,
          ownerName,
          phone,
          city: assignedCity,
          zone,
          gstin,
          vehicleInfo,
        });
      } else {
        const res = await adminApi.createDistributor(token, {
          shopName,
          ownerName,
          phone,
          city: assignedCity,
          zone,
          gstin,
          vehicleInfo,
          distributorCode,
          password: distPassword,
        });
        setCreatedCreds({
          name: res.distributor.shopName,
          city: res.distributor.assignedCity,
          distributorCode: res.credentials.distributorCode,
          password: res.credentials.password,
          linkedRetailersCount: res.linkedRetailersCount,
        });
      }
      await onRefresh();
      setDistModalOpen(false);
    } catch (err: any) {
      setDistError(err.message || 'Failed to save distributor');
    } finally {
      setSavingDist(false);
    }
  };

  const handleChangePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwdTarget) return;
    setSavingPwd(true);
    setPwdMsg('');
    try {
      await adminApi.changeDistributorPassword(token, pwdTarget.id, newPassword);
      setPwdMsg(`Password updated for ID ${pwdTarget.distributorCode}`);
      setTimeout(() => {
        setPwdTarget(null);
        setPwdMsg('');
      }, 1100);
    } catch (err: any) {
      setPwdMsg(err.message || 'Failed to update password');
    } finally {
      setSavingPwd(false);
    }
  };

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
      {createdCreds && (
        <div
          className="card"
          style={{
            background: '#EAF6F0',
            borderColor: '#166548',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#166548' }}>
              Distributor Account Created: {createdCreds.name} ({createdCreds.city})
            </div>
            <div style={{ fontSize: 13, marginTop: 4 }}>
              8-Digit Sign-In ID: <strong>{createdCreds.distributorCode}</strong> &nbsp;•&nbsp;
              Password: <strong>{createdCreds.password}</strong>
              {createdCreds.linkedRetailersCount > 0
                ? ` • Auto-linked ${createdCreds.linkedRetailersCount} retailer(s) in ${createdCreds.city}`
                : ''}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-gold"
              onClick={() =>
                navigator.clipboard?.writeText(
                  `KBZ Distributor Login\nID: ${createdCreds.distributorCode}\nPassword: ${createdCreds.password}`
                )
              }
            >
              <Copy size={14} /> Copy
            </button>
            <button className="btn btn-ghost" onClick={() => setCreatedCreds(null)}>
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 className="card-title">Distributors & Retailers Network</h2>
            <p className="card-sub">
              Create distributor accounts with 8-digit ID & password, manage passwords & city
              assignments
            </p>
          </div>
          <div className="pill-row">
            <button
              className={`pill ${subTab === 'distributors' ? 'active' : ''}`}
              onClick={() => setSubTab('distributors')}
            >
              <Building2 size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Distributors ({distributors.length})
            </button>
            <button
              className={`pill ${subTab === 'retailers' ? 'active' : ''}`}
              onClick={() => setSubTab('retailers')}
            >
              <Store size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              Retailer Leaderboard ({retailers.length})
            </button>
            <button className="btn btn-primary" onClick={openCreateDist}>
              <Plus size={15} /> Create Distributor Account
            </button>
          </div>
        </div>

        <input
          className="input"
          style={{ maxWidth: 380 }}
          placeholder="Search by 8-digit ID, agency, shop, city, or state..."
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
                  <th>8-Digit ID & Agency</th>
                  <th>Assigned City & State</th>
                  <th>Retailers</th>
                  <th>Orders</th>
                  <th>Acceptance Rate</th>
                  <th>Total Revenue</th>
                  <th>Account Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDist.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <span
                        className="badge"
                        style={{ background: '#FBF5E2', color: '#4A0810', marginBottom: 4 }}
                      >
                        ID: {d.distributorCode || 'N/A'}
                      </span>
                      <div>
                        <strong>{d.shopName}</strong>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#8E807B' }}>
                        {d.ownerName} • {d.phone}
                      </div>
                    </td>
                    <td>
                      <strong>{d.assignedCity || '-'}</strong>
                      <div style={{ fontSize: 11.5, color: '#8E807B' }}>
                        {d.state} • {d.zone}
                      </div>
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
                      <strong style={{ color: '#6B0F1A', fontSize: 14 }}>
                        {formatINR(d.totalRevenue)}
                      </strong>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-gold"
                          style={{ padding: '6px 10px', fontSize: 11.5 }}
                          onClick={() => openEditDist(d)}
                        >
                          <Edit3 size={13} /> Edit / City
                        </button>
                        <button
                          className="btn btn-ghost"
                          style={{ padding: '6px 10px', fontSize: 11.5 }}
                          onClick={() => {
                            setPwdTarget(d);
                            setNewPassword(randomPassword());
                            setPwdMsg('');
                          }}
                        >
                          <KeyRound size={13} /> Password
                        </button>
                      </div>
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

      {/* Create / Edit Distributor Modal */}
      {distModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 560 }}>
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  {editingDist ? `Edit ${editingDist.shopName}` : 'Create Distributor Account'}
                </h3>
                <p className="card-sub">
                  Distributors sign in using their generated 8-Digit ID & Password
                </p>
              </div>
              <button className="btn btn-ghost" onClick={() => setDistModalOpen(false)}>
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSaveDist} style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label">Distributor Agency Name *</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Royal Namkeen Agencies"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Distributor Owner Name</label>
                  <input
                    className="input"
                    placeholder="e.g. Ramesh Patel"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label">Phone Number *</label>
                  <input
                    className="input"
                    required
                    placeholder="+91 98..."
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Assign City (Added Cities Only) *</label>
                  <select
                    className="select"
                    required
                    value={assignedCity}
                    onChange={(e) => setAssignedCity(e.target.value)}
                  >
                    {activeCities.length === 0 ? (
                      <option value="">Add a city first in Cities tab</option>
                    ) : (
                      activeCities.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name} ({c.state})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label">Zone / Territory</label>
                  <input
                    className="input"
                    placeholder="e.g. West Zone"
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">GSTIN (Optional)</label>
                  <input
                    className="input"
                    placeholder="24AAACR..."
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                  />
                </div>
              </div>

              {!editingDist && (
                <div
                  style={{
                    background: '#FAF7F2',
                    border: '1px solid #E7D59C',
                    borderRadius: 12,
                    padding: 12,
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                  }}
                >
                  <div>
                    <label className="field-label">8-Digit Login ID *</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        className="input"
                        required
                        maxLength={8}
                        value={distributorCode}
                        onChange={(e) => setDistributorCode(e.target.value.replace(/\D/g, ''))}
                      />
                      <button
                        type="button"
                        className="btn btn-gold"
                        style={{ padding: '7px 10px' }}
                        onClick={() => setDistributorCode(random8DigitId())}
                        title="Generate 8-Digit ID"
                      >
                        <RefreshCw size={14} />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="field-label">Password *</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        className="input"
                        required
                        value={distPassword}
                        onChange={(e) => setDistPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-gold"
                        style={{ padding: '7px 10px' }}
                        onClick={() => setDistPassword(randomPassword())}
                        title="Generate Password"
                      >
                        <RefreshCw size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="field-label">Delivery Vehicle Info (Optional)</label>
                <input
                  className="input"
                  placeholder="e.g. GJ-03-BT-1102 (Tata Ace)"
                  value={vehicleInfo}
                  onChange={(e) => setVehicleInfo(e.target.value)}
                />
              </div>

              {distError && (
                <div style={{ color: '#B82835', fontSize: 13, fontWeight: 700 }}>{distError}</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setDistModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingDist}>
                  {savingDist
                    ? 'Saving...'
                    : editingDist
                    ? 'Save Distributor Changes'
                    : 'Create & Generate Credentials'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Distributor Password Modal */}
      {pwdTarget && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="card-header">
              <div>
                <h3 className="card-title">Change Distributor Password</h3>
                <p className="card-sub">
                  {pwdTarget.shopName} • ID: <strong>{pwdTarget.distributorCode}</strong>
                </p>
              </div>
              <button className="btn btn-ghost" onClick={() => setPwdTarget(null)}>
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleChangePwd} style={{ display: 'grid', gap: 12 }}>
              <div>
                <label className="field-label">New Password *</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    required
                    minLength={4}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={() => setNewPassword(randomPassword())}
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>
              {pwdMsg && (
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#166548' }}>{pwdMsg}</div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setPwdTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingPwd}>
                  {savingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
