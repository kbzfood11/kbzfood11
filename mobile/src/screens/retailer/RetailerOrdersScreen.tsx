import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Order, Product } from '../../types';
import {
  EmptyState,
  FadeInView,
  formatDateTime,
  formatINR,
  OrderTimelineStepper,
  ScaleButton,
  StatusBadge,
} from '../../components/LuxuryUI';
import { DateFilterValue, DateRangeFilterBar } from '../../components/DateRangeFilterBar';
import { downloadRemoteFile } from '../../utils/downloadFile';

export const RetailerOrdersScreen: React.FC<{ onGoToCart: () => void }> = ({ onGoToCart }) => {
  const { token, reorderFromPastOrder } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'past'>('all');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({
    mode: 'all',
    date: '',
    startDate: '',
    endDate: '',
    sort: 'newest',
  });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [showStatsHelp, setShowStatsHelp] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const loadData = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) {
      setLoadError('');
    }
    try {
      const [ordRes, prodRes] = await Promise.all([
        api.getOrders(token, 'all', '', {
          date: dateFilter.mode === 'specific' ? dateFilter.date : '',
          startDate: dateFilter.mode === 'range' ? dateFilter.startDate : '',
          endDate: dateFilter.mode === 'range' ? dateFilter.endDate : '',
          sort: dateFilter.sort || 'newest',
        }),
        api.getProducts(token),
      ]);
      setOrders(ordRes.orders);
      setProducts(prodRes.products);
      setLoadError('');
      if (ordRes.orders.length > 0 && !expandedId) {
        setExpandedId(ordRes.orders[0].id);
      }
    } catch (e: any) {
      setLoadError(e.message || 'Unable to load orders.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, dateFilter]);

  useEffect(() => {
    loadData(false);
    const timer = setInterval(() => loadData(true), 12000);
    return () => clearInterval(timer);
  }, [loadData]);

  const filteredOrders = useMemo(() => {
    if (filter === 'active') {
      return orders.filter((o) =>
        ['pending', 'accepted', 'packed', 'out_for_delivery'].includes(o.status)
      );
    }
    if (filter === 'past') {
      return orders.filter((o) => ['delivered', 'rejected', 'cancelled'].includes(o.status));
    }
    return orders;
  }, [orders, filter]);

  const stats = useMemo(() => {
    const valid = filteredOrders.filter((o) => !['rejected', 'cancelled'].includes(o.status));
    return {
      totalCount: valid.length,
      totalSpend: valid.reduce((s, o) => s + o.grandTotal, 0),
      totalPackets: valid.reduce((s, o) => s + o.totalPackets, 0),
    };
  }, [filteredOrders]);

  const handleDownloadInvoice = async (order: Order) => {
    if (!token) return;
    setDownloadingPdfId(order.id);
    try {
      const url = api.getOrderInvoicePdfUrl(token, order.id);
      await downloadRemoteFile(url, `KBZ-Invoice-${order.orderNumber}.pdf`);
    } catch (e: any) {
      if (Platform.OS === 'web') window.alert(e.message);
      else Alert.alert('Invoice Error', e.message);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleCancelOrder = async (order: Order) => {
    if (!token) return;
    const performCancel = async () => {
      try {
        await api.cancelOrder(token, order.id, 'Cancelled by retailer');
        await loadData();
      } catch (e: any) {
        if (Platform.OS === 'web') window.alert(e.message);
        else Alert.alert('Unable to cancel', e.message);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`Cancel pending order ${order.orderNumber}?`)) {
        await performCancel();
      }
    } else {
      Alert.alert(
        'Cancel Order',
        `Are you sure you want to cancel ${order.orderNumber}?`,
        [
          { text: 'Keep Order', style: 'cancel' },
          { text: 'Cancel Order', style: 'destructive', onPress: performCancel },
        ]
      );
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor={COLORS.maroon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Past Orders & Spend Summary Strip */}
        <FadeInView style={styles.statsStrip}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{stats.totalCount}</Text>
            <Text style={styles.statLabel}>Valid Orders</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{formatINR(stats.totalSpend)}</Text>
            <Text style={styles.statLabel}>Total Trade Value</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{stats.totalPackets.toLocaleString('en-IN')}</Text>
            <Text style={styles.statLabel}>Packets Stocked</Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowStatsHelp((v) => !v)}
            style={{ padding: 6, marginLeft: 2 }}
            accessibilityLabel="How order totals are calculated"
          >
            <Ionicons name="help-circle-outline" size={18} color={COLORS.maroon} />
          </TouchableOpacity>
        </FadeInView>

        {showStatsHelp && (
          <View
            style={{
              backgroundColor: COLORS.goldSoft,
              borderColor: COLORS.goldBorder,
              borderWidth: 1,
              borderRadius: RADIUS.sm,
              padding: 10,
              marginBottom: 12,
            }}
          >
            <Text style={{ fontSize: 11.5, color: COLORS.maroonDeep, lineHeight: 16 }}>
              Totals reflect strictly valid (non-rejected, non-cancelled) orders currently shown
              in the active tab ({filter === 'all' ? 'All Orders' : filter === 'active' ? 'Track Active' : 'Past History'}) and date filter. Rejected orders are excluded.
            </Text>
          </View>
        )}

        {/* Filter Segmented Control + Refresh */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <View style={[styles.filterTabs, { flex: 1, marginBottom: 0 }]}>
            {[
              { key: 'all', label: 'All Orders' },
              { key: 'active', label: 'Track Active' },
              { key: 'past', label: 'Past History' },
            ].map((tab) => {
              const active = filter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.filterTab, active && styles.filterTabActive]}
                  onPress={() => setFilter(tab.key as any)}
                >
                  <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            onPress={() => {
              setRefreshing(true);
              loadData(true);
            }}
            style={{
              width: 38,
              height: 38,
              borderRadius: RADIUS.md,
              backgroundColor: COLORS.surface,
              borderWidth: 1,
              borderColor: COLORS.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="refresh" size={17} color={COLORS.maroon} />
          </TouchableOpacity>
        </View>

        <DateRangeFilterBar value={dateFilter} onChange={setDateFilter} />

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color={COLORS.maroon} />
          </View>
        ) : loadError && orders.length === 0 ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Unable to Load Orders"
            message={loadError}
            actionLabel="Retry"
            onAction={() => loadData(false)}
          />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title={
              dateFilter.mode !== 'all'
                ? filter === 'active'
                  ? 'No active orders found for the selected date.'
                  : filter === 'past'
                    ? 'No past orders found for the selected date.'
                    : 'No orders found for the selected date.'
                : filter === 'active'
                  ? 'No active orders currently in dispatch.'
                  : filter === 'past'
                    ? 'No past orders found yet.'
                    : 'No orders in this view'
            }
            message={
              dateFilter.mode !== 'all'
                ? 'Try selecting All Dates or a different date range.'
                : filter === 'all'
                  ? 'Place your first KBZ namkeen order from the catalog to track live dispatch.'
                  : 'Switch tabs or place a new order from the SKUs tab.'
            }
          />
        ) : (
          filteredOrders.map((ord, idx) => {
            const isExpanded = expandedId === ord.id;
            return (
              <FadeInView key={ord.id} delay={Math.min(idx * 45, 220)}>
                <View style={styles.orderCard}>
                  <TouchableOpacity
                    style={styles.orderHeader}
                    activeOpacity={0.8}
                    onPress={() => setExpandedId(isExpanded ? null : ord.id)}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={styles.orderTitleRow}>
                        <Text style={styles.orderNo}>{ord.orderNumber}</Text>
                        <StatusBadge status={ord.status} />
                      </View>
                      <Text style={styles.orderDate}>{formatDateTime(ord.createdAt)}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.orderAmt}>{formatINR(ord.grandTotal)}</Text>
                      <Text style={styles.orderVol}>
                        {ord.totalStrips} Strips • {ord.totalPieces || 0} Pcs
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {/* Live Delivery Tracking Stepper */}
                  <View style={styles.stepperContainer}>
                    <OrderTimelineStepper status={ord.status} />
                  </View>

                  {ord.deliveryVehicle ? (
                    <View style={styles.vehicleBanner}>
                      <Ionicons name="car-sport-outline" size={15} color={COLORS.maroon} />
                      <Text style={styles.vehicleText}>{ord.deliveryVehicle}</Text>
                    </View>
                  ) : null}

                  {ord.rejectionReason ? (
                    <View style={styles.reasonBox}>
                      <Text style={styles.reasonText}>Note: {ord.rejectionReason}</Text>
                    </View>
                  ) : null}

                  <View style={styles.addrRow}>
                    <Ionicons name="location-outline" size={14} color={COLORS.inkMuted} />
                    <Text style={styles.addrSummary} numberOfLines={1}>
                      {ord.shippingAddress?.label} — {ord.shippingAddress?.line1},{' '}
                      {ord.shippingAddress?.city}
                    </Text>
                  </View>

                  {/* Expandable Itemized Details & History */}
                  {isExpanded && (
                    <View style={styles.expandedSection}>
                      <Text style={styles.subHeading}>Itemized SKUs</Text>
                      {ord.items.map((item) => (
                        <View key={item.productId} style={styles.itemRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.itemName}>
                              {item.name} (₹{item.mrpPerPacket})
                            </Text>
                            <Text style={styles.itemMeta}>
                              {item.qty}{' '}
                              {item.uom === 'pieces'
                                ? item.qty === 1
                                  ? 'Piece'
                                  : 'Pieces'
                                : item.qty === 1
                                  ? 'Strip'
                                  : 'Strips'}{' '}
                              ({item.totalPackets} pkts)
                            </Text>
                          </View>
                          <Text style={styles.itemAmt}>{formatINR(item.lineSubtotal)}</Text>
                        </View>
                      ))}

                      <View style={styles.billMini}>
                        <Text style={styles.billMiniText}>
                          Total {formatINR(ord.grandTotal)} (Inclusive of GST)
                        </Text>
                      </View>

                      {ord.notes ? (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            backgroundColor: COLORS.goldSoft,
                            padding: 8,
                            borderRadius: RADIUS.sm,
                            marginTop: 6,
                          }}
                        >
                          <Ionicons name="chatbubble-ellipses-outline" size={14} color={COLORS.maroon} />
                          <Text style={{ fontSize: 11.5, color: COLORS.maroonDeep, flex: 1 }}>
                            Delivery Note: {ord.notes}
                          </Text>
                        </View>
                      ) : null}

                      <Text style={[styles.subHeading, { marginTop: 10 }]}>Status Timeline Log</Text>
                      {(ord.statusHistory || []).map((ev, i) => (
                        <View key={`${ev.status}-${i}`} style={styles.logRow}>
                          <View style={styles.logDot} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.logNote}>{ev.note}</Text>
                            <Text style={styles.logTime}>{formatDateTime(ev.timestamp)}</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Order Management Actions */}
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={styles.detailToggle}
                      onPress={() => setExpandedId(isExpanded ? null : ord.id)}
                    >
                      <Text style={styles.detailToggleText}>
                        {isExpanded ? 'Hide Details' : 'View Invoice & Log'}
                      </Text>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={15}
                        color={COLORS.inkSecondary}
                      />
                    </TouchableOpacity>

                    <View style={styles.rightBtns}>
                      <TouchableOpacity
                        style={styles.pdfBtn}
                        disabled={downloadingPdfId === ord.id}
                        onPress={() => handleDownloadInvoice(ord)}
                      >
                        {downloadingPdfId === ord.id ? (
                          <ActivityIndicator size="small" color={COLORS.maroon} />
                        ) : (
                          <>
                            <Ionicons name="document-text-outline" size={14} color={COLORS.maroon} />
                            <Text style={styles.pdfBtnText}>Invoice PDF</Text>
                          </>
                        )}
                      </TouchableOpacity>
                      {ord.status === 'pending' && (
                        <TouchableOpacity
                          style={styles.cancelBtn}
                          onPress={() => handleCancelOrder(ord)}
                        >
                          <Text style={styles.cancelBtnText}>Cancel</Text>
                        </TouchableOpacity>
                      )}
                      <ScaleButton
                        style={styles.reorderBtn}
                        onPress={() => {
                          reorderFromPastOrder(ord, products);
                          onGoToCart();
                        }}
                      >
                        <Ionicons name="repeat-outline" size={15} color={COLORS.white} />
                        <Text style={styles.reorderBtnText}>Reorder</Text>
                      </ScaleButton>
                    </View>
                  </View>
                </View>
              </FadeInView>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 36, maxWidth: 860, width: '100%', alignSelf: 'center' },
  statsStrip: {
    flexDirection: 'row',
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.gold,
    marginBottom: 14,
    ...SHADOWS.card,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 17, fontWeight: '900', color: COLORS.goldBright },
  statLabel: { fontSize: 10.5, color: '#EFE2DF', marginTop: 3, fontWeight: '600' },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.18)' },
  filterTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  filterTab: { flex: 1, paddingVertical: 9, borderRadius: RADIUS.sm, alignItems: 'center' },
  filterTabActive: { backgroundColor: COLORS.maroon },
  filterTabText: { fontSize: 12.5, fontWeight: '700', color: COLORS.inkSecondary },
  filterTabTextActive: { color: COLORS.white },
  loaderBox: { paddingVertical: 50, alignItems: 'center' },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  orderTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  orderNo: { fontSize: 14.5, fontWeight: '800', color: COLORS.ink },
  orderDate: { fontSize: 11.5, color: COLORS.inkMuted, marginTop: 4 },
  orderAmt: { fontSize: 16, fontWeight: '900', color: COLORS.maroon },
  orderVol: { fontSize: 11, color: COLORS.inkSecondary, fontWeight: '600', marginTop: 2 },
  stepperContainer: {
    marginTop: 10,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  vehicleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: COLORS.goldSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    marginTop: 8,
  },
  vehicleText: { fontSize: 12, fontWeight: '700', color: COLORS.maroonDeep, flex: 1 },
  reasonBox: {
    backgroundColor: COLORS.crimsonSoft,
    padding: 8,
    borderRadius: RADIUS.sm,
    marginTop: 8,
  },
  reasonText: { fontSize: 12, fontWeight: '600', color: COLORS.crimson },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  addrSummary: { fontSize: 12, color: COLORS.inkSecondary, flex: 1 },
  expandedSection: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  subHeading: { fontSize: 12, fontWeight: '800', color: COLORS.ink, marginBottom: 8 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  itemName: { fontSize: 13, fontWeight: '700', color: COLORS.ink },
  itemMeta: { fontSize: 11.5, color: COLORS.inkMuted },
  itemAmt: { fontSize: 13, fontWeight: '800', color: COLORS.maroon },
  billMini: {
    backgroundColor: COLORS.bg,
    padding: 8,
    borderRadius: RADIUS.sm,
    marginTop: 6,
  },
  billMiniText: { fontSize: 11.5, color: COLORS.inkSecondary, fontWeight: '600' },
  logRow: { flexDirection: 'row', gap: 10, marginBottom: 7 },
  logDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.gold,
    marginTop: 5,
  },
  logNote: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  logTime: { fontSize: 10.5, color: COLORS.inkMuted },
  actionsRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailToggle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detailToggleText: { fontSize: 12.5, fontWeight: '700', color: COLORS.inkSecondary },
  rightBtns: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  pdfBtnText: { fontSize: 11.5, fontWeight: '800', color: COLORS.maroonDeep },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.crimson,
  },
  cancelBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.crimson },
  reorderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  reorderBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '800' },
});
