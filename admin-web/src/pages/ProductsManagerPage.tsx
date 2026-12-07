import React, { useMemo, useState } from 'react';
import { Edit3, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { adminApi, resolveProductPhoto } from '../api';
import { Category, Product } from '../types';
import { formatINR } from './OverviewAnalyticsPage';

const PRESET_IMAGES = [
  { key: 'aloo-bhujia', label: 'Aloo Bhujia' },
  { key: 'ratlami-sev', label: 'Ratlami Sev' },
  { key: 'khatta-meetha', label: 'Khatta Meetha' },
  { key: 'moong-dal', label: 'Moong Dal' },
  { key: 'masala-boondi', label: 'Masala Boondi' },
  { key: 'shahi-mixture', label: 'Shahi Mixture' },
];

const EMPTY_FORM = {
  skuCode: '',
  name: '',
  subtitle: '',
  category: '',
  mrpPerPacket: '10',
  weightGrams: '40',
  packetsPerStrip: '12',
  stripsPerCarton: '12',
  retailerRatePerStrip: '96',
  retailerRatePerCarton: '1116',
  gstPercent: '12',
  hsnCode: '21069099',
  badge: 'Signature',
  tags: '',
  imageKey: 'aloo-bhujia',
  imageUrl: '',
  spiceLevel: 'Signature Spiced',
  shelfLifeMonths: '6',
  inStock: true,
  description: '',
};

export const ProductsManagerPage: React.FC<{
  token: string;
  products: Product[];
  categories: Category[];
  onRefresh: () => Promise<void>;
}> = ({ token, products, categories, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (catFilter !== 'All' && p.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.skuCode.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [products, catFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      category: categories[0]?.name || 'Bhujia & Sev',
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      skuCode: p.skuCode,
      name: p.name,
      subtitle: p.subtitle || '',
      category: p.category,
      mrpPerPacket: String(p.mrpPerPacket),
      weightGrams: String(p.weightGrams),
      packetsPerStrip: String(p.packetsPerStrip),
      stripsPerCarton: String(p.stripsPerCarton),
      retailerRatePerStrip: String(p.retailerRatePerStrip),
      retailerRatePerCarton: String(p.retailerRatePerCarton),
      gstPercent: String(p.gstPercent),
      hsnCode: p.hsnCode || '21069099',
      badge: p.badge || '',
      tags: (p.tags || []).join(', '),
      imageKey: p.imageKey || 'aloo-bhujia',
      imageUrl: p.imageUrl || '',
      spiceLevel: p.spiceLevel || '',
      shelfLifeMonths: String(p.shelfLifeMonths || 6),
      inStock: p.inStock !== false,
      description: p.description || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await adminApi.uploadProductImage(token, file.name, dataUrl);
      setForm((prev) => ({ ...prev, imageUrl: res.imageUrl }));
    } catch (err: any) {
      setError(err.message || 'Photo upload failed');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        mrpPerPacket: Number(form.mrpPerPacket),
        weightGrams: Number(form.weightGrams),
        packetsPerStrip: Number(form.packetsPerStrip),
        stripsPerCarton: Number(form.stripsPerCarton),
        retailerRatePerStrip: Number(form.retailerRatePerStrip),
        retailerRatePerCarton: Number(form.retailerRatePerCarton),
        gstPercent: Number(form.gstPercent),
        shelfLifeMonths: Number(form.shelfLifeMonths),
        tags: form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };
      if (editing) {
        await adminApi.updateProduct(token, editing.id, payload);
      } else {
        await adminApi.createProduct(token, payload);
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err: any) {
      setError(err.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (p: Product) => {
    await adminApi.updateProduct(token, p.id, { inStock: !p.inStock });
    await onRefresh();
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete SKU ${p.name} (${p.skuCode})?`)) return;
    await adminApi.deleteProduct(token, p.id);
    await onRefresh();
  };

  return (
    <div className="fade-in">
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Products & SKU Pricing Catalog</h2>
            <p className="card-sub">
              Create new SKUs, upload product photos, manage strip/carton pricing, tags & stock
            </p>
          </div>
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} /> Add New Product
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <input
            className="input"
            style={{ maxWidth: 320 }}
            placeholder="Search SKU name, code, or tag..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="pill-row">
            <button
              className={`pill ${catFilter === 'All' ? 'active' : ''}`}
              onClick={() => setCatFilter('All')}
            >
              All ({products.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                className={`pill ${catFilter === c.name ? 'active' : ''}`}
                onClick={() => setCatFilter(c.name)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="sku-grid">
        {filtered.map((p) => (
          <div className="sku-card" key={p.id}>
            <div style={{ position: 'relative' }}>
              <img src={resolveProductPhoto(p)} alt={p.name} className="sku-thumb" />
              <span
                style={{
                  position: 'absolute',
                  top: 10,
                  left: 10,
                  background: '#6B0F1A',
                  color: '#E3BE4B',
                  border: '1px solid #E3BE4B',
                  borderRadius: 999,
                  padding: '3px 10px',
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                MRP ₹{p.mrpPerPacket}
              </span>
              <span
                className={`badge ${p.inStock ? 'badge-delivered' : 'badge-rejected'}`}
                style={{ position: 'absolute', top: 10, right: 10 }}
              >
                {p.inStock ? 'In Stock' : 'Out of Stock'}
              </span>
            </div>

            <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#8E807B', fontWeight: 700 }}>
                <span>{p.skuCode}</span>
                <span>{p.category}</span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{p.name}</div>
              <div style={{ fontSize: 12.5, color: '#5C4F4B' }}>{p.subtitle}</div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                  background: '#FAF7F2',
                  padding: 10,
                  borderRadius: 10,
                  fontSize: 12,
                }}
              >
                <div>
                  <span style={{ color: '#8E807B' }}>Strip Rate</span>
                  <div style={{ fontWeight: 800, color: '#6B0F1A' }}>
                    {formatINR(p.retailerRatePerStrip)} ({p.packetsPerStrip} pkts)
                  </div>
                </div>
                <div>
                  <span style={{ color: '#8E807B' }}>Carton Rate</span>
                  <div style={{ fontWeight: 800, color: '#6B0F1A' }}>
                    {formatINR(p.retailerRatePerCarton)} ({p.stripsPerCarton} str)
                  </div>
                </div>
              </div>

              {(p.tags && p.tags.length > 0) || p.badge ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {p.badge && (
                    <span className="badge" style={{ background: '#FBF5E2', color: '#4A0810' }}>
                      {p.badge}
                    </span>
                  )}
                  {(p.tags || []).map((t) => (
                    <span
                      key={t}
                      className="badge"
                      style={{ background: '#F3EDE3', color: '#5C4F4B' }}
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              ) : null}

              <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
                <button
                  className="btn btn-gold"
                  style={{ flex: 1, padding: '8px 10px' }}
                  onClick={() => openEdit(p)}
                >
                  <Edit3 size={14} /> Edit
                </button>
                <button
                  className="btn btn-ghost"
                  style={{ padding: '8px 10px', fontSize: 11.5 }}
                  onClick={() => handleToggleStock(p)}
                >
                  {p.inStock ? 'Pause' : 'Activate'}
                </button>
                <button
                  className="btn btn-danger"
                  style={{ padding: '8px 10px' }}
                  onClick={() => handleDelete(p)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">{editing ? `Edit ${editing.name}` : 'Create New Product SKU'}</h3>
                <p className="card-sub">Changes reflect immediately in the Retailer catalog</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
                <div>
                  <label className="field-label">SKU Code *</label>
                  <input
                    className="input"
                    required
                    placeholder="KBZ-SV-10"
                    value={form.skuCode}
                    onChange={(e) => setForm({ ...form, skuCode: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Product Name *</label>
                  <input
                    className="input"
                    required
                    placeholder="Royal Bikaneri Sev"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="field-label">Category *</label>
                  <select
                    className="select"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label">Subtitle / Short Hook</label>
                  <input
                    className="input"
                    placeholder="Crisp spiced tea-time pouch"
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                <div>
                  <label className="field-label">MRP (₹) *</label>
                  <input
                    type="number"
                    className="input"
                    required
                    value={form.mrpPerPacket}
                    onChange={(e) => setForm({ ...form, mrpPerPacket: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Weight (g)</label>
                  <input
                    type="number"
                    className="input"
                    value={form.weightGrams}
                    onChange={(e) => setForm({ ...form, weightGrams: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Pkts / Strip</label>
                  <input
                    type="number"
                    className="input"
                    value={form.packetsPerStrip}
                    onChange={(e) => setForm({ ...form, packetsPerStrip: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Strips / Carton</label>
                  <input
                    type="number"
                    className="input"
                    value={form.stripsPerCarton}
                    onChange={(e) => setForm({ ...form, stripsPerCarton: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                <div>
                  <label className="field-label">Rate / Strip (₹) *</label>
                  <input
                    type="number"
                    className="input"
                    required
                    value={form.retailerRatePerStrip}
                    onChange={(e) => setForm({ ...form, retailerRatePerStrip: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Rate / Carton (₹) *</label>
                  <input
                    type="number"
                    className="input"
                    required
                    value={form.retailerRatePerCarton}
                    onChange={(e) => setForm({ ...form, retailerRatePerCarton: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">GST %</label>
                  <input
                    type="number"
                    className="input"
                    value={form.gstPercent}
                    onChange={(e) => setForm({ ...form, gstPercent: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">HSN Code</label>
                  <input
                    className="input"
                    value={form.hsnCode}
                    onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 12 }}>
                <div>
                  <label className="field-label">Highlight Badge</label>
                  <input
                    className="input"
                    placeholder="Bestseller, New Launch..."
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Tags (comma-separated)</label>
                  <input
                    className="input"
                    placeholder="spicy, festive, fast-mover, tea-snack"
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  />
                </div>
              </div>

              {/* Photo Upload + Studio Preset */}
              <div
                style={{
                  background: '#FAF7F2',
                  border: '1px solid #E8E0D5',
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <label className="field-label">Product Photo</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                  <img
                    src={resolveProductPhoto({ imageUrl: form.imageUrl, imageKey: form.imageKey })}
                    alt="Preview"
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 10,
                      objectFit: 'cover',
                      border: '1px solid #E7D59C',
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 200, display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <label className="btn btn-gold" style={{ cursor: 'pointer' }}>
                        <ImagePlus size={15} /> {uploadingImg ? 'Uploading...' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={handlePhotoUpload}
                        />
                      </label>
                      <select
                        className="select"
                        style={{ width: 170 }}
                        value={form.imageKey}
                        onChange={(e) =>
                          setForm({ ...form, imageKey: e.target.value, imageUrl: '' })
                        }
                      >
                        {PRESET_IMAGES.map((img) => (
                          <option key={img.key} value={img.key}>
                            Preset: {img.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      className="input"
                      placeholder="Or paste custom image URL..."
                      value={form.imageUrl}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="field-label">Description</label>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="Describe flavor profile, packaging barrier, shelf turnover..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={form.inStock}
                  onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                />
                Product is In Stock & Visible to Retailers
              </label>

              {error && (
                <div style={{ color: '#B82835', fontSize: 13, fontWeight: 700 }}>{error}</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save SKU Changes' : 'Create Product SKU'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
