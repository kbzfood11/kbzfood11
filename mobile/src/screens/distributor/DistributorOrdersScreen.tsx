import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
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
import { useApp } from '../../context/AppContext';
import { api } from '../../services/api';
import { Order } from '../../types';
import {
  EmptyState,
  FadeInView,
  formatDateTime,
  formatINR,
  ScaleButton,
  StatusBadge,
} from '../../components/LuxuryUI';
import { DateFilterValue, DateRangeFilterBar } from '../../components/DateRangeFilterBar';

const REJECT_PRESETS = [
  'Insufficient SKU batch stock at depot',
  'Delivery route closed for today',
  'Outlet temporarily closed / unreachable',
  'Minimum order threshold not met',
];

export const DistributorOrdersScreen: React.FC<{
  filterRetailerId?: string;
  onClearRetailerFilter?: () => void;
  onOpenNotifications: () => void;
}> = ({ filterRetailerId = '', onClearRetailerFilter, onOpenNotifications }) => {
  const { user, token, unreadCount, refreshNotifications } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<'pending' | 'active' | 'done' | 'all'>('pending');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({
    mode: 'all',
    date: '',
    startDate: '',
    endDate: '',
    sort: 'newest',
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Dispatch Modal
  const [dispatchTarget, setDispatchTarget] = useState<Order | null>(null);
  const [vehicleText, setVehicleText] = useState(user?.vehicleInfo || 'MH-02-BZ-8842');
  const [dispatchNote, setDispatchNote] = useState('');

  const loadOrders = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoadError('');
    try {
      const res = await api.getOrders(token, 'all', filterRetailerId, {
        date: dateFilter.mode === 'specific' ? dateFilter.date : '',
        startDate: dateFilter.mode === 'range' ? dateFilter.startDate : '',
        endDate: dateFilter.mode === 'range' ? dateFilter.endDate : '',
        sort: dateFilter.sort || 'newest',
      });
      setOrders(res.orders);
      setLoadError('');
    } catch (e: any) {
      setLoadError(e.message || 'Unable to load distributor orders.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, filterRetailerId, dateFilter]);

  useEffect(() => {
    loadOrders(false);
    const timer = setInterval(() => loadOrders(true), 12000);
    return () => clearInterval(timer);
  }, [loadOrders]);

  const counts = useMemo(() => {
    return {
      pending: orders.filter((o) => o.status === 'pending').length,
      active: orders.filter((o) => ['accepted', 'packed', 'out_for_delivery'].includes(o.status))
        .length,
      done: orders.filter((o) => ['delivered', 'rejected', 'cancelled'].includes(o.status)).length,
      all: orders.length,
    };
  }, [orders]);

  const filtered = useMemo(() => {
    if (tab === 'pending') return orders.filter((o) => o.status === 'pending');
    if (tab === 'active')
      return orders.filter((o) => ['accepted', 'packed', 'out_for_delivery'].includes(o.status));
    if (tab === 'done')
      return orders.filter((o) => ['delivered', 'rejected', 'cancelled'].includes(o.status));
    return orders;
  }, [orders, tab]);

  const handleStatusChange = async (
    order: Order,
    status: string,
    extra: { note?: string; rejectionReason?: string; deliveryVehicle?: string } = {}
  ) => {
    if (!token) return;
    setUpdatingId(order.id);
    setActionError('');
    try {
      await api.updateOrderStatus(token, order.id, { status, ...extra });
      await Promise.all([loadOrders(true), refreshNotifications()]);
    } catch (e: any) {
      const msg = e.message || 'Failed to update order status. Please try again.';
      setActionError(msg);
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Order Update Failed', msg);
    } finally {
      setUpdatingId(null);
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
              loadOrders();
            }}
            tintColor={COLORS.maroon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Live Notification Alert Strip */}
        {actionError ? (
          <View
            style={{
              backgroundColor: COLORS.crimsonSoft,
              borderColor: COLORS.crimson,
              borderWidth: 1,
              borderRadius: RADIUS.md,
              padding: 12,
              marginBottom: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: COLORS.crimson }}>
              {actionError}
            </Text>
            <TouchableOpacity onPress={() => setActionError('')}>
              <Ionicons name="close" size={16} color={COLORS.crimson} />
            </TouchableOpacity>
          </View>
        ) : null}

        {unreadCount > 0 && (
          <TouchableOpacity style={styles.notifBanner} onPress={onOpenNotifications}>
            <Ionicons name="notifications" size={18} color={COLORS.goldBright} />
            <Text style={styles.notifBannerText}>
              {unreadCount} new order alert{unreadCount > 1 ? 's' : ''} / order change update
            </Text>
            <Text style={styles.notifBannerLink}>View →</Text>
          </TouchableOpacity>
        )}

        {filterRetailerId ? (
          <View style={styles.filterBanner}>
            <Text style={styles.filterBannerText}>Showing orders for selected retailer</Text>
            <TouchableOpacity onPress={onClearRetailerFilter}>
              <Text style={styles.clearLink}>Show All Retailers</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Queue Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.queueTabs}
        >
          {[
            { key: 'pending', label: `New Requests (${counts.pending})` },
            { key: 'active', label: `Dispatch Queue (${counts.active})` },
            { key: 'done', label: `Completed (${counts.done})` },
            { key: 'all', label: `All (${counts.all})` },
          ].map((t) => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.qTab, active && styles.qTabActive]}
                onPress={() => setTab(t.key as any)}
              >
                <Text style={[styles.qTabText, active && styles.qTabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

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
            onAction={() => loadOrders(false)}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="checkmark-done-circle-outline"
            title="Queue is Clear"
            message={
              tab === 'pending'
                ? 'No new pending retailer orders right now.'
                : 'No orders match this status tab.'
            }
          />
        ) : (
          filtered.map((ord, idx) => {
            const busy = updatingId === ord.id;
            return (
              <FadeInView key={ord.id} delay={Math.min(idx * 40, 200)}>
                <View style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleRow}>
                        <Text style={styles.orderNo}>{ord.orderNumber}</Text>
                        <StatusBadge status={ord.status} />
                      </View>
                      <Text style={styles.retailerName}>{ord.retailerName}</Text>
                      <Text style={styles.metaText}>
                        {ord.retailerOwner} • {ord.retailerPhone} • GST: {ord.retailerGstin}
                      </Text>
                      <Text style={styles.dateText}>{formatDateTime(ord.createdAt)}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.amount}>{formatINR(ord.grandTotal)}</Text>
                      <Text style={styles.volText}>
                        {ord.totalStrips} Strips • {ord.totalPieces || 0} Pcs
                      </Text>
                      <Text style={styles.pktText}>{ord.totalPackets} packets</Text>
                    </View>
                  </View>

                  {/* Shipping Address */}
                  <View style={styles.addrBox}>
                    <Ionicons name="location-outline" size={15} color={COLORS.maroon} />
                    <Text style={styles.addrText}>
                      <Text style={{ fontWeight: '800' }}>{ord.shippingAddress?.label}: </Text>
                      {ord.shippingAddress?.line1}, {ord.shippingAddress?.city} -{' '}
                      {ord.shippingAddress?.pincode}
                    </Text>
                  </View>

                  {ord.notes ? (
                    <View style={styles.noteBox}>
                      <Ionicons name="chatbubble-ellipses-outline" size={14} color={COLORS.amber} />
                      <Text style={styles.noteText}>Retailer Note: {ord.notes}</Text>
                    </View>
                  ) : null}

                  {/* SKUs Summary */}
                  <View style={styles.itemsBox}>
                    {ord.items.map((item) => (
                      <View key={item.productId} style={styles.itemLine}>
                        <Text style={styles.itemName} numberOfLines={1}>
                          {item.name} (₹{item.mrpPerPacket})
                        </Text>
                        <Text style={styles.itemQty}>
                          {item.qty}{' '}
                          {item.uom === 'pieces'
                            ? item.qty === 1
                              ? 'Pc'
                              : 'Pcs'
                            : item.qty === 1
                              ? 'Strip'
                              : 'Strips'}
                        </Text>
                        <Text style={styles.itemVal}>{formatINR(item.lineSubtotal)}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Action Controls */}
                  <View style={styles.actionsRow}>
                    {ord.status === 'pending' && (
                      <>
                        <TouchableOpacity
                          style={styles.rejectBtn}
                          disabled={busy}
                          onPress={() => {
                            setRejectTarget(ord);
                            setRejectReason('');
                          }}
                        >
                          <Ionicons name="close-circle-outline" size={16} color={COLORS.crimson} />
                          <Text style={styles.rejectText}>Reject</Text>
                        </TouchableOpacity>
                        <ScaleButton
                          style={styles.acceptBtn}
                          disabled={busy}
                          onPress={() =>
                            handleStatusChange(ord, 'accepted', {
                              note: 'Order accepted for dispatch',
                            })
                          }
                        >
                          {busy ? (
                            <ActivityIndicator size="small" color={COLORS.white} />
                          ) : (
                            <>
                              <Ionicons name="checkmark-circle" size={16} color={COLORS.goldBright} />
                              <Text style={styles.acceptText}>Accept Order</Text>
                            </>
                          )}
                        </ScaleButton>
                      </>
                    )}

                    {(ord.status === 'accepted' || ord.status === 'packed') && (
                      <ScaleButton
                        style={styles.acceptBtn}
                        disabled={busy}
                        onPress={() => {
                          setDispatchTarget(ord);
                          setVehicleText(user?.vehicleInfo || 'MH-02-BZ-8842');
                          setDispatchNote('');
                        }}
                      >
                        <Ionicons name="car-outline" size={16} color={COLORS.goldBright} />
                        <Text style={styles.acceptText}>Send Out for Delivery</Text>
                      </ScaleButton>
                    )}

                    {ord.status === 'out_for_delivery' && (
                      <ScaleButton
                        style={[styles.acceptBtn, { backgroundColor: COLORS.emerald }]}
                        disabled={busy}
                        onPress={() =>
                          handleStatusChange(ord, 'delivered', {
                            note: `Delivered cleanly to ${ord.retailerName}`,
                          })
                        }
                      >
                        <Ionicons name="ribbon-outline" size={16} color={COLORS.white} />
                        <Text style={styles.acceptText}>Mark Delivered</Text>
                      </ScaleButton>
                    )}
                  </View>
                </View>
              </FadeInView>
            );
          })
        )}
      </ScrollView>

      {/* Reject Reason Modal */}
      <Modal
        visible={Boolean(rejectTarget)}
        animationType="slide"
        transparent
        onRequestClose={() => setRejectTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reject Order {rejectTarget?.orderNumber}</Text>
            <Text style={styles.modalSub}>Select or type a reason to notify the retailer:</Text>
            <View style={styles.presetWrap}>
              {REJECT_PRESETS.map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[styles.presetChip, rejectReason === p && styles.presetChipActive]}
                  onPress={() => setRejectReason(p)}
                >
                  <Text style={styles.presetText}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Custom rejection reason..."
              value={rejectReason}
              onChangeText={setRejectReason}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setRejectTarget(null)}
              >
                <Text style={styles.modalCancelText}>Back</Text>
              </TouchableOpacity>
              <ScaleButton
                style={[styles.modalConfirm, { backgroundColor: COLORS.crimson }]}
                onPress={async () => {
                  if (!rejectTarget || !rejectReason.trim()) return;
                  const target = rejectTarget;
                  setRejectTarget(null);
                  await handleStatusChange(target, 'rejected', {
                    rejectionReason: rejectReason.trim(),
                  });
                }}
              >
                <Text style={styles.modalConfirmText}>Confirm Reject</Text>
              </ScaleButton>
            </View>
          </View>
        </View>
      </Modal>

      {/* Dispatch Modal */}
      <Modal
        visible={Boolean(dispatchTarget)}
        animationType="slide"
        transparent
        onRequestClose={() => setDispatchTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Dispatch {dispatchTarget?.orderNumber}</Text>
            <Text style={styles.modalSub}>Assign delivery vehicle / driver details:</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Vehicle & Driver (e.g. MH-02-BZ-8842 • Ramesh)"
              value={vehicleText}
              onChangeText={setVehicleText}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Optional dispatch note..."
              value={dispatchNote}
              onChangeText={setDispatchNote}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setDispatchTarget(null)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <ScaleButton
                style={styles.modalConfirm}
                onPress={async () => {
                  if (!dispatchTarget) return;
                  const target = dispatchTarget;
                  setDispatchTarget(null);
                  await handleStatusChange(target, 'out_for_delivery', {
                    deliveryVehicle: vehicleText.trim(),
                    note: dispatchNote.trim() || `Out for delivery via ${vehicleText.trim()}`,
                  });
                }}
              >
                <Text style={styles.modalConfirmText}>Confirm Dispatch</Text>
              </ScaleButton>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: 16, paddingBottom: 36, maxWidth: 880, width: '100%', alignSelf: 'center' },
  notifBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.maroon,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  notifBannerText: { color: COLORS.white, fontSize: 12.5, fontWeight: '700', flex: 1 },
  notifBannerLink: { color: COLORS.goldBright, fontSize: 12.5, fontWeight: '800' },
  filterBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.goldSoft,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
  },
  filterBannerText: { fontSize: 12, fontWeight: '700', color: COLORS.maroonDeep },
  clearLink: { fontSize: 12, fontWeight: '800', color: COLORS.maroon },
  queueTabs: { gap: 8, paddingBottom: 12 },
  qTab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  qTabActive: { backgroundColor: COLORS.maroon, borderColor: COLORS.gold },
  qTabText: { fontSize: 12.5, fontWeight: '700', color: COLORS.inkSecondary },
  qTabTextActive: { color: COLORS.white },
  loaderBox: { paddingVertical: 50, alignItems: 'center' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 15,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  orderNo: { fontSize: 13.5, fontWeight: '800', color: COLORS.maroon },
  retailerName: { fontSize: 16, fontWeight: '800', color: COLORS.ink, marginTop: 4 },
  metaText: { fontSize: 11.5, color: COLORS.inkSecondary, marginTop: 2 },
  dateText: { fontSize: 11, color: COLORS.inkMuted, marginTop: 2 },
  amount: { fontSize: 17, fontWeight: '900', color: COLORS.ink },
  volText: { fontSize: 11.5, fontWeight: '700', color: COLORS.maroon, marginTop: 2 },
  pktText: { fontSize: 11, color: COLORS.inkMuted },
  addrBox: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: COLORS.bg,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginTop: 10,
  },
  addrText: { fontSize: 12, color: COLORS.inkSecondary, flex: 1, lineHeight: 17 },
  noteBox: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: COLORS.amberSoft,
    padding: 9,
    borderRadius: RADIUS.sm,
    marginTop: 8,
  },
  noteText: { fontSize: 12, color: COLORS.amber, fontWeight: '600', flex: 1 },
  itemsBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 5,
  },
  itemLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemName: { flex: 1, fontSize: 12.5, fontWeight: '600', color: COLORS.ink },
  itemQty: { fontSize: 12, fontWeight: '800', color: COLORS.inkSecondary },
  itemVal: { fontSize: 12.5, fontWeight: '800', color: COLORS.maroon, minWidth: 64, textAlign: 'right' },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 14,
  },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.crimsonSoft,
    borderWidth: 1,
    borderColor: '#F3C7CC',
  },
  rejectText: { fontSize: 12.5, fontWeight: '800', color: COLORS.crimson },
  acceptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.maroon,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  acceptText: { fontSize: 12.5, fontWeight: '800', color: COLORS.white },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,10,12,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: 20,
    maxWidth: 540,
    width: '100%',
    alignSelf: 'center',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink },
  modalSub: { fontSize: 12.5, color: COLORS.inkMuted, marginTop: 4, marginBottom: 12 },
  presetWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  presetChip: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  presetChipActive: { backgroundColor: COLORS.crimsonSoft, borderColor: COLORS.crimson },
  presetText: { fontSize: 11.5, fontWeight: '600', color: COLORS.ink },
  modalInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    marginBottom: 12,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalCancel: { paddingHorizontal: 16, paddingVertical: 11 },
  modalCancelText: { fontSize: 13.5, fontWeight: '700', color: COLORS.inkSecondary },
  modalConfirm: {
    backgroundColor: COLORS.maroon,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  modalConfirmText: { color: COLORS.white, fontWeight: '800', fontSize: 13.5 },
});
