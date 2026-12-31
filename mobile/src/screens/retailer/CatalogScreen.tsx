import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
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

const PACK_TIER_FILTERS = ['All', '₹5 Pack', '₹10 Pack', 'Family Pack', 'Sweets'];

export const CatalogScreen: React.FC<{ onGoToCart: () => void }> = ({ onGoToCart }) => {
  const { token, cart, cartSummary, updateCartItem } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedPackTier, setSelectedPackTier] = useState('All');
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  const loadProducts = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) {
        setLoading(true);
        setLoadError('');
      }
      try {
        const prodRes = await api.getProducts(token);
        setProducts(prodRes.products);
        setLoadError('');
      } catch (e: any) {
        if (!silent || products.length === 0) {
          setLoadError(e.message || 'Unable to load product catalog.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    loadProducts(false);
    const timer = setInterval(() => loadProducts(true), 12000);
    return () => clearInterval(timer);
  }, [loadProducts]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (selectedPackTier !== 'All' && (p.packTier || '₹10 Pack') !== selectedPackTier) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, selectedPackTier, search]);

  const getQty = (productId: string) => {
    const found = cart.find((c) => c.product.id === productId);
    return found?.qty || 0;
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          cartSummary.itemCount > 0 && { paddingBottom: 110 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadProducts(true);
            }}
            tintColor={COLORS.maroon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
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

        {/* Pack Tier Selection (Large & Clearly Visible) */}
        <View style={styles.packSection}>
          <View style={styles.packSectionHeader}>
            <View>
              <Text style={styles.packSectionTitle}>Select Pack</Text>
              <Text style={styles.packSectionSub}>All Prices Inclusive of GST</Text>
            </View>
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                backgroundColor: COLORS.goldSoft,
                borderWidth: 1,
                borderColor: COLORS.goldBorder,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: RADIUS.pill,
              }}
              onPress={() => {
                setRefreshing(true);
                loadProducts(true);
              }}
            >
              <Ionicons name="refresh" size={14} color={COLORS.maroon} />
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: COLORS.maroon }}>
                {refreshing ? 'Syncing...' : 'Refresh'}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.packGrid}>
            {PACK_TIER_FILTERS.map((tier) => {
              const active = selectedPackTier === tier;
              return (
                <TouchableOpacity
                  key={tier}
                  activeOpacity={0.85}
                  style={[styles.mrpChip, active && styles.mrpChipActive]}
                  onPress={() => setSelectedPackTier(tier)}
                >
                  <Text style={[styles.mrpChipText, active && styles.mrpChipTextActive]}>
                    {tier === 'All' ? 'All Packs' : tier}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color={COLORS.maroon} />
            <Text style={styles.loaderText}>Curating KBZ SKUs...</Text>
          </View>
        ) : loadError && products.length === 0 ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Unable to Load Catalog"
            message={loadError}
            actionLabel="Retry"
            onAction={() => loadProducts(false)}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="search-outline"
            title="No matching SKUs"
            message="Try clearing your pack filter or search query."
            actionLabel="Reset Filters"
            onAction={() => {
              setSearch('');
              setSelectedPackTier('All');
            }}
          />
        ) : (
          filtered.map((item, idx) => {
            const qty = getQty(item.id);
            const uom = item.uom === 'pieces' ? 'pieces' : 'strips';
            const packetsPerUnit = Number(item.packetsPerUnit ?? (uom === 'pieces' ? 1 : 12));
            const unitRate = Number(item.retailerRate ?? 0);
            const inCart = qty > 0;
            const totalItemPkts = qty * packetsPerUnit;
            const mrpPerUnit = item.mrpPerPacket * packetsPerUnit;
            const marginPct =
              mrpPerUnit > 0
                ? Math.max(0, Math.round(((mrpPerUnit - unitRate) / mrpPerUnit) * 100))
                : 0;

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
                        <Text style={styles.skuCode}>{item.packTier}</Text>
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
                          {uom === 'pieces'
                            ? `UOM: Pieces (${packetsPerUnit} pc default) • ${item.packTier}`
                            : `${packetsPerUnit} pkts/strip • ${item.packTier}`}
                        </Text>
                        <View style={styles.marginTag}>
                          <Text style={styles.marginTagText}>{marginPct}% Margin</Text>
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>

                  {/* UOM Stepper Control (Strips or Pieces) */}
                  <View style={styles.controlsDivider} />
                  <View style={styles.qtyGrid}>
                    <View style={styles.unitBox}>
                      <View style={styles.unitLabelRow}>
                        <Text style={styles.unitTitle}>
                          {uom === 'pieces' ? 'Pieces (Default 1 Pc)' : 'Strips (12 Pkts/Strip)'}
                        </Text>
                        <Text style={styles.unitPrice}>
                          {formatINR(unitRate)}/{uom === 'pieces' ? 'pc' : 'strip'} (Incl. GST)
                        </Text>
                      </View>
                      <View style={styles.stepper}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => updateCartItem(item, qty - 1)}
                        >
                          <Ionicons name="remove" size={16} color={COLORS.maroon} />
                        </TouchableOpacity>
                        <Text style={styles.stepVal}>{qty}</Text>
                        <TouchableOpacity
                          style={[styles.stepBtn, styles.stepBtnPlus]}
                          onPress={() => updateCartItem(item, qty + 1)}
                        >
                          <Ionicons name="add" size={16} color={COLORS.white} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>

                  {inCart && (
                    <View style={styles.lineFooter}>
                      <Text style={styles.lineFooterText}>
                        In Cart: {qty}{' '}
                        {uom === 'pieces'
                          ? qty === 1
                            ? 'piece'
                            : 'pieces'
                          : qty === 1
                            ? 'strip'
                            : 'strips'}{' '}
                        ({totalItemPkts} pkts)
                      </Text>
                      <Text style={styles.lineFooterAmt}>{formatINR(qty * unitRate)}</Text>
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
                {cartSummary.totalStrips} Strips • {cartSummary.totalPieces} Pieces
              </Text>
              <Text style={styles.floatingSub}>
                {cartSummary.totalPackets} pkts • Total {formatINR(cartSummary.grandTotal)} (Incl. GST)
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
                  <Text style={styles.skuCode}>{detailProduct.packTier}</Text>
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
                    <Text style={styles.specLabel}>Unit Measure</Text>
                    <Text style={styles.specVal}>
                      {detailProduct.uom === 'pieces'
                        ? `Pieces (${detailProduct.packetsPerUnit || 1} pc)`
                        : `Strips (${detailProduct.packetsPerUnit || 12} pkts)`}
                    </Text>
                  </View>
                  <View style={styles.specItem}>
                    <Text style={styles.specLabel}>Pack Tier</Text>
                    <Text style={styles.specVal}>{detailProduct.packTier}</Text>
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
                    updateCartItem(detailProduct, q + 1);
                    setDetailProduct(null);
                  }}
                >
                  <Ionicons name="add-circle-outline" size={18} color={COLORS.goldBright} />
                  <Text style={styles.modalPrimaryText}>
                    Add 1 {detailProduct.uom === 'pieces' ? 'Piece' : 'Strip'} (
                    {formatINR(detailProduct.retailerRate)} Incl. GST)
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
    paddingVertical: 11,
    borderWidth: 2,
    borderColor: COLORS.maroon,
    marginBottom: 14,
    ...SHADOWS.card,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.ink },
  filterRow: { gap: 8, paddingBottom: 10 },
  packSection: {
    marginBottom: 12,
  },
  packSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  packSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.ink,
    letterSpacing: 0.2,
  },
  packSectionSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.inkMuted,
  },
  packGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  mrpChip: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  mrpChipActive: {
    backgroundColor: COLORS.maroon,
    borderColor: COLORS.gold,
  },
  mrpChipText: { fontSize: 15, fontWeight: '800', color: COLORS.ink },
  mrpChipTextActive: { color: COLORS.white, fontWeight: '900' },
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
