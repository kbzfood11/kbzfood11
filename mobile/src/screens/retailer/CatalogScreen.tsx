import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types';
import { getProductImageSource } from '../../assets/productImages';
import { EmptyState, FadeInView, formatINR, ScaleButton } from '../../components/LuxuryUI';

const MRP_FILTERS = ['All', '5', '10', '20', '50'];

export const CatalogScreen: React.FC<{ onGoToCart: () => void }> = ({ onGoToCart }) => {
  const { token, cart, cartSummary, updateCartItem } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>(['All', 'Bhujia & Sev', 'Mixtures', 'Dal & Nuts']);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedMrp, setSelectedMrp] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!token) return;
      setLoading(true);
      try {
        const [prodRes, catRes] = await Promise.all([
          api.getProducts(token),
          api.getCategories(token, true).catch(() => ({ categories: [] })),
        ]);
        if (active) {
          setProducts(prodRes.products);
          if (catRes.categories && catRes.categories.length > 0) {
            setCategories(['All', ...catRes.categories.map((c: any) => c.name)]);
          }
        }
      } catch (e) {
        console.warn(e);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (selectedMrp !== 'All' && p.mrpPerPacket !== Number(selectedMrp)) return false;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.skuCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, selectedMrp, selectedCategory, search]);

  const getQty = (productId: string) => {
    const found = cart.find((c) => c.product.id === productId);
    return {
      stripQty: found?.stripQty || 0,
      cartonQty: found?.cartonQty || 0,
    };
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          cartSummary.itemCount > 0 && { paddingBottom: 110 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Luxury Trade Hero Card */}
        <FadeInView style={styles.heroBanner}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroPill}>
              <Ionicons name="sparkles" size={12} color={COLORS.goldBright} />
              <Text style={styles.heroPillText}>SIGNATURE NAMKEEN CATALOG</Text>
            </View>
            <Text style={styles.heroBadgeRight}>12% GST • Direct Dispatch</Text>
          </View>
          <Text style={styles.heroTitle}>Order Fresh Strips & Cartons</Text>
          <Text style={styles.heroDesc}>
            High-velocity ₹5, ₹10, ₹20 & ₹50 SKUs engineered for maximum kirana shelf turnover.
          </Text>
        </FadeInView>

        {/* Search */}
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={18} color={COLORS.inkMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search Aloo Bhujia, Ratlami Sev, SKU code..."
            placeholderTextColor={COLORS.inkMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.inkMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* MRP Tier Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {MRP_FILTERS.map((mrp) => {
            const active = selectedMrp === mrp;
            return (
              <TouchableOpacity
                key={mrp}
                style={[styles.mrpChip, active && styles.mrpChipActive]}
                onPress={() => setSelectedMrp(mrp)}
              >
                <Text style={[styles.mrpChipText, active && styles.mrpChipTextActive]}>
                  {mrp === 'All' ? 'All MRP' : `₹${mrp} Pack`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Category Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catChip, active && styles.catChipActive]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color={COLORS.maroon} />
            <Text style={styles.loaderText}>Curating KBZ SKUs...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="No matching SKUs"
            message="Try clearing your MRP tier or category filters."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearch('');
              setSelectedMrp('All');
              setSelectedCategory('All');
            }}
          />
        ) : (
          filtered.map((item, idx) => {
            const { stripQty, cartonQty } = getQty(item.id);
            const inCart = stripQty > 0 || cartonQty > 0;
            const totalItemPkts =
              stripQty * item.packetsPerStrip +
              cartonQty * item.stripsPerCarton * item.packetsPerStrip;
            const mrpPerStrip = item.mrpPerPacket * item.packetsPerStrip;
            const marginPct = Math.round(
              ((mrpPerStrip - item.retailerRatePerStrip) / mrpPerStrip) * 100
            );

            return (
              <FadeInView key={item.id} delay={Math.min(idx * 45, 250)}>
                <View style={[styles.skuCard, inCart && styles.skuCardActive]}>
                  <TouchableOpacity
                    style={styles.skuTop}
                    activeOpacity={0.85}
                    onPress={() => setDetailProduct(item)}
                  >
                    <View style={styles.imgBox}>
                      <Image
                        source={getProductImageSource(item)}
                        style={styles.skuImg}
                        resizeMode="cover"
                      />
                      <View style={styles.mrpCoin}>
                        <Text style={styles.mrpCoinText}>₹{item.mrpPerPacket}</Text>
                      </View>
                    </View>

                    <View style={styles.skuInfo}>
                      <View style={styles.skuHeaderRow}>
                        <Text style={styles.skuCode}>{item.skuCode}</Text>
                        <View style={styles.badgePill}>
                          <Text style={styles.badgePillText}>{item.badge}</Text>
                        </View>
                      </View>

                      <Text style={styles.skuName}>{item.name}</Text>
                      <Text style={styles.skuSub} numberOfLines={1}>
                        {item.weightGrams}g pack • {item.subtitle}
                      </Text>

                      <View style={styles.packMetaRow}>
                        <Text style={styles.packMeta}>
                          {item.packetsPerStrip} pkts/strip • {item.stripsPerCarton} strips/ctn
                        </Text>
                        <View style={styles.marginTag}>
                          <Text style={styles.marginTagText}>{marginPct}% Margin</Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>

                  {/* Strip & Carton Stepper Controls */}
                  <View style={styles.controlsDivider} />
                  <View style={styles.qtyGrid}>
                    {/* Strips Control */}
                    <View style={styles.unitBox}>
                      <View style={styles.unitLabelRow}>
                        <Text style={styles.unitTitle}>Strips</Text>
                        <Text style={styles.unitPrice}>
                          {formatINR(item.retailerRatePerStrip)}/strip
                        </Text>
                      </View>
                      <View style={styles.stepper}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => updateCartItem(item, stripQty - 1, cartonQty)}
                        >
                          <Ionicons name="remove" size={16} color={COLORS.maroon} />
                        </TouchableOpacity>
                        <Text style={styles.stepVal}>{stripQty}</Text>
                        <TouchableOpacity
                          style={[styles.stepBtn, styles.stepBtnPlus]}
                          onPress={() => updateCartItem(item, stripQty + 1, cartonQty)}
                        >
                          <Ionicons name="add" size={16} color={COLORS.white} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Cartons Control */}
                    <View style={styles.unitBox}>
                      <View style={styles.unitLabelRow}>
                        <Text style={styles.unitTitle}>Cartons</Text>
                        <Text style={styles.unitPrice}>
                          {formatINR(item.retailerRatePerCarton)}/ctn
                        </Text>
                      </View>
                      <View style={styles.stepper}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => updateCartItem(item, stripQty, cartonQty - 1)}
                        >
                          <Ionicons name="remove" size={16} color={COLORS.maroon} />
                        </TouchableOpacity>
                        <Text style={styles.stepVal}>{cartonQty}</Text>
                        <TouchableOpacity
                          style={[styles.stepBtn, styles.stepBtnPlus]}
                          onPress={() => updateCartItem(item, stripQty, cartonQty + 1)}
                        >
                          <Ionicons name="add" size={16} color={COLORS.white} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {inCart && (
                    <View style={styles.lineFooter}>
                      <Text style={styles.lineFooterText}>
                        In Cart: {totalItemPkts} packets
                      </Text>
                      <Text style={styles.lineFooterAmt}>
                        {formatINR(
                          stripQty * item.retailerRatePerStrip +
                            cartonQty * item.retailerRatePerCarton
                        )}
                      </Text>
                    </View>
                  )}
                </View>
              </FadeInView>
            );
          })
        )}
      </ScrollView>

      {/* Floating Cart Bar */}
      {cartSummary.itemCount > 0 && (
        <View style={styles.floatingBarWrap}>
          <ScaleButton onPress={onGoToCart} style={styles.floatingBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.floatingTitle}>
                {cartSummary.totalStrips} Strips • {cartSummary.totalCartons} Cartons
              </Text>
              <Text style={styles.floatingSub}>
                {cartSummary.totalPackets} pkts • Est. Total {formatINR(cartSummary.grandTotal)} (incl. GST)
              </Text>
            </View>
            <View style={styles.floatingAction}>
              <Text style={styles.floatingActionText}>Review Cart</Text>
              <Ionicons name="arrow-forward" size={16} color={COLORS.maroonDeep} />
            </View>
          </ScaleButton>
        </View>
      )}

      {/* SKU Detail Modal */}
      <Modal
        visible={Boolean(detailProduct)}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailProduct(null)}
      >
        {detailProduct && (
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Image
                source={getProductImageSource(detailProduct)}
                style={styles.modalImg}
                resizeMode="cover"
              />
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setDetailProduct(null)}
              >
                <Ionicons name="close" size={20} color={COLORS.ink} />
              </TouchableOpacity>

              <View style={styles.modalBody}>
                <View style={styles.skuHeaderRow}>
                  <Text style={styles.skuCode}>
                    {detailProduct.skuCode} • HSN {detailProduct.hsnCode}
                  </Text>
                  <View style={styles.badgePill}>
                    <Text style={styles.badgePillText}>MRP ₹{detailProduct.mrpPerPacket}</Text>
                  </View>
                </View>

                <Text style={styles.modalTitle}>{detailProduct.name}</Text>
                <Text style={styles.modalDesc}>{detailProduct.description}</Text>

                <View style={styles.specGrid}>
                  <View style={styles.specItem}>
                    <Text style={styles.specLabel}>Pack Weight</Text>
                    <Text style={styles.specVal}>{detailProduct.weightGrams}g</Text>
                  </View>
                  <View style={styles.specItem}>
                    <Text style={styles.specLabel}>Strip Config</Text>
                    <Text style={styles.specVal}>{detailProduct.packetsPerStrip} pkts</Text>
                  </View>
                  <View style={styles.specItem}>
                    <Text style={styles.specLabel}>Carton Config</Text>
                    <Text style={styles.specVal}>{detailProduct.stripsPerCarton} strips</Text>
                  </View>
                  <View style={styles.specItem}>
                    <Text style={styles.specLabel}>Shelf Life</Text>
                    <Text style={styles.specVal}>{detailProduct.shelfLifeMonths} Months</Text>
                  </View>
                </View>

                <ScaleButton
                  style={styles.modalPrimaryBtn}
                  onPress={() => {
                    const q = getQty(detailProduct.id);
                    updateCartItem(detailProduct, q.stripQty + 1, q.cartonQty);
                    setDetailProduct(null);
                  }}
                >
                  <Ionicons name="add-circle-outline" size={18} color={COLORS.goldBright} />
                  <Text style={styles.modalPrimaryText}>
                    Add 1 Strip ({formatINR(detailProduct.retailerRatePerStrip)})
                  </Text>
                </ScaleButton>
              </View>
            </View>
          </View>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 30, maxWidth: 860, width: '100%', alignSelf: 'center' },
  heroBanner: {
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.gold,
    marginBottom: 14,
    ...SHADOWS.elevated,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  heroPillText: { fontSize: 10, fontWeight: '800', color: COLORS.goldBright, letterSpacing: 0.9 },
  heroBadgeRight: { fontSize: 11, color: '#F6E7B4', fontWeight: '600' },
  heroTitle: { fontSize: 20, fontWeight: '800', color: COLORS.white, letterSpacing: 0.2 },
  heroDesc: { fontSize: 12.5, color: '#EFE2DF', marginTop: 4, lineHeight: 18 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.ink },
  filterRow: { gap: 8, paddingBottom: 10 },
  mrpChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mrpChipActive: {
    backgroundColor: COLORS.maroon,
    borderColor: COLORS.gold,
  },
  mrpChipText: { fontSize: 12.5, fontWeight: '700', color: COLORS.inkSecondary },
  mrpChipTextActive: { color: COLORS.white },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
  },
  catChipActive: {
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  catChipText: { fontSize: 12, fontWeight: '600', color: COLORS.inkSecondary },
  catChipTextActive: { color: COLORS.maroonDeep, fontWeight: '800' },
  loaderBox: { paddingVertical: 50, alignItems: 'center', gap: 10 },
  loaderText: { fontSize: 13, color: COLORS.inkMuted },
  skuCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  skuCardActive: {
    borderColor: COLORS.gold,
    backgroundColor: '#FFFDF9',
  },
  skuTop: { flexDirection: 'row', gap: 12 },
  imgBox: {
    width: 92,
    height: 92,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  skuImg: { width: '100%', height: '100%' },
  mrpCoin: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: COLORS.maroon,
    borderWidth: 1,
    borderColor: COLORS.goldBright,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  mrpCoinText: { color: COLORS.goldBright, fontSize: 11, fontWeight: '800' },
  skuInfo: { flex: 1, justifyContent: 'space-between' },
  skuHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skuCode: { fontSize: 10.5, fontWeight: '700', color: COLORS.inkMuted, letterSpacing: 0.4 },
  badgePill: {
    backgroundColor: COLORS.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  badgePillText: { fontSize: 10, fontWeight: '800', color: COLORS.maroonDeep },
  skuName: { fontSize: 15.5, fontWeight: '800', color: COLORS.ink, marginTop: 2 },
  skuSub: { fontSize: 12, color: COLORS.inkSecondary },
  packMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  packMeta: { fontSize: 11, color: COLORS.inkMuted, fontWeight: '600' },
  marginTag: {
    backgroundColor: COLORS.emeraldSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  marginTagText: { fontSize: 10.5, fontWeight: '800', color: COLORS.emerald },
  controlsDivider: { height: 1, backgroundColor: COLORS.borderLight, marginVertical: 12 },
  qtyGrid: { flexDirection: 'row', gap: 10 },
  unitBox: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    padding: 9,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  unitLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  unitTitle: { fontSize: 11.5, fontWeight: '800', color: COLORS.ink },
  unitPrice: { fontSize: 11, fontWeight: '700', color: COLORS.maroon },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 3,
  },
  stepBtn: {
    width: 30,
    height: 28,
    borderRadius: 7,
    backgroundColor: COLORS.maroonSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnPlus: {
    backgroundColor: COLORS.maroon,
  },
  stepVal: { fontSize: 14, fontWeight: '800', color: COLORS.ink, minWidth: 28, textAlign: 'center' },
  lineFooter: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.goldBorder,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lineFooterText: { fontSize: 12, fontWeight: '700', color: COLORS.inkSecondary },
  lineFooterAmt: { fontSize: 14, fontWeight: '800', color: COLORS.maroon },
  floatingBarWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
    maxWidth: 828,
    alignSelf: 'center',
  },
  floatingBar: {
    backgroundColor: COLORS.maroonDeep,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 16,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    ...SHADOWS.elevated,
  },
  floatingTitle: { color: COLORS.white, fontSize: 13.5, fontWeight: '800' },
  floatingSub: { color: '#F6E7B4', fontSize: 11.5, marginTop: 2 },
  floatingAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.goldBright,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
  },
  floatingActionText: { color: COLORS.maroonDeep, fontSize: 12.5, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,10,12,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    overflow: 'hidden',
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  modalImg: { width: '100%', height: 210 },
  modalClose: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { padding: 20, gap: 10 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.ink },
  modalDesc: { fontSize: 13, color: COLORS.inkSecondary, lineHeight: 19 },
  specGrid: { flexDirection: 'row', gap: 8, marginTop: 6 },
  specItem: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.sm,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  specLabel: { fontSize: 10, color: COLORS.inkMuted, fontWeight: '700' },
  specVal: { fontSize: 13, color: COLORS.ink, fontWeight: '800', marginTop: 2 },
  modalPrimaryBtn: {
    marginTop: 8,
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  modalPrimaryText: { color: COLORS.white, fontSize: 14, fontWeight: '800' },
});
