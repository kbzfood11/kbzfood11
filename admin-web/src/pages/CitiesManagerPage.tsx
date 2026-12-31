import React, { useState } from 'react';
import { Edit3, MapPin, Plus, Trash2, X } from 'lucide-react';
import { adminApi } from '../api';
import { AdminOverview, City } from '../types';
import { formatINR } from './OverviewAnalyticsPage';

const INDIAN_STATES = [
  'Maharashtra',
  'Gujarat',
  'Delhi',
  'Rajasthan',
  'Karnataka',
  'Madhya Pradesh',
  'Uttar Pradesh',
  'Tamil Nadu',
  'Telangana',
  'West Bengal',
  'Punjab',
  'Haryana',
];

export const CitiesManagerPage: React.FC<{
  token: string;
  cities: City[];
  overview: AdminOverview | null;
  onRefresh: () => Promise<void>;
}> = ({ token, cities, overview, onRefresh }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<City | null>(null);
  const [name, setName] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const cityBreakdownMap = Object.fromEntries(
    (overview?.cityBreakdown || []).map((c) => [c.city.toLowerCase(), c])
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setStateName('Maharashtra');
    setIsActive(true);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (city: City) => {
    setEditing(city);
    setName(city.name);
    setStateName(city.state);
    setIsActive(city.isActive !== false);
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await adminApi.updateCity(token, editing.id, { name, state: stateName, isActive });
      } else {
        await adminApi.createCity(token, { name, state: stateName, isActive });
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err: any) {
      setError(err.message || 'Failed to save city');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (city: City) => {
    setActionError('');
    try {
      await adminApi.updateCity(token, city.id, { isActive: !(city.isActive !== false) });
      await onRefresh();
    } catch (err: any) {
      setActionError(err.message || `Failed to update city ${city.name}`);
    }
  };

  const handleDelete = async (city: City) => {
    if (!window.confirm(`Remove city "${city.name}"? Retailers will no longer see it during registration.`)) {
      return;
    }
    setActionError('');
    try {
      await adminApi.deleteCity(token, city.id);
      await onRefresh();
    } catch (err: any) {
      setActionError(err.message || `Failed to remove city ${city.name}`);
    }
  };

  return (
    <div className="fade-in">
      {actionError && (
        <div
          className="card"
          style={{
            background: '#FCE8EA',
            borderColor: '#B82835',
            color: '#B82835',
            fontWeight: 700,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span>{actionError}</span>
          <button className="btn btn-ghost" onClick={() => setActionError('')}>
            <X size={15} />
          </button>
        </div>
      )}
      <div className="card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">Service Cities & Territory Controls</h2>
            <p className="card-sub">
              Only active cities added here appear in Retailer Registration, Analytics, Sales
              Reports & Distributor City-Wise Reports
            </p>
          </div>
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Add City
          </button>
        </div>
      </div>

      <div className="sku-grid">
        {cities.map((c) => {
          const stats = cityBreakdownMap[c.name.toLowerCase()];
          const active = c.isActive !== false;
          return (
            <div
              key={c.id}
              className="card"
              style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <MapPin size={17} color="#6B0F1A" />
                    <h3 className="card-title">{c.name}</h3>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#8E807B', marginTop: 3 }}>{c.state}</div>
                </div>
                <button
                  className={`badge ${active ? 'badge-delivered' : 'badge-cancelled'}`}
                  style={{ border: 'none', cursor: 'pointer' }}
                  onClick={() => handleToggleActive(c)}
                >
                  {active ? 'Active' : 'Inactive'}
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 8,
                  background: '#FAF7F2',
                  borderRadius: 12,
                  padding: 10,
                  textAlign: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>
                    {stats?.distributorsCount ?? 0}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#8E807B' }}>Distributors</div>
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>
                    {stats?.retailersCount ?? 0}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#8E807B' }}>Retailers</div>
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#6B0F1A' }}>
                    {formatINR(stats?.revenue ?? 0)}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#8E807B' }}>
                    {stats?.ordersCount ?? 0} Orders
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                <button className="btn btn-gold" style={{ flex: 1 }} onClick={() => openEdit(c)}>
                  <Edit3 size={14} /> Edit City
                </button>
                <button className="btn btn-danger" onClick={() => handleDelete(c)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="card-header">
              <div>
                <h3 className="card-title">{editing ? `Edit ${editing.name}` : 'Add Service City'}</h3>
                <p className="card-sub">
                  Retailers registering in this city will auto-link to its assigned distributor
                </p>
              </div>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'grid', gap: 12 }}>
              <div>
                <label className="field-label">City Name *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. Surat, Pune, Indore..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label">State *</label>
                <select
                  className="select"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                City is Active for Retailer Registration & Reports
              </label>

              {error && (
                <div style={{ color: '#B82835', fontSize: 13, fontWeight: 700 }}>{error}</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save City' : 'Add City'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
