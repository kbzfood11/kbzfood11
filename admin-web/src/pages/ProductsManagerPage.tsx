import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Edit3, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { adminApi, resolveProductPhoto } from '../api';
import { PackTier, Product, UomType } from '../types';
import { formatINR } from './OverviewAnalyticsPage';

const PACK_TIERS: PackTier[] = ['₹5 Pack', '₹10 Pack', 'Family Pack', 'Sweets'];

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
  packTier: '₹10 Pack' as PackTier,
  mrpPerPacket: '10',
  weightGrams: '40',
  uom: 'strips' as UomType,
  packetsPerUnit: '12',
  retailerRate: '96',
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
  onRefresh: () => Promise<void>;
}> = ({ token, products, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [packFilter, setPackFilter] = useState<'All' | PackTier>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (packFilter !== 'All' && p.packTier !== packFilter) return false;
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
  }, [products, packFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      category: '₹10 Pack',
      packTier: '₹10 Pack',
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
      packTier: p.packTier || '₹10 Pack',
      mrpPerPacket: String(p.mrpPerPacket),
      weightGrams: String(p.weightGrams),
      uom: (p.uom === 'pieces' ? 'pieces' : 'strips') as UomType,
      packetsPerUnit: String(p.packetsPerUnit ?? (p.uom === 'pieces' ? 1 : 12)),
      retailerRate: String(p.retailerRate ?? 96),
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
    setError('');
    const mrpNum = Number(form.mrpPerPacket);
    const weightNum = Number(form.weightGrams || 30);
    const rateNum = Number(form.retailerRate);
    if (!Number.isFinite(mrpNum) || mrpNum <= 0 || !Number.isFinite(rateNum) || rateNum <= 0 || weightNum <= 0) {
      setError('MRP, Rate, and Weight must be positive values greater than 0.');
      return;
    }

    const cleanSku = form.skuCode.trim().toUpperCase();
    const duplicate = products.find(
      (p) =>
        String(p.skuCode || '').trim().toUpperCase() === cleanSku &&
        (!editing || p.id !== editing.id)
    );
    if (duplicate) {
      setError(`SKU Code "${cleanSku}" already exists. Please use a unique SKU Code.`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        skuCode: cleanSku,
        category: form.packTier,
        mrpPerPacket: mrpNum,
        weightGrams: weightNum,
        uom: form.uom,
        packetsPerUnit: form.uom === 'pieces' ? Math.max(1, Number(form.packetsPerUnit) || 1) : 12,
        retailerRate: rateNum,
        packTier: form.packTier,
        shelfLifeMonths: Math.max(1, Number(form.shelfLifeMonths) || 6),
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
    setActionError('');
    try {
      await adminApi.updateProduct(token, p.id, { inStock: !p.inStock });
      await onRefresh();
    } catch (err: any) {
      setActionError(err.message || `Failed to update status for ${p.name}`);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete SKU ${p.name} (${p.skuCode})?`)) return;
    setActionError('');
    try {
      await adminApi.deleteProduct(token, p.id);
      await onRefresh();
    } catch (err: any) {
      setActionError(err.message || `Failed to delete SKU ${p.name}`);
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
        <div className="card-header">
          <div>
            <h2 className="card-title">Products & SKU Pricing Catalog</h2>
            <p className="card-sub">
              Create new SKUs, upload product photos, choose UOM (Strips/Pieces), manage GST-inclusive pricing &amp; stock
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
              className={`pill ${packFilter === 'All' ? 'active' : ''}`}
              onClick={() => setPackFilter('All')}
            >
              All Packs ({products.length})
            </button>
            {PACK_TIERS.map((tier) => (
              <button
                key={tier}
                className={`pill ${packFilter === tier ? 'active' : ''}`}
                onClick={() => setPackFilter(tier)}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '44px 24px', color: '#8E807B' }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: '#231B19', marginBottom: 6 }}>
            No products (SKUs) found
          </div>
          <p style={{ fontSize: 13, margin: '0 0 14px' }}>
            {search.trim()
              ? `No SKUs matched "${search}"${packFilter !== 'All' ? ` in ${packFilter}` : ''}.`
              : `No SKUs are currently in ${packFilter}.`}
          </p>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setSearch('');
              setPackFilter('All');
            }}
          >
            Reset Search &amp; Filters
          </button>
        </div>
      ) : (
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
                <span>{p.packTier}</span>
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
                  <span style={{ color: '#8E807B' }}>
                    {p.uom === 'pieces' ? 'Piece Rate (Incl. GST)' : 'Strip Rate (Incl. GST)'}
                  </span>
                  <div style={{ fontWeight: 800, color: '#6B0F1A' }}>
                    {formatINR(p.retailerRate)} / {p.uom === 'pieces' ? 'Pc' : 'Strip'}
                  </div>
                </div>
                <div>
                  <span style={{ color: '#8E807B' }}>Unit Measure (UOM)</span>
                  <div style={{ fontWeight: 800, color: '#6B0F1A' }}>
                    {p.uom === 'pieces'
                      ? `Pieces (${p.packetsPerUnit || 1} pc default)`
                      : `Strips (${p.packetsPerUnit || 12} pkts)`}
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
      )}

      {/* Add / Edit Product Modal (Portaled to body so it always centers on viewport) */}
      {modalOpen &&
        createPortal(
          <div className="modal-backdrop">
            <form onSubmit={handleSave} className="modal-card modal-product">
            <div className="modal-sticky-head">
              <div>
                <h3 className="card-title">{editing ? `Edit ${editing.name}` : 'Create New Product SKU'}</h3>
                <p className="card-sub">Changes reflect immediately in the Retailer catalog</p>
              </div>
              <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                <X size={17} />
              </button>
            </div>

            <div className="modal-scroll-body" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 10 }}>
                <div>
                  <label className="field-label">SKU Code *</label>
                  <input
                    className="input"
                    required
                    placeholder="KBZ-SV-10"
                    value={form.skuCode}
                    onChange={(e) => setForm({ ...form, skuCode: e.target.value.toUpperCase() })}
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

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 10 }}>
                <div>
                  <label className="field-label">Pack *</label>
                  <select
                    className="select"
                    value={form.packTier}
                    onChange={(e) => setForm({ ...form, packTier: e.target.value as PackTier })}
                  >
                    {PACK_TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        {tier}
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
                    min={1}
                    step="any"
                    value={form.mrpPerPacket}
                    onChange={(e) => setForm({ ...form, mrpPerPacket: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Weight (g)</label>
                  <input
                    type="number"
                    className="input"
                    min={1}
                    value={form.weightGrams}
                    onChange={(e) => setForm({ ...form, weightGrams: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Unit of Measure (UOM) *</label>
                  <select
                    className="select"
                    value={form.uom}
                    onChange={(e) => {
                      const nextUom = e.target.value as UomType;
                      setForm({
                        ...form,
                        uom: nextUom,
                        packetsPerUnit: nextUom === 'pieces' ? '1' : '12',
                      });
                    }}
                  >
                    <option value="strips">Strips (12 Pkts/Strip)</option>
                    <option value="pieces">Pieces (1 Pc Default)</option>
                  </select>
                </div>
                <div>
                  <label className="field-label">
                    {form.uom === 'pieces' ? 'Default Qty (Pieces)' : 'Packets / Strip'}
                  </label>
                  <input
                    type="number"
                    className="input"
                    min={1}
                    readOnly={form.uom === 'strips'}
                    value={form.uom === 'strips' ? '12' : form.packetsPerUnit}
                    onChange={(e) => setForm({ ...form, packetsPerUnit: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label">
                    {form.uom === 'pieces'
                      ? 'Rate / Piece (₹, Incl. GST) *'
                      : 'Rate / Strip (₹, Incl. GST) *'}
                  </label>
                  <input
                    type="number"
                    className="input"
                    required
                    min={1}
                    step="any"
                    value={form.retailerRate}
                    onChange={(e) => setForm({ ...form, retailerRate: e.target.value })}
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
                <div>
                  <label className="field-label">Highlight Badge</label>
                  <input
                    className="input"
                    placeholder="Bestseller, New..."
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  />
                </div>
              </div>

              {/* Photo Upload + Description side by side to keep modal compact */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 10 }}>
                <div
                  style={{
                    background: '#FAF7F2',
                    border: '1px solid #E8E0D5',
                    borderRadius: 12,
                    padding: 10,
                  }}
                >
                  <label className="field-label">Product Photo</label>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <img
                      src={resolveProductPhoto({ imageUrl: form.imageUrl, imageKey: form.imageKey })}
                      alt="Preview"
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 8,
                        objectFit: 'cover',
                        border: '1px solid #E7D59C',
                      }}
                    />
                    <div style={{ flex: 1, display: 'grid', gap: 6 }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <label className="btn btn-gold" style={{ cursor: 'pointer', padding: '6px 10px', fontSize: 12 }}>
                          <ImagePlus size={14} /> {uploadingImg ? 'Uploading...' : 'Upload'}
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={handlePhotoUpload}
                          />
                        </label>
                        <select
                          className="select"
                          style={{ width: 130, padding: '5px 8px', fontSize: 12 }}
                          value={form.imageKey}
                          onChange={(e) =>
                            setForm({ ...form, imageKey: e.target.value, imageUrl: '' })
                          }
                        >
                          {PRESET_IMAGES.map((img) => (
                            <option key={img.key} value={img.key}>
                              {img.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        className="input"
                        style={{ padding: '6px 8px', fontSize: 12 }}
                        placeholder="Or paste image URL..."
                        value={form.imageUrl}
                        onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 6 }}>
                  <div>
                    <label className="field-label">Tags (comma-separated)</label>
                    <input
                      className="input"
                      placeholder="spicy, festive, fast-mover"
                      value={form.tags}
                      onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Description</label>
                    <input
                      className="input"
                      placeholder="Crisp flavor profile, packaging details..."
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700 }}>
                <input
                  type="checkbox"
                  checked={form.inStock}
                  onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                />
                Product is In Stock &amp; Visible to Retailers (Prices Inclusive of GST)
              </label>

              {error && (
                <div style={{ color: '#B82835', fontSize: 13, fontWeight: 700 }}>{error}</div>
              )}
            </div>

            <div className="modal-sticky-foot">
              <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Save SKU Changes' : 'Create Product SKU'}
              </button>
            </div>
          </form>
        </div>,
          document.body
        )}
    </div>
  );
};
