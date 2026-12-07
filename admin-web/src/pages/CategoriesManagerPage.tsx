import React, { useState } from 'react';
import { Check, Edit3, Eye, EyeOff, FolderPlus, Trash2, X } from 'lucide-react';
import { adminApi, resolveProductPhoto } from '../api';
import { Category, Product } from '../types';

export const CategoriesManagerPage: React.FC<{
  token: string;
  categories: Category[];
  products: Product[];
  onRefresh: () => Promise<void>;
}> = ({ token, categories, products, onRefresh }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [bannerTag, setBannerTag] = useState('');
  const [showOnHome, setShowOnHome] = useState(true);
  const [displayOrder, setDisplayOrder] = useState('1');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setBannerTag('Signature Range');
    setShowOnHome(true);
    setDisplayOrder(String(categories.length + 1));
    setSelectedProductIds([]);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description || '');
    setBannerTag(cat.bannerTag || '');
    setShowOnHome(cat.showOnHome !== false);
    setDisplayOrder(String(cat.displayOrder || 1));
    setSelectedProductIds(cat.productIds || []);
    setError('');
    setModalOpen(true);
  };

  const toggleProduct = (pid: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name,
        description,
        bannerTag,
        showOnHome,
        displayOrder: Number(displayOrder) || 1,
        productIds: selectedProductIds,
      };
      if (editing) {
        await adminApi.updateCategory(token, editing.id, payload);
      } else {
        await adminApi.createCategory(token, payload);
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err: any) {
      setError(err.message || 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleHome = async (cat: Category) => {
    await adminApi.updateCategory(token, cat.id, { showOnHome: !cat.showOnHome });
    await onRefresh();
  };

  const handleDelete = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    await adminApi.deleteCategory(token, cat.id);
    await onRefresh();
  };

  return (
    <div className="fade-in">
      <div className="card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">Product Categories & Home Page Merchandising</h2>
            <p className="card-sub">
              Create categories uploaded straight to the Retailer Home Page & assign SKUs inside
            </p>
          </div>
          <button className="btn btn-primary" onClick={openCreate}>
            <FolderPlus size={16} /> New Category
          </button>
        </div>
      </div>

      <div className="sku-grid">
        {categories.map((cat) => {
          const catProducts = products.filter(
            (p) => p.category.toLowerCase() === cat.name.toLowerCase()
          );
          return (
            <div className="card" key={cat.id} style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <span className="badge" style={{ background: '#FBF5E2', color: '#4A0810', marginBottom: 6 }}>
                    Order #{cat.displayOrder} • {cat.bannerTag || 'Category'}
                  </span>
                  <h3 className="card-title">{cat.name}</h3>
                </div>
                <button
                  className={`badge ${cat.showOnHome ? 'badge-delivered' : 'badge-cancelled'}`}
                  style={{ border: 'none', cursor: 'pointer' }}
                  onClick={() => handleToggleHome(cat)}
                  title="Toggle visibility on Retailer Home Page"
                >
                  {cat.showOnHome ? <Eye size={12} /> : <EyeOff size={12} />}
                  {cat.showOnHome ? 'Live on Home' : 'Hidden'}
                </button>
              </div>

              <p style={{ margin: 0, fontSize: 13, color: '#5C4F4B', lineHeight: 1.5 }}>
                {cat.description || 'No description added.'}
              </p>

              <div
                style={{
                  background: '#FAF7F2',
                  border: '1px solid #E8E0D5',
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#6B0F1A', marginBottom: 8 }}>
                  ASSIGNED SKUs ({catProducts.length})
                </div>
                {catProducts.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#8E807B' }}>
                    No SKUs assigned yet — click Manage to select products.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {catProducts.map((p) => (
                      <span
                        key={p.id}
                        style={{
                          background: '#fff',
                          border: '1px solid #E8E0D5',
                          borderRadius: 999,
                          padding: '3px 9px',
                          fontSize: 11.5,
                          fontWeight: 600,
                        }}
                      >
                        {p.name} (₹{p.mrpPerPacket})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                <button
                  className="btn btn-gold"
                  style={{ flex: 1 }}
                  onClick={() => openEdit(cat)}
                >
                  <Edit3 size={14} /> Manage & Select SKUs
                </button>
                <button className="btn btn-danger" onClick={() => handleDelete(cat)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Category Modal with Multi-Select Product Picker */}
      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  {editing ? `Edit Category: ${editing.name}` : 'Create Home Page Category'}
                </h3>
                <p className="card-sub">
                  Select products to group into this category & publish to Retailer Catalog
                </p>
              </div>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label">Category Name *</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. Festive Hampers"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Banner Tag</label>
                  <input
                    className="input"
                    placeholder="Royal Picks"
                    value={bannerTag}
                    onChange={(e) => setBannerTag(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Home Order</label>
                  <input
                    type="number"
                    className="input"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="field-label">Category Description</label>
                <input
                  className="input"
                  placeholder="Short description shown to merchandising teams..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={showOnHome}
                  onChange={(e) => setShowOnHome(e.target.checked)}
                />
                Upload & Display on Retailer Home Page Catalog
              </label>

              <div>
                <label className="field-label">
                  Select Products in This Category ({selectedProductIds.length} selected)
                </label>
                <div
                  style={{
                    maxHeight: 250,
                    overflowY: 'auto',
                    border: '1px solid #E8E0D5',
                    borderRadius: 12,
                    padding: 10,
                    background: '#FAF7F2',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                    gap: 8,
                  }}
                >
                  {products.map((p) => {
                    const checked = selectedProductIds.includes(p.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => toggleProduct(p.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 9,
                          padding: 8,
                          borderRadius: 10,
                          border: checked ? '1.5px solid #6B0F1A' : '1px solid #E8E0D5',
                          background: checked ? '#F9EFF0' : '#FFFFFF',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <img
                          src={resolveProductPhoto(p)}
                          alt={p.name}
                          style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover' }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 800, color: '#1E1513' }}>
                            {p.name}
                          </div>
                          <div style={{ fontSize: 10.5, color: '#8E807B' }}>
                            ₹{p.mrpPerPacket} • {p.category}
                          </div>
                        </div>
                        {checked && <Check size={15} color="#6B0F1A" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div style={{ color: '#B82835', fontSize: 13, fontWeight: 700 }}>{error}</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
