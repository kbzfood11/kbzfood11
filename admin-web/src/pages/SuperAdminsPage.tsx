import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Plus, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import { adminApi } from '../api';

interface SuperAdminRecord {
  id: string;
  email: string;
  ownerName: string;
  shopName?: string;
  createdAt?: string;
}

export const SuperAdminsPage: React.FC<{
  token: string;
  currentUserId: string;
}> = ({ token, currentUserId }) => {
  const [admins, setAdmins] = useState<SuperAdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SuperAdminRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminApi.getSuperAdmins(token);
      setAdmins(res.admins || []);
    } catch (e: any) {
      setLoadError(e.message || 'Failed to load super admin accounts.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');
    setSaving(true);
    try {
      const res = await adminApi.createSuperAdmin(token, { name, email, password });
      setSuccessMsg(`Super Admin "${res.admin.ownerName}" (${res.admin.email}) created.`);
      setModalOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      await loadAdmins();
    } catch (err: any) {
      setFormError(err.message || 'Failed to create super admin user');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setLoadError('');
    try {
      await adminApi.deleteSuperAdmin(token, deleteTarget.id);
      setDeleteTarget(null);
      await loadAdmins();
    } catch (err: any) {
      setLoadError(err.message || 'Failed to delete super admin user');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fade-in">
      {successMsg && (
        <div
          className="card"
          style={{
            background: '#EAF6F0',
            borderColor: '#166548',
            color: '#166548',
            fontWeight: 700,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{successMsg}</span>
          <button className="btn btn-ghost" onClick={() => setSuccessMsg('')}>
            <X size={15} />
          </button>
        </div>
      )}

      {loadError && (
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
          }}
        >
          <span>{loadError}</span>
          <button className="btn btn-ghost" onClick={() => setLoadError('')}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">Super Admin Users &amp; Access</h2>
            <p className="card-sub">
              Add corporate Super Admin accounts with their email and password to manage KBZ Foods
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              setFormError('');
              setName('');
              setEmail('');
              setPassword('');
              setModalOpen(true);
            }}
          >
            <Plus size={16} /> Add Super Admin
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 36, textAlign: 'center', color: '#8E807B' }}>
            Loading Super Admin Users...
          </div>
        ) : (
          <div className="table-wrap">
            <table className="luxury-table">
              <thead>
                <tr>
                  <th>Admin Name</th>
                  <th>Corporate Email</th>
                  <th>Role</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <strong>{a.ownerName || 'KBZ Corporate Admin'}</strong>
                      {a.id === currentUserId && (
                        <span
                          className="badge badge-delivered"
                          style={{ marginLeft: 8, fontSize: 10 }}
                        >
                          YOU
                        </span>
                      )}
                    </td>
                    <td>{a.email}</td>
                    <td>
                      <span
                        className="badge"
                        style={{ background: '#FBF5E2', color: '#6B0F1A', gap: 4 }}
                      >
                        <ShieldCheck size={12} /> Super Admin
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: '#8E807B' }}>
                      {a.createdAt
                        ? new Date(a.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'System Default'}
                    </td>
                    <td>
                      {a.id === currentUserId ? (
                        <span style={{ fontSize: 11.5, color: '#8E807B' }}>Active Session</span>
                      ) : (
                        <button
                          className="btn btn-danger"
                          style={{ padding: '6px 10px', fontSize: 11.5 }}
                          onClick={() => setDeleteTarget(a)}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Super Admin Modal */}
      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <div className="card-header">
              <div>
                <h3 className="card-title">Add Super Admin User</h3>
                <p className="card-sub">Full access to KBZ Foods Executive Super Admin Portal</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <form onSubmit={handleCreate} style={{ display: 'grid', gap: 12 }}>
              <div>
                <label className="field-label">Full Name *</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. Priya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Corporate Email *</label>
                <input
                  type="email"
                  className="input"
                  required
                  placeholder="priya@kbzfoods.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Create Password (Min 6 chars) *</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <input
                      type={showPwd ? 'text' : 'password'}
                      className="input"
                      required
                      minLength={6}
                      placeholder="Enter password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: 8,
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#8E807B',
                      }}
                    >
                      {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn btn-gold"
                    title="Generate Password"
                    onClick={() => {
                      setPassword(`KBZAdmin@${Math.floor(100 + Math.random() * 900)}`);
                      setShowPwd(true);
                    }}
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>
              {formError && (
                <div style={{ color: '#B82835', fontSize: 13, fontWeight: 700 }}>{formError}</div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Creating...' : 'Create Super Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Super Admin Confirmation Modal */}
      {deleteTarget && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="card-header">
              <h3 className="card-title" style={{ color: '#B82835' }}>
                Delete Super Admin Account?
              </h3>
              <button className="btn btn-ghost" onClick={() => setDeleteTarget(null)}>
                <X size={17} />
              </button>
            </div>
            <p style={{ fontSize: 13.5, color: '#5C4F4B', margin: '0 0 18px', lineHeight: 1.5 }}>
              Are you sure you want to delete Super Admin <strong>{deleteTarget.ownerName}</strong> (
              {deleteTarget.email})? They will immediately lose access to the Super Admin Console.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deleting}
                onClick={handleDelete}
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
